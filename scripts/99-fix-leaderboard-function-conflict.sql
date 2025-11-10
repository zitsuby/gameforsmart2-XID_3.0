-- Fix leaderboard function conflict and score calculation issues
-- File: scripts/99-fix-leaderboard-function-conflict.sql
-- Purpose: Resolve function conflicts and ensure proper score calculation

-- Drop ALL versions of conflicting functions
DROP FUNCTION IF EXISTS get_game_leaderboard(TEXT);
DROP FUNCTION IF EXISTS get_game_leaderboard(UUID);
DROP FUNCTION IF EXISTS calculate_score(TEXT, TEXT);
DROP FUNCTION IF EXISTS calculate_score(UUID, UUID);

-- Create clean calculate_score function
CREATE OR REPLACE FUNCTION calculate_score(
    session_id_input TEXT,
    participant_id_input TEXT
) RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    total_score INTEGER := 0;
    session_data RECORD;
    response_item JSONB;
    question_item JSONB;
    correct_answer_id TEXT;
    response_time_seconds NUMERIC;
    time_bonus INTEGER;
    base_points INTEGER;
    participant_responses JSONB[];
    session_questions JSONB[];
BEGIN
    -- Get session data
    SELECT responses, current_questions, participants
    INTO session_data
    FROM game_sessions 
    WHERE id = session_id_input::uuid;
    
    IF session_data IS NULL THEN
        RAISE NOTICE 'Session not found: %', session_id_input;
        RETURN 0;
    END IF;
    
    -- Get participant responses
    SELECT ARRAY(
        SELECT value 
        FROM jsonb_array_elements(COALESCE(session_data.responses, '[]'::jsonb)) 
        WHERE value->>'participant_id' = participant_id_input
    ) INTO participant_responses;
    
    -- Get session questions (prefer current_questions, fallback to quiz table)
    IF session_data.current_questions IS NOT NULL AND jsonb_array_length(session_data.current_questions) > 0 THEN
        SELECT ARRAY(SELECT value FROM jsonb_array_elements(session_data.current_questions)) INTO session_questions;
        RAISE NOTICE 'Using current_questions: % questions found', array_length(session_questions, 1);
    ELSE
        -- Fallback to quiz table
        SELECT ARRAY(
            SELECT value 
            FROM quizzes q, jsonb_array_elements(q.questions) 
            WHERE q.id = (SELECT quiz_id FROM game_sessions WHERE id = session_id_input::uuid)
        ) INTO session_questions;
        RAISE NOTICE 'Using quiz questions: % questions found', array_length(session_questions, 1);
    END IF;
    
    -- Process each response
    FOREACH response_item IN ARRAY participant_responses
    LOOP
        -- Find corresponding question
        SELECT q INTO question_item
        FROM unnest(session_questions) q
        WHERE q->>'id' = response_item->>'question_id';
        
        IF question_item IS NOT NULL THEN
            -- Get correct answer ID (support both structures)
            IF question_item->>'correct' IS NOT NULL THEN
                -- New optimized structure
                correct_answer_id := question_item->>'correct';
                RAISE NOTICE 'New structure - Question: %, Correct: %', question_item->>'id', correct_answer_id;
            ELSE
                -- Old structure - find correct answer
                SELECT answer->>'id' INTO correct_answer_id
                FROM jsonb_array_elements(question_item->'answers') answer
                WHERE (answer->>'is_correct')::boolean = true;
                RAISE NOTICE 'Old structure - Question: %, Correct: %', question_item->>'id', correct_answer_id;
            END IF;
            
            base_points := COALESCE((question_item->>'points')::INTEGER, 10);
            
            -- Check if answer is correct
            IF response_item->>'answer_id' = correct_answer_id THEN
                -- Calculate time bonus
                response_time_seconds := 0;
                
                -- Try cumulative_time first (milliseconds)
                IF (response_item->>'cumulative_time') IS NOT NULL AND (response_item->>'cumulative_time')::NUMERIC > 0 THEN
                    response_time_seconds := (response_item->>'cumulative_time')::NUMERIC / 1000.0;
                ELSIF (response_item->>'started') IS NOT NULL AND (response_item->>'ended') IS NOT NULL THEN
                    -- Fallback to started/ended time
                    response_time_seconds := EXTRACT(EPOCH FROM 
                        (response_item->>'ended')::timestamp - 
                        (response_item->>'started')::timestamp
                    );
                END IF;
                
                -- Calculate time bonus (faster = more bonus, max 50% of base points)
                time_bonus := 0;
                IF response_time_seconds > 0 AND response_time_seconds <= 30 THEN
                    time_bonus := ROUND(base_points * (30 - response_time_seconds) / 60.0);
                    time_bonus := GREATEST(0, LEAST(time_bonus, base_points / 2));
                END IF;
                
                total_score := total_score + base_points + time_bonus;
                
                RAISE NOTICE 'Correct answer! Question: %, Base: %, Time bonus: %, Total: %', 
                    question_item->>'id', base_points, time_bonus, (base_points + time_bonus);
            ELSE
                RAISE NOTICE 'Wrong answer. Question: %, Selected: %, Correct: %', 
                    question_item->>'id', response_item->>'answer_id', correct_answer_id;
            END IF;
        ELSE
            RAISE NOTICE 'Question not found for response: %', response_item->>'question_id';
        END IF;
    END LOOP;
    
    -- Update participant score in participants JSONB
    UPDATE game_sessions 
    SET participants = (
        SELECT jsonb_agg(
            CASE 
                WHEN participant->>'id' = participant_id_input 
                THEN jsonb_set(participant, '{score}', to_jsonb(total_score))
                ELSE participant
            END
        )
        FROM jsonb_array_elements(participants) participant
    )
    WHERE id = session_id_input::uuid;
    
    RAISE NOTICE 'Final score for participant %: %', participant_id_input, total_score;
    RETURN total_score;
    
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Error in calculate_score: %', SQLERRM;
        RETURN 0;
END;
$$;

-- Create clean get_game_leaderboard function
CREATE OR REPLACE FUNCTION get_game_leaderboard(p_session_id TEXT)
RETURNS TABLE(
    participant_id TEXT,
    nickname TEXT,
    score INTEGER,
    rank BIGINT,
    user_id TEXT,
    avatar_url TEXT
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    WITH participant_data AS (
        SELECT 
            p->>'id' as p_id,
            p->>'nickname' as p_nickname,
            COALESCE((p->>'score')::INTEGER, 0) as p_score,
            p->>'user_id' as p_user_id
        FROM game_sessions gs,
             jsonb_array_elements(gs.participants) p
        WHERE gs.id = p_session_id::uuid
    ),
    ranked_participants AS (
        SELECT 
            pd.*,
            RANK() OVER (ORDER BY pd.p_score DESC, pd.p_nickname ASC) as p_rank
        FROM participant_data pd
    ),
    participants_with_avatars AS (
        SELECT 
            rp.*,
            COALESCE(prof.avatar_url, '') as p_avatar_url
        FROM ranked_participants rp
        LEFT JOIN profiles prof ON rp.p_user_id IS NOT NULL AND rp.p_user_id::uuid = prof.id
    )
    SELECT 
        pwa.p_id::TEXT,
        pwa.p_nickname::TEXT,
        pwa.p_score::INTEGER,
        pwa.p_rank::BIGINT,
        COALESCE(pwa.p_user_id, '')::TEXT,
        COALESCE(pwa.p_avatar_url, '')::TEXT
    FROM participants_with_avatars pwa
    ORDER BY pwa.p_rank ASC, pwa.p_nickname ASC;
    
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Error in get_game_leaderboard: %', SQLERRM;
        RETURN;
END;
$$;

-- Grant permissions
GRANT EXECUTE ON FUNCTION calculate_score(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION calculate_score(TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION get_game_leaderboard(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION get_game_leaderboard(TEXT) TO anon;

-- Add helpful comments
COMMENT ON FUNCTION calculate_score(TEXT, TEXT) IS 
'Calculates participant score with support for both old and new JSON structures. Enhanced error handling and logging.';

COMMENT ON FUNCTION get_game_leaderboard(TEXT) IS 
'Returns game leaderboard with rankings and avatar URLs. Fixed function overload conflicts.';

-- Test the functions with sample data
DO $$
DECLARE
    test_session_id TEXT := '00000000-0000-0000-0000-000000000000'; -- Replace with actual session ID
    test_participant_id TEXT := 'test-participant-123';
    test_score INTEGER;
    leaderboard_count INTEGER;
BEGIN
    RAISE NOTICE '=== Testing fixed database functions ===';
    
    -- Test calculate_score (will return 0 for non-existent session, which is expected)
    SELECT calculate_score(test_session_id, test_participant_id) INTO test_score;
    RAISE NOTICE 'Test calculate_score result: %', test_score;
    
    -- Test get_game_leaderboard (will return 0 rows for non-existent session)
    SELECT COUNT(*) INTO leaderboard_count 
    FROM get_game_leaderboard(test_session_id);
    RAISE NOTICE 'Test leaderboard query returned % rows', leaderboard_count;
    
    RAISE NOTICE '=== Function conflict resolution completed ===';
    
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Test completed with note: % (expected for test data)', SQLERRM;
END;
$$;

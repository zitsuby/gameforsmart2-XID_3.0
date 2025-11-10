-- Script to update database functions for new optimized JSON structure
-- File: scripts/97-update-database-functions-new-structure.sql
-- Purpose: Update all database functions to work with new optimized structure

-- Drop existing functions to recreate them
DROP FUNCTION IF EXISTS calculate_score(TEXT, TEXT);
DROP FUNCTION IF EXISTS get_game_leaderboard(TEXT);

-- 1. Update calculate_score function for new structure
CREATE OR REPLACE FUNCTION calculate_score(
    session_id_input TEXT,
    participant_id_input TEXT
) RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    total_score INTEGER := 0;
    response_record RECORD;
    question_data JSONB;
    correct_answer_id TEXT;
    response_time_seconds NUMERIC;
    time_bonus INTEGER;
    base_points INTEGER;
BEGIN
    -- Get responses from game_sessions JSONB
    FOR response_record IN
        SELECT 
            jsonb_array_elements(gs.responses) as response,
            gs.current_questions
        FROM game_sessions gs
        WHERE gs.id = session_id_input::uuid
    LOOP
        -- Extract response data
        IF (response_record.response->>'participant_id') = participant_id_input THEN
            -- Find question data from current_questions
            SELECT jsonb_array_elements(response_record.current_questions)
            INTO question_data
            WHERE (jsonb_array_elements(response_record.current_questions)->>'id') = 
                  (response_record.response->>'question_id');
            
            IF question_data IS NOT NULL THEN
                -- Handle new optimized structure
                IF question_data->>'correct' IS NOT NULL THEN
                    correct_answer_id := question_data->>'correct';
                    base_points := COALESCE((question_data->>'points')::INTEGER, 10);
                ELSE
                    -- Fallback to old structure
                    SELECT answer->>'id' INTO correct_answer_id
                    FROM jsonb_array_elements(question_data->'answers') as answer
                    WHERE (answer->>'is_correct')::boolean = true;
                    
                    base_points := COALESCE((question_data->>'points')::INTEGER, 10);
                END IF;
                
                -- Check if answer is correct
                IF (response_record.response->>'answer_id') = correct_answer_id THEN
                    -- Calculate time bonus based on response time
                    response_time_seconds := 0;
                    
                    -- Try to get cumulative_time first (preferred)
                    IF (response_record.response->>'cumulative_time') IS NOT NULL THEN
                        response_time_seconds := (response_record.response->>'cumulative_time')::NUMERIC / 1000.0;
                    ELSIF (response_record.response->>'started') IS NOT NULL AND 
                          (response_record.response->>'ended') IS NOT NULL THEN
                        -- Fallback to started/ended time calculation
                        response_time_seconds := EXTRACT(EPOCH FROM 
                            (response_record.response->>'ended')::timestamp - 
                            (response_record.response->>'started')::timestamp
                        );
                    END IF;
                    
                    -- Calculate time bonus (faster = more bonus)
                    time_bonus := 0;
                    IF response_time_seconds > 0 AND response_time_seconds <= 30 THEN
                        -- Time bonus: 0-50% of base points based on speed
                        time_bonus := ROUND(base_points * (30 - response_time_seconds) / 60.0);
                        time_bonus := GREATEST(0, LEAST(time_bonus, base_points / 2));
                    END IF;
                    
                    total_score := total_score + base_points + time_bonus;
                    
                    RAISE NOTICE 'Question %: Correct! Base: %, Time bonus: %, Total added: %', 
                        response_record.response->>'question_id', base_points, time_bonus, (base_points + time_bonus);
                END IF;
            ELSE
                RAISE NOTICE 'Question data not found for question_id: %', response_record.response->>'question_id';
            END IF;
        END IF;
    END LOOP;
    
    -- Update participant score in game_sessions participants JSONB
    UPDATE game_sessions 
    SET participants = (
        SELECT jsonb_agg(
            CASE 
                WHEN participant->>'id' = participant_id_input 
                THEN jsonb_set(participant, '{score}', to_jsonb(total_score))
                ELSE participant
            END
        )
        FROM jsonb_array_elements(participants) as participant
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

-- 2. Update get_game_leaderboard function for new structure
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
             jsonb_array_elements(gs.participants) as p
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
        LEFT JOIN profiles prof ON rp.p_user_id::uuid = prof.id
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

-- 3. Create helper function to validate question structure
CREATE OR REPLACE FUNCTION validate_question_structure(question_data JSONB)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
BEGIN
    -- Check if it has new structure (correct field)
    IF question_data->>'correct' IS NOT NULL THEN
        RETURN question_data ? 'id' AND 
               question_data ? 'question' AND 
               question_data ? 'answers' AND 
               question_data ? 'correct';
    END IF;
    
    -- Check old structure
    RETURN question_data ? 'id' AND 
           question_data ? 'question_text' AND 
           question_data ? 'answers';
END;
$$;

-- 4. Create function to get question correct answer (works with both structures)
CREATE OR REPLACE FUNCTION get_question_correct_answer_id(question_data JSONB)
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
    correct_answer_id TEXT;
BEGIN
    -- Handle new optimized structure
    IF question_data->>'correct' IS NOT NULL THEN
        RETURN question_data->>'correct';
    END IF;
    
    -- Fallback to old structure
    SELECT answer->>'id' INTO correct_answer_id
    FROM jsonb_array_elements(question_data->'answers') as answer
    WHERE (answer->>'is_correct')::boolean = true;
    
    RETURN correct_answer_id;
END;
$$;

-- Grant permissions
GRANT EXECUTE ON FUNCTION calculate_score(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION calculate_score(TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION get_game_leaderboard(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION get_game_leaderboard(TEXT) TO anon;
GRANT EXECUTE ON FUNCTION validate_question_structure(JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION validate_question_structure(JSONB) TO anon;
GRANT EXECUTE ON FUNCTION get_question_correct_answer_id(JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION get_question_correct_answer_id(JSONB) TO anon;

-- Add helpful comments
COMMENT ON FUNCTION calculate_score(TEXT, TEXT) IS 
'Calculates participant score with support for both old and new JSON structures. Includes time bonuses.';

COMMENT ON FUNCTION get_game_leaderboard(TEXT) IS 
'Returns game leaderboard with rankings and avatar URLs. Works with both old and new structures.';

COMMENT ON FUNCTION validate_question_structure(JSONB) IS 
'Validates question JSON structure for both old and new formats.';

COMMENT ON FUNCTION get_question_correct_answer_id(JSONB) IS 
'Gets correct answer ID from question data, supporting both old and new structures.';

-- Test the functions
DO $$
DECLARE
    test_question_new JSONB := '{
        "id": "test-q1",
        "question": "Test Question?",
        "points": 10,
        "correct": "1",
        "answers": [
            {"id": "0", "answer": "Wrong Answer"},
            {"id": "1", "answer": "Correct Answer"},
            {"id": "2", "answer": "Another Wrong Answer"}
        ]
    }';
    
    test_question_old JSONB := '{
        "id": "test-q2", 
        "question_text": "Old Test Question?",
        "points": 10,
        "answers": [
            {"id": "a1", "answer_text": "Wrong Answer", "is_correct": false},
            {"id": "a2", "answer_text": "Correct Answer", "is_correct": true},
            {"id": "a3", "answer_text": "Another Wrong Answer", "is_correct": false}
        ]
    }';
    
    correct_id TEXT;
BEGIN
    RAISE NOTICE '=== Testing updated database functions ===';
    
    -- Test structure validation
    RAISE NOTICE 'New structure valid: %', validate_question_structure(test_question_new);
    RAISE NOTICE 'Old structure valid: %', validate_question_structure(test_question_old);
    
    -- Test correct answer extraction
    SELECT get_question_correct_answer_id(test_question_new) INTO correct_id;
    RAISE NOTICE 'New structure correct answer: %', correct_id;
    
    SELECT get_question_correct_answer_id(test_question_old) INTO correct_id;
    RAISE NOTICE 'Old structure correct answer: %', correct_id;
    
    RAISE NOTICE '=== Function tests completed ===';
    
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Test failed with error: %', SQLERRM;
END;
$$;

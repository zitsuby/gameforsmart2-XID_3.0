-- Update Supabase Functions for Simplified Database Structure
-- File: scripts/112-update-supabase-functions-simplified-structure.sql
-- Purpose: Update Supabase functions to work with simplified responses and participants structure
-- Date: 2024-12-19

-- This script will:
-- 1. Update calculate_score function for simplified responses structure (only id, question_id, answer_id)
-- 2. Remove timing-related functions since timing fields are no longer available
-- 3. Update any other functions that depend on the old structure

-- Updated calculate_score function for simplified structure
CREATE OR REPLACE FUNCTION calculate_score(
    session_id_input TEXT,
    participant_id_input TEXT
) RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    total_score INTEGER := 0;
    session_record RECORD;
    response_item JSONB;
    question_item JSONB;
    correct_answer_id TEXT;
    base_points INTEGER;
    participant_responses JSONB[];
    session_questions JSONB[];
    participant_group JSONB;
BEGIN
    -- Get session data
    SELECT responses, current_questions, participants
    INTO session_record
    FROM game_sessions 
    WHERE id = session_id_input::uuid;
    
    IF session_record IS NULL THEN
        RAISE NOTICE 'Session not found: %', session_id_input;
        RETURN 0;
    END IF;
    
    -- Extract participant responses - handle optimized structure
    IF jsonb_typeof(session_record.responses) = 'array' AND jsonb_array_length(session_record.responses) > 0 THEN
        -- Look for participant in optimized structure
        -- Structure: [{"participant": "uuid", "answers": [...]}]
        SELECT participant INTO participant_group
        FROM jsonb_array_elements(session_record.responses) participant
        WHERE participant->>'participant' = participant_id_input;
        
        IF participant_group IS NOT NULL AND participant_group->'answers' IS NOT NULL THEN
            -- Found optimized structure with 'answers' field
            SELECT ARRAY(
                SELECT value 
                FROM jsonb_array_elements(participant_group->'answers')
            ) INTO participant_responses;
            RAISE NOTICE 'Found optimized structure: % responses for participant %', 
                array_length(participant_responses, 1), participant_id_input;
        ELSE
            -- Try legacy structure
            SELECT ARRAY(
                SELECT value 
                FROM jsonb_array_elements(session_record.responses) 
                WHERE value->>'participant_id' = participant_id_input
            ) INTO participant_responses;
            RAISE NOTICE 'Using legacy structure: % responses found', array_length(participant_responses, 1);
        END IF;
    ELSE
        -- Empty or invalid responses
        participant_responses := '{}';
        RAISE NOTICE 'No responses found for participant: %', participant_id_input;
    END IF;
    
    -- Get session questions
    IF session_record.current_questions IS NOT NULL AND jsonb_array_length(session_record.current_questions) > 0 THEN
        SELECT ARRAY(SELECT value FROM jsonb_array_elements(session_record.current_questions)) INTO session_questions;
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
    
    -- Calculate score from responses
    FOREACH response_item IN ARRAY participant_responses
    LOOP
        -- Find corresponding question
        SELECT q INTO question_item
        FROM unnest(session_questions) q
        WHERE q->>'id' = response_item->>'question_id';
        
        IF question_item IS NOT NULL THEN
            -- Get correct answer ID (support both old and new question structures)
            IF question_item->>'correct' IS NOT NULL THEN
                -- New optimized structure
                correct_answer_id := question_item->>'correct';
            ELSE
                -- Old structure - find correct answer
                SELECT answer->>'id' INTO correct_answer_id
                FROM jsonb_array_elements(question_item->'answers') answer
                WHERE (answer->>'is_correct')::boolean = true;
            END IF;
            
            -- Get question points (use actual points from question)
            base_points := COALESCE((question_item->>'points')::INTEGER, 10);
            
            -- Award points for correct answers only (no time bonus since timing is removed)
            IF response_item->>'answer_id' = correct_answer_id THEN
                total_score := total_score + base_points;
                RAISE NOTICE 'CORRECT! Question: %, Selected: %, Points: %, Total: %', 
                    question_item->>'id', response_item->>'answer_id', base_points, total_score;
            ELSE
                RAISE NOTICE 'Wrong. Question: %, Selected: %, Correct: %', 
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
    
    RAISE NOTICE 'FINAL SCORE for participant %: %', participant_id_input, total_score;
    RETURN total_score;
    
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'ERROR in calculate_score: %', SQLERRM;
        RETURN 0;
END;
$$;

-- Remove timing-related functions since timing fields are no longer available
DROP FUNCTION IF EXISTS average_response_time(TEXT, TEXT);
DROP FUNCTION IF EXISTS get_participant_cumulative_times(TEXT, TEXT);
DROP FUNCTION IF EXISTS get_question_average_time(TEXT, TEXT);
DROP FUNCTION IF EXISTS get_session_timing_analytics(TEXT);

-- Drop existing get_game_leaderboard function to avoid parameter conflicts
DROP FUNCTION IF EXISTS get_game_leaderboard(TEXT);

-- Update get_game_leaderboard function if it exists (simplified version)
CREATE OR REPLACE FUNCTION get_game_leaderboard(
    session_id_input TEXT
) RETURNS TABLE (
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
            (participant->>'id')::TEXT as p_id,
            (participant->>'nickname')::TEXT as p_nickname,
            COALESCE((participant->>'score')::INTEGER, 0) as p_score,
            (participant->>'user_id')::TEXT as p_user_id
        FROM game_sessions gs,
             jsonb_array_elements(gs.participants) participant
        WHERE gs.id = session_id_input::uuid
    ),
    ranked_participants AS (
        SELECT 
            pd.*,
            RANK() OVER (ORDER BY pd.p_score DESC) as participant_rank,
            COALESCE(p.avatar_url, '') as p_avatar_url
        FROM participant_data pd
        LEFT JOIN profiles p ON p.id = pd.p_user_id::uuid
    )
    SELECT 
        rp.p_id,
        rp.p_nickname,
        rp.p_score,
        rp.participant_rank,
        rp.p_user_id,
        rp.p_avatar_url
    FROM ranked_participants rp
    ORDER BY rp.p_score DESC, rp.p_nickname ASC;
END;
$$;

-- Grant permissions
GRANT EXECUTE ON FUNCTION calculate_score(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION calculate_score(TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION get_game_leaderboard(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION get_game_leaderboard(TEXT) TO anon;

-- Add helpful comments
COMMENT ON FUNCTION calculate_score(TEXT, TEXT) IS 
'Updated score calculation function for simplified responses structure. Only uses id, question_id, answer_id fields. No timing bonus.';

COMMENT ON FUNCTION get_game_leaderboard(TEXT) IS 
'Updated leaderboard function for simplified structure. Returns participant ranking based on score only.';

-- Clean up any orphaned timing functions
DO $$
DECLARE
    func_name TEXT;
BEGIN
    -- List of timing-related functions to remove
    FOR func_name IN 
        SELECT routine_name 
        FROM information_schema.routines 
        WHERE routine_schema = 'public' 
        AND routine_type = 'FUNCTION'
        AND (routine_name LIKE '%time%' OR routine_name LIKE '%cumulative%')
        AND routine_name NOT IN ('calculate_score', 'get_game_leaderboard')
    LOOP
        BEGIN
            EXECUTE 'DROP FUNCTION IF EXISTS ' || func_name || ' CASCADE';
            RAISE NOTICE 'Dropped timing function: %', func_name;
        EXCEPTION
            WHEN OTHERS THEN
                RAISE NOTICE 'Could not drop function %: %', func_name, SQLERRM;
        END;
    END LOOP;
END;
$$;

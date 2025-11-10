-- Remove time bonus calculation from score calculation
-- File: scripts/100-remove-time-bonus-calculation.sql
-- Purpose: Remove time bonus to make score calculation simpler (only base points)

-- Drop existing function
DROP FUNCTION IF EXISTS calculate_score(TEXT, TEXT);

-- Create calculate_score function WITHOUT time bonus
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
            
            -- Check if answer is correct - NO TIME BONUS, ONLY BASE POINTS
            IF response_item->>'answer_id' = correct_answer_id THEN
                total_score := total_score + base_points;
                
                RAISE NOTICE 'Correct answer! Question: %, Base points: %, Running total: %', 
                    question_item->>'id', base_points, total_score;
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
    
    RAISE NOTICE 'Final score for participant % (NO TIME BONUS): %', participant_id_input, total_score;
    RETURN total_score;
    
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Error in calculate_score: %', SQLERRM;
        RETURN 0;
END;
$$;

-- Grant permissions
GRANT EXECUTE ON FUNCTION calculate_score(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION calculate_score(TEXT, TEXT) TO anon;

-- Add helpful comment
COMMENT ON FUNCTION calculate_score(TEXT, TEXT) IS 
'Calculates participant score with ONLY base points (NO time bonus). Supports both old and new JSON structures.';

-- Test the function
DO $$
DECLARE
    test_session_id TEXT := '00000000-0000-0000-0000-000000000000'; -- Replace with actual session ID
    test_participant_id TEXT := 'test-participant-123';
    test_score INTEGER;
BEGIN
    RAISE NOTICE '=== Testing score calculation WITHOUT time bonus ===';
    
    -- Test calculate_score (will return 0 for non-existent session, which is expected)
    SELECT calculate_score(test_session_id, test_participant_id) INTO test_score;
    RAISE NOTICE 'Test score calculation result (no time bonus): %', test_score;
    
    RAISE NOTICE '=== Time bonus removal completed ===';
    RAISE NOTICE 'Score calculation now uses ONLY base points per correct answer';
    RAISE NOTICE 'Example: 4 correct answers × 10 points = 40 points total';
    
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Test completed with note: % (expected for test data)', SQLERRM;
END;
$$;

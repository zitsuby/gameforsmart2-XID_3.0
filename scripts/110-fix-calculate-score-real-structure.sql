-- Fix calculate_score function for actual data structure
-- File: scripts/110-fix-calculate-score-real-structure.sql
-- Purpose: Fix score calculation to handle the real optimized responses structure
-- Date: 2024-12-19

-- Drop existing function
DROP FUNCTION IF EXISTS calculate_score(TEXT, TEXT);

-- Create fixed calculate_score function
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
    
    -- Extract participant responses - handle real structure
    IF jsonb_typeof(session_record.responses) = 'array' AND jsonb_array_length(session_record.responses) > 0 THEN
        -- Look for participant in optimized structure
        -- Real structure: [{"participant": "uuid", "answers": [...]}]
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
            -- Try legacy structure or different optimized structure
            SELECT participant INTO participant_group
            FROM jsonb_array_elements(session_record.responses) participant
            WHERE participant->>'participant_id' = participant_id_input;
            
            IF participant_group IS NOT NULL AND participant_group->'responses' IS NOT NULL THEN
                -- Optimized structure with 'responses' field
                SELECT ARRAY(
                    SELECT value 
                    FROM jsonb_array_elements(participant_group->'responses')
                ) INTO participant_responses;
                RAISE NOTICE 'Found alt optimized structure: % responses for participant %', 
                    array_length(participant_responses, 1), participant_id_input;
            ELSE
                -- Legacy flat array structure
                SELECT ARRAY(
                    SELECT value 
                    FROM jsonb_array_elements(session_record.responses) 
                    WHERE value->>'participant_id' = participant_id_input
                ) INTO participant_responses;
                RAISE NOTICE 'Using legacy structure: % responses found', array_length(participant_responses, 1);
            END IF;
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
            
            -- Get question points (no default, use actual points)
            base_points := (question_item->>'points')::INTEGER;
            
            -- Award points for correct answers only (no time bonus)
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

-- Grant permissions
GRANT EXECUTE ON FUNCTION calculate_score(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION calculate_score(TEXT, TEXT) TO anon;

-- Add helpful comment
COMMENT ON FUNCTION calculate_score(TEXT, TEXT) IS 
'Fixed score calculation function. Handles real optimized structure: [{"participant": "uuid", "answers": [...]}]. Uses actual question points, no time bonus.';

-- Test with the real data
DO $$
DECLARE
    test_session_id TEXT := 'da81554e-c720-4a66-b55a-02deffc55464';
    test_participant_id TEXT := 'ab86a6b6-ce59-4934-8c0f-18e406e01582';
    test_score INTEGER;
BEGIN
    RAISE NOTICE '=== Testing fixed calculate_score function ===';
    RAISE NOTICE 'Session: %', test_session_id;
    RAISE NOTICE 'Participant: %', test_participant_id;
    
    -- Test calculate_score with real data
    SELECT calculate_score(test_session_id, test_participant_id) INTO test_score;
    RAISE NOTICE '=== FINAL RESULT: Score = % ===', test_score;
    
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Test error: %', SQLERRM;
END;
$$;

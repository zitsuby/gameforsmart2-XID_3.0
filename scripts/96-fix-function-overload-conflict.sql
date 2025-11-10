-- Script to fix function overload conflict
-- File: scripts/96-fix-function-overload-conflict.sql
-- Purpose: Remove conflicting shuffle functions and create a single clean version

-- Drop ALL versions of shuffle functions to avoid conflicts
DROP FUNCTION IF EXISTS shuffle_questions_for_player(JSONB, TEXT);
DROP FUNCTION IF EXISTS shuffle_questions_for_player(JSONB, UUID);
DROP FUNCTION IF EXISTS shuffle_answers_for_player(JSONB, TEXT);
DROP FUNCTION IF EXISTS shuffle_answers_for_player(JSONB, UUID);

-- Create single, clean version of shuffle_questions_for_player
CREATE OR REPLACE FUNCTION shuffle_questions_for_player(
    p_questions JSONB,
    p_participant_id TEXT
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    shuffled_questions JSONB := '[]'::jsonb;
    participant_seed TEXT;
BEGIN
    -- Input validation
    IF p_questions IS NULL OR jsonb_array_length(p_questions) = 0 THEN
        RAISE NOTICE 'shuffle_questions_for_player: Empty or null questions input';
        RETURN '[]'::jsonb;
    END IF;
    
    IF p_participant_id IS NULL OR trim(p_participant_id) = '' THEN
        RAISE NOTICE 'shuffle_questions_for_player: Empty or null participant_id, returning original questions';
        RETURN p_questions;
    END IF;
    
    -- Create participant seed for consistent shuffling
    participant_seed := trim(p_participant_id);
    
    RAISE NOTICE 'shuffle_questions_for_player: Processing % questions for participant %', 
                 jsonb_array_length(p_questions), participant_seed;
    
    -- Shuffle questions using deterministic random based on participant ID
    WITH numbered_questions AS (
        SELECT 
            value as question,
            row_number() OVER () - 1 as original_index
        FROM jsonb_array_elements(p_questions)
    ),
    seeded_random AS (
        SELECT 
            question,
            original_index,
            -- Generate deterministic "random" number for shuffling
            -- Use a more robust hashing approach
            ABS(
                ('x' || substr(
                    md5(participant_seed || '_question_' || original_index::text), 
                    1, 8
                ))::bit(32)::int
            ) as random_seed
        FROM numbered_questions
    )
    SELECT jsonb_agg(question ORDER BY random_seed) INTO shuffled_questions
    FROM seeded_random;
    
    IF shuffled_questions IS NULL THEN
        RAISE NOTICE 'shuffle_questions_for_player: Shuffling failed, returning original questions';
        RETURN p_questions;
    END IF;
    
    RAISE NOTICE 'shuffle_questions_for_player: Successfully shuffled % questions', 
                 jsonb_array_length(shuffled_questions);
    
    RETURN shuffled_questions;
    
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'shuffle_questions_for_player: Exception occurred: %, returning original questions', SQLERRM;
        -- Return original questions if shuffling fails
        RETURN p_questions;
END;
$$;

-- Add helpful comment
COMMENT ON FUNCTION shuffle_questions_for_player(JSONB, TEXT) IS 
'Shuffles questions deterministically based on participant ID. Returns original questions if error occurs. Includes detailed logging for debugging.';

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION shuffle_questions_for_player(JSONB, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION shuffle_questions_for_player(JSONB, TEXT) TO anon;

-- Test the function
DO $$
DECLARE
    test_questions JSONB := '[
        {"id": "q1", "question": "Test Question 1", "correct": "0", "answers": [{"id": "0", "answer": "Answer A"}]},
        {"id": "q2", "question": "Test Question 2", "correct": "1", "answers": [{"id": "1", "answer": "Answer B"}]},
        {"id": "q3", "question": "Test Question 3", "correct": "0", "answers": [{"id": "0", "answer": "Answer C"}]}
    ]'::jsonb;
    result JSONB;
    test_participant TEXT := 'test-participant-123';
BEGIN
    RAISE NOTICE '=== Testing shuffle_questions_for_player ===';
    
    -- Test 1: Valid input
    RAISE NOTICE 'Test 1: Valid input';
    SELECT shuffle_questions_for_player(test_questions, test_participant) INTO result;
    RAISE NOTICE 'Result: % questions returned', jsonb_array_length(result);
    
    -- Test 2: NULL questions
    RAISE NOTICE 'Test 2: NULL questions';
    SELECT shuffle_questions_for_player(NULL, test_participant) INTO result;
    RAISE NOTICE 'Result: % questions returned', jsonb_array_length(result);
    
    -- Test 3: Empty participant ID
    RAISE NOTICE 'Test 3: Empty participant ID';
    SELECT shuffle_questions_for_player(test_questions, '') INTO result;
    RAISE NOTICE 'Result: % questions returned', jsonb_array_length(result);
    
    -- Test 4: NULL participant ID
    RAISE NOTICE 'Test 4: NULL participant ID';
    SELECT shuffle_questions_for_player(test_questions, NULL) INTO result;
    RAISE NOTICE 'Result: % questions returned', jsonb_array_length(result);
    
    -- Test 5: Empty questions array
    RAISE NOTICE 'Test 5: Empty questions array';
    SELECT shuffle_questions_for_player('[]'::jsonb, test_participant) INTO result;
    RAISE NOTICE 'Result: % questions returned', jsonb_array_length(result);
    
    RAISE NOTICE '=== All tests completed ===';
    
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Test failed with error: %', SQLERRM;
END;
$$;


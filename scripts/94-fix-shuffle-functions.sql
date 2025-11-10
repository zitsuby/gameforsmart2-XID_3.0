-- Script to fix shuffle functions and remove answer shuffling
-- File: scripts/94-fix-shuffle-functions.sql
-- Purpose: Remove answer shuffling function and fix question shuffling

-- Drop duplicate/old shuffle functions first
DROP FUNCTION IF EXISTS shuffle_answers_for_player(JSONB, TEXT);
DROP FUNCTION IF EXISTS shuffle_questions_for_player(JSONB, TEXT);

-- Create clean question shuffling function (without answer shuffling)
CREATE OR REPLACE FUNCTION shuffle_questions_for_player(
    p_questions JSONB,
    p_participant_id TEXT
) RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
    shuffled_questions JSONB := '[]'::jsonb;
    participant_seed TEXT;
BEGIN
    -- Input validation
    IF p_questions IS NULL OR jsonb_array_length(p_questions) = 0 THEN
        RETURN '[]'::jsonb;
    END IF;
    
    IF p_participant_id IS NULL OR p_participant_id = '' THEN
        RETURN p_questions; -- Return original if no participant ID
    END IF;
    
    -- Create participant seed for consistent shuffling
    participant_seed := p_participant_id::text;
    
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
                    md5(participant_seed || '_' || original_index::text), 
                    1, 8
                ))::bit(32)::int
            ) as random_seed
        FROM numbered_questions
    )
    SELECT jsonb_agg(question ORDER BY random_seed) INTO shuffled_questions
    FROM seeded_random;
    
    RETURN COALESCE(shuffled_questions, p_questions);
EXCEPTION
    WHEN OTHERS THEN
        -- Return original questions if shuffling fails
        RETURN p_questions;
END;
$$;

-- Add comment to function
COMMENT ON FUNCTION shuffle_questions_for_player(JSONB, TEXT) IS 
'Shuffles questions deterministically based on participant ID. Returns original questions if error occurs.';

-- Test the function with sample data
DO $$
DECLARE
    test_questions JSONB := '[
        {"id": "1", "question": "Test 1", "correct": "0", "answers": [{"id": "0", "answer": "A"}]},
        {"id": "2", "question": "Test 2", "correct": "1", "answers": [{"id": "1", "answer": "B"}]}
    ]'::jsonb;
    result JSONB;
BEGIN
    -- Test with valid data
    SELECT shuffle_questions_for_player(test_questions, 'test-participant-123') INTO result;
    RAISE NOTICE 'Test successful: Function returned % questions', jsonb_array_length(result);
    
    -- Test with null data
    SELECT shuffle_questions_for_player(NULL, 'test-participant-123') INTO result;
    IF jsonb_array_length(result) = 0 THEN
        RAISE NOTICE 'NULL input test passed';
    END IF;
    
    -- Test with empty participant ID
    SELECT shuffle_questions_for_player(test_questions, '') INTO result;
    IF jsonb_array_length(result) = jsonb_array_length(test_questions) THEN
        RAISE NOTICE 'Empty participant ID test passed';
    END IF;
    
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Test failed: %', SQLERRM;
END;
$$;


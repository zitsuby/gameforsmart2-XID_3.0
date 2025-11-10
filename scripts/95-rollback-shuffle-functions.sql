-- Rollback script for shuffle functions
-- File: scripts/95-rollback-shuffle-functions.sql
-- Purpose: Restore original shuffle functions if needed

-- Restore original shuffle_questions_for_player function
CREATE OR REPLACE FUNCTION shuffle_questions_for_player(
    p_questions JSONB,
    p_participant_id TEXT
) RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
    shuffled_questions JSONB;
    participant_seed TEXT;
BEGIN
    IF p_questions IS NULL OR jsonb_array_length(p_questions) = 0 THEN
        RETURN '[]'::jsonb;
    END IF;
    
    -- Create participant-specific seed
    participant_seed := p_participant_id;
    
    -- Shuffle questions based on participant seed
    WITH numbered_questions AS (
        SELECT 
            value as question,
            row_number() OVER () as rn
        FROM jsonb_array_elements(p_questions)
    ),
    seeded_random AS (
        SELECT 
            question,
            -- Create deterministic "random" number based on participant seed and question index
            ABS(('x' || md5(participant_seed || rn::text))::bit(32)::int) % 1000000 as seed_value
        FROM numbered_questions
    )
    SELECT jsonb_agg(question ORDER BY seed_value) INTO shuffled_questions
    FROM seeded_random;
    
    RETURN COALESCE(shuffled_questions, '[]'::jsonb);
END;
$$;

-- Restore shuffle_answers_for_player function (if needed)
CREATE OR REPLACE FUNCTION shuffle_answers_for_player(
    p_questions JSONB,
    p_participant_id TEXT
) RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
    result_questions JSONB := '[]'::jsonb;
    question_item JSONB;
    shuffled_answers JSONB;
    participant_seed TEXT;
    question_seed TEXT;
    i INTEGER;
BEGIN
    IF p_questions IS NULL OR jsonb_array_length(p_questions) = 0 THEN
        RETURN '[]'::jsonb;
    END IF;
    
    participant_seed := p_participant_id::text;
    
    -- Process each question
    FOR i IN 0..(jsonb_array_length(p_questions) - 1) LOOP
        question_item := p_questions->i;
        question_seed := participant_seed || (question_item->>'id');
        
        -- Shuffle answers for this question (new structure)
        WITH numbered_answers AS (
            SELECT 
                value as answer,
                (value->>'id')::text as answer_id,
                row_number() OVER () - 1 as original_index
            FROM jsonb_array_elements(question_item->'answers')
        ),
        seeded_random AS (
            SELECT 
                answer,
                answer_id,
                original_index,
                -- Generate deterministic "random" number for answer shuffling
                (('x' || substr(md5(question_seed || original_index::text), 1, 8))::bit(32)::int) as random_seed
            FROM numbered_answers
        ),
        shuffled AS (
            SELECT 
                -- Update answer with new shuffled ID
                jsonb_set(answer, '{id}', to_jsonb(row_number() OVER (ORDER BY random_seed) - 1)) as shuffled_answer,
                answer_id,
                row_number() OVER (ORDER BY random_seed) - 1 as new_position
            FROM seeded_random
        )
        SELECT jsonb_agg(shuffled_answer ORDER BY new_position) INTO shuffled_answers
        FROM shuffled;
        
        -- Update correct answer index based on shuffling
        WITH correct_mapping AS (
            SELECT new_position::text as new_correct_id
            FROM (
                SELECT 
                    (value->>'id')::text as original_id,
                    row_number() OVER () - 1 as original_index
                FROM jsonb_array_elements(question_item->'answers')
            ) original
            JOIN (
                SELECT 
                    answer_id as original_id,
                    new_position
                FROM (
                    SELECT 
                        value as answer,
                        (value->>'id')::text as answer_id,
                        row_number() OVER () - 1 as original_index
                    FROM jsonb_array_elements(question_item->'answers')
                ) numbered
                JOIN (
                    SELECT 
                        answer_id,
                        row_number() OVER (ORDER BY random_seed) - 1 as new_position
                    FROM (
                        SELECT 
                            (value->>'id')::text as answer_id,
                            (('x' || substr(md5(question_seed || (row_number() OVER () - 1)::text), 1, 8))::bit(32)::int) as random_seed
                        FROM jsonb_array_elements(question_item->'answers')
                    ) seeded
                ) shuffled ON numbered.answer_id = shuffled.answer_id
            ) shuffled_mapping ON original.original_id = shuffled_mapping.original_id
            WHERE original.original_id = (question_item->>'correct')
        )
        SELECT 
            jsonb_set(
                jsonb_set(question_item, '{answers}', shuffled_answers),
                '{correct}', 
                to_jsonb((SELECT new_correct_id FROM correct_mapping))
            )
        INTO question_item;
        
        result_questions := result_questions || question_item;
    END LOOP;
    
    RETURN result_questions;
END;
$$;


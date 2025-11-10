-- Migration: Optimize JSON structure for better efficiency
-- Created: 2024-12-19
-- Purpose: Simplify JSON structures in quizzes.questions, game_sessions.responses, and game_sessions.current_questions

-- ========================================
-- STEP 1: Create backup functions
-- ========================================

-- Function to backup current questions structure
CREATE OR REPLACE FUNCTION backup_questions_structure()
RETURNS TABLE(quiz_id UUID, old_questions JSONB) 
LANGUAGE plpgsql AS $$
BEGIN
    RETURN QUERY
    SELECT q.id, q.questions
    FROM quizzes q
    WHERE q.questions IS NOT NULL AND q.questions != '[]'::jsonb;
END;
$$;

-- Function to backup current responses structure  
CREATE OR REPLACE FUNCTION backup_responses_structure()
RETURNS TABLE(session_id UUID, old_responses JSONB)
LANGUAGE plpgsql AS $$
BEGIN
    RETURN QUERY
    SELECT gs.id, gs.responses
    FROM game_sessions gs
    WHERE gs.responses IS NOT NULL AND gs.responses != '[]'::jsonb;
END;
$$;

-- Function to backup current_questions structure
CREATE OR REPLACE FUNCTION backup_current_questions_structure()
RETURNS TABLE(session_id UUID, old_current_questions JSONB)
LANGUAGE plpgsql AS $$
BEGIN
    RETURN QUERY
    SELECT gs.id, gs.current_questions
    FROM game_sessions gs
    WHERE gs.current_questions IS NOT NULL AND gs.current_questions != '[]'::jsonb;
END;
$$;

-- ========================================
-- STEP 2: Create transformation functions
-- ========================================

-- Function to transform questions from old to new structure
CREATE OR REPLACE FUNCTION transform_questions_to_new_structure(old_questions JSONB)
RETURNS JSONB
LANGUAGE plpgsql AS $$
DECLARE
    new_questions JSONB := '[]'::jsonb;
    question_item JSONB;
    new_question JSONB;
    answer_item JSONB;
    new_answers JSONB;
    correct_answer_index TEXT := '0';
    i INTEGER;
BEGIN
    -- Process each question
    FOR i IN 0..(jsonb_array_length(old_questions) - 1) LOOP
        question_item := old_questions->i;
        new_answers := '[]'::jsonb;
        correct_answer_index := '0';
        
        -- Process answers and find correct one
        IF question_item->'answers' IS NOT NULL THEN
            FOR j IN 0..(jsonb_array_length(question_item->'answers') - 1) LOOP
                answer_item := (question_item->'answers')->j;
                
                -- Check if this is the correct answer
                IF (answer_item->>'is_correct')::boolean = true THEN
                    correct_answer_index := j::text;
                END IF;
                
                -- Create new answer structure
                new_answers := new_answers || jsonb_build_object(
                    'id', j::text,
                    'answer', answer_item->>'answer_text',
                    'image', answer_item->>'image_url'
                );
            END LOOP;
        END IF;
        
        -- Create new question structure
        new_question := jsonb_build_object(
            'id', question_item->>'id',
            'question', question_item->>'question_text',
            'type', question_item->>'question_type',
            'image', question_item->>'image_url',
            'points', COALESCE((question_item->>'points')::integer, 10),
            'correct', correct_answer_index,
            'answers', new_answers
        );
        
        new_questions := new_questions || new_question;
    END LOOP;
    
    RETURN new_questions;
END;
$$;

-- Function to transform responses from old to new structure
CREATE OR REPLACE FUNCTION transform_responses_to_new_structure(old_responses JSONB)
RETURNS JSONB
LANGUAGE plpgsql AS $$
DECLARE
    new_responses JSONB := '[]'::jsonb;
    response_item JSONB;
    new_response JSONB;
    i INTEGER;
BEGIN
    -- Process each response
    FOR i IN 0..(jsonb_array_length(old_responses) - 1) LOOP
        response_item := old_responses->i;
        
        -- Create new response structure
        new_response := jsonb_build_object(
            'id', response_item->>'id',
            'question_id', response_item->>'question_id',
            'participant_id', response_item->>'participant_id',
            'answer_id', response_item->>'answer_id',
            'started', response_item->>'started_at',
            'ended', response_item->>'ended_at',
            'cumulative_time', COALESCE((response_item->>'cumulative_time')::integer, 0)
        );
        
        new_responses := new_responses || new_response;
    END LOOP;
    
    RETURN new_responses;
END;
$$;

-- ========================================
-- STEP 3: Create backup tables
-- ========================================

-- Create backup table for questions
CREATE TABLE IF NOT EXISTS backup_questions_structure (
    quiz_id UUID PRIMARY KEY,
    old_questions JSONB,
    backup_date TIMESTAMP DEFAULT NOW()
);

-- Create backup table for responses
CREATE TABLE IF NOT EXISTS backup_responses_structure (
    session_id UUID PRIMARY KEY,
    old_responses JSONB,
    backup_date TIMESTAMP DEFAULT NOW()
);

-- Create backup table for current_questions
CREATE TABLE IF NOT EXISTS backup_current_questions_structure (
    session_id UUID PRIMARY KEY,
    old_current_questions JSONB,
    backup_date TIMESTAMP DEFAULT NOW()
);

-- ========================================
-- STEP 4: Backup existing data
-- ========================================

-- Backup questions
INSERT INTO backup_questions_structure (quiz_id, old_questions)
SELECT quiz_id, old_questions 
FROM backup_questions_structure()
ON CONFLICT (quiz_id) DO NOTHING;

-- Backup responses
INSERT INTO backup_responses_structure (session_id, old_responses)
SELECT session_id, old_responses 
FROM backup_responses_structure()
ON CONFLICT (session_id) DO NOTHING;

-- Backup current_questions
INSERT INTO backup_current_questions_structure (session_id, old_current_questions)
SELECT session_id, old_current_questions 
FROM backup_current_questions_structure()
ON CONFLICT (session_id) DO NOTHING;

-- ========================================
-- STEP 5: Transform existing data
-- ========================================

-- Transform questions in quizzes table
UPDATE quizzes 
SET questions = transform_questions_to_new_structure(questions)
WHERE questions IS NOT NULL 
  AND questions != '[]'::jsonb 
  AND jsonb_array_length(questions) > 0;

-- Transform responses in game_sessions table
UPDATE game_sessions 
SET responses = transform_responses_to_new_structure(responses)
WHERE responses IS NOT NULL 
  AND responses != '[]'::jsonb 
  AND jsonb_array_length(responses) > 0;

-- Transform current_questions in game_sessions table
UPDATE game_sessions 
SET current_questions = transform_questions_to_new_structure(current_questions)
WHERE current_questions IS NOT NULL 
  AND current_questions != '[]'::jsonb 
  AND jsonb_array_length(current_questions) > 0;

-- ========================================
-- STEP 6: Update helper functions for new structure
-- ========================================

-- Update select_questions_for_session function
CREATE OR REPLACE FUNCTION select_questions_for_session(
    p_quiz_id UUID,
    p_session_id UUID,
    p_question_limit TEXT DEFAULT 'all'
)
RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
    all_questions JSONB;
    selected_questions JSONB := '[]'::jsonb;
    question_count INTEGER;
    limit_number INTEGER;
    session_seed TEXT;
    question_item JSONB;
BEGIN
    -- Get all questions from the quiz (new structure)
    SELECT questions INTO all_questions
    FROM quizzes 
    WHERE id = p_quiz_id;
    
    IF all_questions IS NULL THEN
        RETURN '[]'::jsonb;
    END IF;
    
    question_count := jsonb_array_length(all_questions);
    
    -- Handle question limit
    IF p_question_limit = 'all' OR p_question_limit IS NULL THEN
        RETURN all_questions;
    END IF;
    
    -- Parse question limit
    BEGIN
        limit_number := p_question_limit::integer;
    EXCEPTION WHEN OTHERS THEN
        RETURN all_questions;
    END;
    
    -- If limit >= total questions, return all
    IF limit_number >= question_count THEN
        RETURN all_questions;
    END IF;
    
    -- Create session seed for consistent selection
    session_seed := p_session_id::text;
    
    -- Select questions using deterministic random based on session ID
    WITH numbered_questions AS (
        SELECT 
            value as question,
            row_number() OVER () - 1 as original_index
        FROM jsonb_array_elements(all_questions)
    ),
    seeded_random AS (
        SELECT 
            question,
            original_index,
            -- Generate deterministic "random" number based on session_seed + index
            (('x' || substr(md5(session_seed || original_index::text), 1, 8))::bit(32)::int) as random_seed
        FROM numbered_questions
    ),
    selected_indices AS (
        SELECT question, original_index
        FROM seeded_random
        ORDER BY random_seed
        LIMIT limit_number
    )
    SELECT jsonb_agg(question ORDER BY original_index) INTO selected_questions
    FROM selected_indices;
    
    RETURN COALESCE(selected_questions, '[]'::jsonb);
END;
$$;

-- Update shuffle_questions_for_player function
CREATE OR REPLACE FUNCTION shuffle_questions_for_player(
    p_questions JSONB,
    p_participant_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
    shuffled_questions JSONB := '[]'::jsonb;
    participant_seed TEXT;
BEGIN
    IF p_questions IS NULL OR jsonb_array_length(p_questions) = 0 THEN
        RETURN '[]'::jsonb;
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
            (('x' || substr(md5(participant_seed || original_index::text), 1, 8))::bit(32)::int) as random_seed
        FROM numbered_questions
    )
    SELECT jsonb_agg(question ORDER BY random_seed) INTO shuffled_questions
    FROM seeded_random;
    
    RETURN COALESCE(shuffled_questions, '[]'::jsonb);
END;
$$;

-- Update shuffle_answers_for_player function  
CREATE OR REPLACE FUNCTION shuffle_answers_for_player(
    p_questions JSONB,
    p_participant_id UUID
)
RETURNS JSONB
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

-- ========================================
-- STEP 7: Create validation function
-- ========================================

CREATE OR REPLACE FUNCTION validate_json_transformation()
RETURNS TABLE(
    table_name TEXT,
    total_records INTEGER,
    transformed_records INTEGER,
    validation_status TEXT
) 
LANGUAGE plpgsql AS $$
BEGIN
    -- Validate quizzes transformation
    RETURN QUERY
    SELECT 
        'quizzes'::TEXT,
        (SELECT COUNT(*)::INTEGER FROM quizzes WHERE questions IS NOT NULL),
        (SELECT COUNT(*)::INTEGER FROM quizzes WHERE questions IS NOT NULL AND questions->0->>'question' IS NOT NULL),
        CASE 
            WHEN (SELECT COUNT(*) FROM quizzes WHERE questions IS NOT NULL) = 
                 (SELECT COUNT(*) FROM quizzes WHERE questions IS NOT NULL AND questions->0->>'question' IS NOT NULL)
            THEN 'SUCCESS' 
            ELSE 'PARTIAL' 
        END::TEXT;
    
    -- Validate game_sessions responses transformation
    RETURN QUERY
    SELECT 
        'game_sessions.responses'::TEXT,
        (SELECT COUNT(*)::INTEGER FROM game_sessions WHERE responses IS NOT NULL AND jsonb_array_length(responses) > 0),
        (SELECT COUNT(*)::INTEGER FROM game_sessions WHERE responses IS NOT NULL AND responses->0->>'started' IS NOT NULL),
        CASE 
            WHEN (SELECT COUNT(*) FROM game_sessions WHERE responses IS NOT NULL AND jsonb_array_length(responses) > 0) = 
                 (SELECT COUNT(*) FROM game_sessions WHERE responses IS NOT NULL AND responses->0->>'started' IS NOT NULL)
            THEN 'SUCCESS' 
            ELSE 'PARTIAL' 
        END::TEXT;
    
    -- Validate game_sessions current_questions transformation
    RETURN QUERY
    SELECT 
        'game_sessions.current_questions'::TEXT,
        (SELECT COUNT(*)::INTEGER FROM game_sessions WHERE current_questions IS NOT NULL AND jsonb_array_length(current_questions) > 0),
        (SELECT COUNT(*)::INTEGER FROM game_sessions WHERE current_questions IS NOT NULL AND current_questions->0->>'question' IS NOT NULL),
        CASE 
            WHEN (SELECT COUNT(*) FROM game_sessions WHERE current_questions IS NOT NULL AND jsonb_array_length(current_questions) > 0) = 
                 (SELECT COUNT(*) FROM game_sessions WHERE current_questions IS NOT NULL AND current_questions->0->>'question' IS NOT NULL)
            THEN 'SUCCESS' 
            ELSE 'PARTIAL' 
        END::TEXT;
END;
$$;

-- ========================================
-- STEP 8: Log transformation results
-- ========================================

-- Display transformation results
DO $$
DECLARE
    validation_results RECORD;
BEGIN
    RAISE NOTICE '========================================';
    RAISE NOTICE 'JSON STRUCTURE OPTIMIZATION COMPLETE';
    RAISE NOTICE '========================================';
    
    FOR validation_results IN 
        SELECT * FROM validate_json_transformation()
    LOOP
        RAISE NOTICE 'Table: % | Total: % | Transformed: % | Status: %', 
            validation_results.table_name,
            validation_results.total_records,
            validation_results.transformed_records,
            validation_results.validation_status;
    END LOOP;
    
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Backup tables created:';
    RAISE NOTICE '- backup_questions_structure';
    RAISE NOTICE '- backup_responses_structure'; 
    RAISE NOTICE '- backup_current_questions_structure';
    RAISE NOTICE '========================================';
END;
$$;

-- Clean up temporary functions (keep backup and validation functions)
DROP FUNCTION IF EXISTS backup_questions_structure();
DROP FUNCTION IF EXISTS backup_responses_structure();
DROP FUNCTION IF EXISTS backup_current_questions_structure();

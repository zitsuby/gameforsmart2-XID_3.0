-- Rollback: Restore original JSON structure
-- Created: 2024-12-19
-- Purpose: Rollback optimized JSON structures back to original format

-- ========================================
-- STEP 1: Create reverse transformation functions
-- ========================================

-- Function to transform questions from new back to old structure
CREATE OR REPLACE FUNCTION transform_questions_to_old_structure(new_questions JSONB)
RETURNS JSONB
LANGUAGE plpgsql AS $$
DECLARE
    old_questions JSONB := '[]'::jsonb;
    question_item JSONB;
    old_question JSONB;
    answer_item JSONB;
    old_answers JSONB;
    correct_answer_id TEXT;
    i INTEGER;
    j INTEGER;
BEGIN
    -- Process each question
    FOR i IN 0..(jsonb_array_length(new_questions) - 1) LOOP
        question_item := new_questions->i;
        old_answers := '[]'::jsonb;
        correct_answer_id := question_item->>'correct';
        
        -- Process answers
        IF question_item->'answers' IS NOT NULL THEN
            FOR j IN 0..(jsonb_array_length(question_item->'answers') - 1) LOOP
                answer_item := (question_item->'answers')->j;
                
                -- Create old answer structure
                old_answers := old_answers || jsonb_build_object(
                    'id', gen_random_uuid(),  -- Generate new UUID for answer
                    'answer_text', answer_item->>'answer',
                    'image_url', answer_item->>'image',
                    'is_correct', (answer_item->>'id') = correct_answer_id,
                    'color', CASE (answer_item->>'id')::integer
                        WHEN 0 THEN '#e74c3c'
                        WHEN 1 THEN '#3498db' 
                        WHEN 2 THEN '#2ecc71'
                        WHEN 3 THEN '#f1c40f'
                        ELSE '#9b59b6'
                    END,
                    'order_index', (answer_item->>'id')::integer
                );
            END LOOP;
        END IF;
        
        -- Create old question structure
        old_question := jsonb_build_object(
            'id', question_item->>'id',
            'question_text', question_item->>'question',
            'question_type', COALESCE(question_item->>'type', 'multiple_choice'),
            'image_url', question_item->>'image',
            'points', COALESCE((question_item->>'points')::integer, 10),
            'answers', old_answers,
            'time_limit', 20,  -- Default time limit
            'explanation', null,
            'order_index', i,
            'created_at', NOW()
        );
        
        old_questions := old_questions || old_question;
    END LOOP;
    
    RETURN old_questions;
END;
$$;

-- Function to transform responses from new back to old structure
CREATE OR REPLACE FUNCTION transform_responses_to_old_structure(new_responses JSONB)
RETURNS JSONB
LANGUAGE plpgsql AS $$
DECLARE
    old_responses JSONB := '[]'::jsonb;
    response_item JSONB;
    old_response JSONB;
    i INTEGER;
    started_time TIMESTAMP;
    ended_time TIMESTAMP;
    response_time INTEGER;
BEGIN
    -- Process each response
    FOR i IN 0..(jsonb_array_length(new_responses) - 1) LOOP
        response_item := new_responses->i;
        
        -- Parse timestamps
        started_time := (response_item->>'started')::timestamp;
        ended_time := (response_item->>'ended')::timestamp;
        
        -- Calculate response time in milliseconds
        response_time := EXTRACT(EPOCH FROM (ended_time - started_time)) * 1000;
        
        -- Create old response structure
        old_response := jsonb_build_object(
            'id', response_item->>'id',
            'session_id', response_item->>'session_id',
            'question_id', response_item->>'question_id',
            'participant_id', response_item->>'participant_id',
            'answer_id', response_item->>'answer_id',
            'started_at', response_item->>'started',
            'ended_at', response_item->>'ended',
            'response_time', response_time,
            'cumulative_time', COALESCE((response_item->>'cumulative_time')::integer, 0)
        );
        
        old_responses := old_responses || old_response;
    END LOOP;
    
    RETURN old_responses;
END;
$$;

-- ========================================
-- STEP 2: Validation functions
-- ========================================

CREATE OR REPLACE FUNCTION validate_rollback_data()
RETURNS TABLE(
    backup_table TEXT,
    backup_count INTEGER,
    current_count INTEGER,
    can_rollback BOOLEAN
) 
LANGUAGE plpgsql AS $$
BEGIN
    -- Check questions backup
    RETURN QUERY
    SELECT 
        'backup_questions_structure'::TEXT,
        (SELECT COUNT(*)::INTEGER FROM backup_questions_structure),
        (SELECT COUNT(*)::INTEGER FROM quizzes WHERE questions IS NOT NULL),
        (SELECT COUNT(*) FROM backup_questions_structure) > 0;
    
    -- Check responses backup
    RETURN QUERY
    SELECT 
        'backup_responses_structure'::TEXT,
        (SELECT COUNT(*)::INTEGER FROM backup_responses_structure),
        (SELECT COUNT(*)::INTEGER FROM game_sessions WHERE responses IS NOT NULL),
        (SELECT COUNT(*) FROM backup_responses_structure) > 0;
    
    -- Check current_questions backup
    RETURN QUERY
    SELECT 
        'backup_current_questions_structure'::TEXT,
        (SELECT COUNT(*)::INTEGER FROM backup_current_questions_structure),
        (SELECT COUNT(*)::INTEGER FROM game_sessions WHERE current_questions IS NOT NULL),
        (SELECT COUNT(*) FROM backup_current_questions_structure) > 0;
END;
$$;

-- ========================================
-- STEP 3: Check if rollback is possible
-- ========================================

DO $$
DECLARE
    validation_record RECORD;
    can_proceed BOOLEAN := true;
BEGIN
    RAISE NOTICE '========================================';
    RAISE NOTICE 'CHECKING ROLLBACK PREREQUISITES';
    RAISE NOTICE '========================================';
    
    FOR validation_record IN 
        SELECT * FROM validate_rollback_data()
    LOOP
        RAISE NOTICE 'Backup: % | Records: % | Current: % | Can Rollback: %', 
            validation_record.backup_table,
            validation_record.backup_count,
            validation_record.current_count,
            validation_record.can_rollback;
        
        IF NOT validation_record.can_rollback THEN
            can_proceed := false;
        END IF;
    END LOOP;
    
    IF NOT can_proceed THEN
        RAISE EXCEPTION 'Cannot proceed with rollback: Missing backup data. Please run migration 90 first.';
    END IF;
    
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Prerequisites met. Proceeding with rollback...';
    RAISE NOTICE '========================================';
END;
$$;

-- ========================================
-- STEP 4: Restore original data structure
-- ========================================

-- Restore questions in quizzes table
UPDATE quizzes 
SET questions = backup_questions_structure.old_questions
FROM backup_questions_structure
WHERE quizzes.id = backup_questions_structure.quiz_id;

-- Restore responses in game_sessions table
UPDATE game_sessions 
SET responses = backup_responses_structure.old_responses
FROM backup_responses_structure
WHERE game_sessions.id = backup_responses_structure.session_id;

-- Restore current_questions in game_sessions table
UPDATE game_sessions 
SET current_questions = backup_current_questions_structure.old_current_questions
FROM backup_current_questions_structure
WHERE game_sessions.id = backup_current_questions_structure.session_id;

-- ========================================
-- STEP 5: Restore original helper functions
-- ========================================

-- Restore original select_questions_for_session function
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
    -- Get all questions from the quiz (original structure)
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

-- Restore original shuffle_questions_for_player function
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

-- Restore original shuffle_answers_for_player function  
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
        
        -- Shuffle answers for this question (original structure)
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
        )
        SELECT jsonb_agg(answer ORDER BY random_seed) INTO shuffled_answers
        FROM seeded_random;
        
        -- Update question with shuffled answers
        question_item := jsonb_set(question_item, '{answers}', shuffled_answers);
        result_questions := result_questions || question_item;
    END LOOP;
    
    RETURN result_questions;
END;
$$;

-- ========================================
-- STEP 6: Validate rollback completion
-- ========================================

CREATE OR REPLACE FUNCTION validate_rollback_completion()
RETURNS TABLE(
    table_name TEXT,
    total_records INTEGER,
    restored_records INTEGER,
    rollback_status TEXT
) 
LANGUAGE plpgsql AS $$
BEGIN
    -- Validate quizzes rollback
    RETURN QUERY
    SELECT 
        'quizzes'::TEXT,
        (SELECT COUNT(*)::INTEGER FROM quizzes WHERE questions IS NOT NULL),
        (SELECT COUNT(*)::INTEGER FROM quizzes WHERE questions IS NOT NULL AND questions->0->>'question_text' IS NOT NULL),
        CASE 
            WHEN (SELECT COUNT(*) FROM quizzes WHERE questions IS NOT NULL) = 
                 (SELECT COUNT(*) FROM quizzes WHERE questions IS NOT NULL AND questions->0->>'question_text' IS NOT NULL)
            THEN 'SUCCESS' 
            ELSE 'PARTIAL' 
        END::TEXT;
    
    -- Validate game_sessions responses rollback
    RETURN QUERY
    SELECT 
        'game_sessions.responses'::TEXT,
        (SELECT COUNT(*)::INTEGER FROM game_sessions WHERE responses IS NOT NULL AND jsonb_array_length(responses) > 0),
        (SELECT COUNT(*)::INTEGER FROM game_sessions WHERE responses IS NOT NULL AND responses->0->>'started_at' IS NOT NULL),
        CASE 
            WHEN (SELECT COUNT(*) FROM game_sessions WHERE responses IS NOT NULL AND jsonb_array_length(responses) > 0) = 
                 (SELECT COUNT(*) FROM game_sessions WHERE responses IS NOT NULL AND responses->0->>'started_at' IS NOT NULL)
            THEN 'SUCCESS' 
            ELSE 'PARTIAL' 
        END::TEXT;
    
    -- Validate game_sessions current_questions rollback
    RETURN QUERY
    SELECT 
        'game_sessions.current_questions'::TEXT,
        (SELECT COUNT(*)::INTEGER FROM game_sessions WHERE current_questions IS NOT NULL AND jsonb_array_length(current_questions) > 0),
        (SELECT COUNT(*)::INTEGER FROM game_sessions WHERE current_questions IS NOT NULL AND current_questions->0->>'question_text' IS NOT NULL),
        CASE 
            WHEN (SELECT COUNT(*) FROM game_sessions WHERE current_questions IS NOT NULL AND jsonb_array_length(current_questions) > 0) = 
                 (SELECT COUNT(*) FROM game_sessions WHERE current_questions IS NOT NULL AND current_questions->0->>'question_text' IS NOT NULL)
            THEN 'SUCCESS' 
            ELSE 'PARTIAL' 
        END::TEXT;
END;
$$;

-- ========================================
-- STEP 7: Log rollback results
-- ========================================

DO $$
DECLARE
    validation_results RECORD;
BEGIN
    RAISE NOTICE '========================================';
    RAISE NOTICE 'JSON STRUCTURE ROLLBACK COMPLETE';
    RAISE NOTICE '========================================';
    
    FOR validation_results IN 
        SELECT * FROM validate_rollback_completion()
    LOOP
        RAISE NOTICE 'Table: % | Total: % | Restored: % | Status: %', 
            validation_results.table_name,
            validation_results.total_records,
            validation_results.restored_records,
            validation_results.rollback_status;
    END LOOP;
    
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Original structure has been restored.';
    RAISE NOTICE 'Backup tables remain for reference.';
    RAISE NOTICE '========================================';
END;
$$;

-- ========================================
-- STEP 8: Cleanup (Optional)
-- ========================================

-- Uncomment the lines below to remove backup tables after successful rollback
-- WARNING: This will permanently delete the backup data

/*
-- Clean up backup tables
DROP TABLE IF EXISTS backup_questions_structure;
DROP TABLE IF EXISTS backup_responses_structure;
DROP TABLE IF EXISTS backup_current_questions_structure;

-- Clean up transformation functions
DROP FUNCTION IF EXISTS transform_questions_to_new_structure(JSONB);
DROP FUNCTION IF EXISTS transform_responses_to_new_structure(JSONB);
DROP FUNCTION IF EXISTS transform_questions_to_old_structure(JSONB);
DROP FUNCTION IF EXISTS transform_responses_to_old_structure(JSONB);
DROP FUNCTION IF EXISTS validate_json_transformation();
DROP FUNCTION IF EXISTS validate_rollback_data();
DROP FUNCTION IF EXISTS validate_rollback_completion();

RAISE NOTICE 'Cleanup completed. All backup data and functions removed.';
*/

RAISE NOTICE 'Rollback completed successfully. Backup tables preserved for safety.';

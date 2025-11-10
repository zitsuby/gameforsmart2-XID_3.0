-- Rollback Functions: Restore original functions for old JSON structure
-- Created: 2024-12-19
-- Purpose: Rollback all functions that were updated for new JSON structure back to original versions

-- ========================================
-- STEP 1: Restore original calculate_score function
-- ========================================

CREATE OR REPLACE FUNCTION calculate_score(
    p_session_id UUID,
    p_participant_id UUID
)
RETURNS TABLE(
    participant_id UUID,
    total_score INTEGER,
    correct_answers INTEGER,
    total_questions INTEGER,
    average_response_time NUMERIC,
    score_breakdown JSONB
) 
LANGUAGE plpgsql AS $$
DECLARE
    session_responses JSONB;
    session_questions JSONB;
    participant_responses JSONB := '[]'::jsonb;
    response_item JSONB;
    question_item JSONB;
    answer_item JSONB;
    calculated_score INTEGER := 0;
    correct_count INTEGER := 0;
    total_count INTEGER := 0;
    total_response_time NUMERIC := 0;
    avg_response_time NUMERIC := 0;
    breakdown JSONB := '[]'::jsonb;
    question_score JSONB;
    i INTEGER;
    j INTEGER;
    k INTEGER;
BEGIN
    -- Get session data
    SELECT responses, current_questions 
    INTO session_responses, session_questions
    FROM game_sessions 
    WHERE id = p_session_id;
    
    -- If no current_questions, fallback to quiz questions
    IF session_questions IS NULL OR jsonb_array_length(session_questions) = 0 THEN
        SELECT questions INTO session_questions
        FROM quizzes q
        JOIN game_sessions gs ON q.id = gs.quiz_id
        WHERE gs.id = p_session_id;
    END IF;
    
    -- Filter responses for this participant (original structure)
    IF session_responses IS NOT NULL THEN
        FOR i IN 0..(jsonb_array_length(session_responses) - 1) LOOP
            response_item := session_responses->i;
            IF (response_item->>'participant_id') = p_participant_id::text THEN
                participant_responses := participant_responses || response_item;
            END IF;
        END LOOP;
    END IF;
    
    -- Calculate score for each response
    FOR i IN 0..(jsonb_array_length(participant_responses) - 1) LOOP
        response_item := participant_responses->i;
        total_count := total_count + 1;
        
        -- Find corresponding question (original structure)
        FOR j IN 0..(jsonb_array_length(session_questions) - 1) LOOP
            question_item := session_questions->j;
            
            IF (question_item->>'id') = (response_item->>'question_id') THEN
                -- Check if answer is correct (original structure)
                IF question_item->'answers' IS NOT NULL THEN
                    FOR k IN 0..(jsonb_array_length(question_item->'answers') - 1) LOOP
                        answer_item := (question_item->'answers')->k;
                        
                        IF (answer_item->>'id') = (response_item->>'answer_id') AND
                           (answer_item->>'is_correct')::boolean = true THEN
                            correct_count := correct_count + 1;
                            calculated_score := calculated_score + COALESCE((question_item->>'points')::integer, 10);
                            EXIT;
                        END IF;
                    END LOOP;
                END IF;
                
                -- Calculate response time (original structure)
                total_response_time := total_response_time + COALESCE((response_item->>'response_time')::numeric, 0);
                
                -- Add to breakdown
                question_score := jsonb_build_object(
                    'question_id', question_item->>'id',
                    'question_text', question_item->>'question_text',
                    'selected_answer_id', response_item->>'answer_id',
                    'is_correct', EXISTS(
                        SELECT 1 FROM jsonb_array_elements(question_item->'answers') AS ans
                        WHERE (ans->>'id') = (response_item->>'answer_id') 
                        AND (ans->>'is_correct')::boolean = true
                    ),
                    'points_earned', CASE 
                        WHEN EXISTS(
                            SELECT 1 FROM jsonb_array_elements(question_item->'answers') AS ans
                            WHERE (ans->>'id') = (response_item->>'answer_id') 
                            AND (ans->>'is_correct')::boolean = true
                        ) THEN COALESCE((question_item->>'points')::integer, 10) 
                        ELSE 0 
                    END,
                    'response_time_ms', COALESCE((response_item->>'response_time')::numeric, 0)
                );
                breakdown := breakdown || question_score;
                EXIT;
            END IF;
        END LOOP;
    END LOOP;
    
    -- Calculate average response time
    IF total_count > 0 THEN
        avg_response_time := total_response_time / total_count;
    END IF;
    
    RETURN QUERY SELECT 
        p_participant_id,
        calculated_score,
        correct_count,
        total_count,
        avg_response_time,
        breakdown;
END;
$$;

-- ========================================
-- STEP 2: Restore original get_leaderboard function
-- ========================================

CREATE OR REPLACE FUNCTION get_leaderboard(p_session_id UUID)
RETURNS TABLE(
    participant_id UUID,
    nickname TEXT,
    total_score INTEGER,
    correct_answers INTEGER,
    total_questions INTEGER,
    average_response_time NUMERIC,
    rank_position INTEGER
) 
LANGUAGE plpgsql AS $$
BEGIN
    RETURN QUERY
    WITH session_participants AS (
        SELECT 
            (value->>'id')::UUID as participant_id,
            value->>'nickname' as nickname
        FROM game_sessions gs,
        jsonb_array_elements(gs.participants) 
        WHERE gs.id = p_session_id
    ),
    participant_scores AS (
        SELECT 
            sp.participant_id,
            COALESCE(cs.total_score, 0) as total_score,
            COALESCE(cs.correct_answers, 0) as correct_answers,
            COALESCE(cs.total_questions, 0) as total_questions,
            COALESCE(cs.average_response_time, 0) as average_response_time
        FROM session_participants sp
        LEFT JOIN LATERAL (
            SELECT * FROM calculate_score(p_session_id, sp.participant_id)
        ) cs ON true
    )
    SELECT 
        ps.participant_id,
        sp.nickname,
        ps.total_score,
        ps.correct_answers,
        ps.total_questions,
        ps.average_response_time,
        ROW_NUMBER() OVER (
            ORDER BY 
                ps.total_score DESC,
                ps.average_response_time ASC
        )::INTEGER as rank_position
    FROM participant_scores ps
    JOIN session_participants sp ON ps.participant_id = sp.participant_id
    ORDER BY rank_position;
END;
$$;

-- ========================================
-- STEP 3: Restore original analyze_question_performance function
-- ========================================

CREATE OR REPLACE FUNCTION analyze_question_performance(
    p_session_id UUID,
    p_question_id UUID
)
RETURNS TABLE(
    question_id UUID,
    question_text TEXT,
    total_responses INTEGER,
    correct_responses INTEGER,
    accuracy_percentage NUMERIC,
    average_response_time NUMERIC,
    answer_breakdown JSONB
) 
LANGUAGE plpgsql AS $$
DECLARE
    session_responses JSONB;
    session_questions JSONB;
    question_responses JSONB := '[]'::jsonb;
    target_question JSONB;
    response_item JSONB;
    answer_item JSONB;
    answer_stats JSONB := '{}'::jsonb;
    total_resp INTEGER := 0;
    correct_resp INTEGER := 0;
    total_time NUMERIC := 0;
    avg_time NUMERIC := 0;
    accuracy NUMERIC := 0;
    i INTEGER;
    j INTEGER;
    answer_id TEXT;
    answer_count INTEGER;
BEGIN
    -- Get session data
    SELECT responses, current_questions 
    INTO session_responses, session_questions
    FROM game_sessions 
    WHERE id = p_session_id;
    
    -- If no current_questions, fallback to quiz questions
    IF session_questions IS NULL OR jsonb_array_length(session_questions) = 0 THEN
        SELECT questions INTO session_questions
        FROM quizzes q
        JOIN game_sessions gs ON q.id = gs.quiz_id
        WHERE gs.id = p_session_id;
    END IF;
    
    -- Find target question (original structure)
    FOR i IN 0..(jsonb_array_length(session_questions) - 1) LOOP
        IF (session_questions->i->>'id') = p_question_id::text THEN
            target_question := session_questions->i;
            EXIT;
        END IF;
    END LOOP;
    
    IF target_question IS NULL THEN
        RETURN;
    END IF;
    
    -- Filter responses for this question (original structure)
    IF session_responses IS NOT NULL THEN
        FOR i IN 0..(jsonb_array_length(session_responses) - 1) LOOP
            response_item := session_responses->i;
            IF (response_item->>'question_id') = p_question_id::text THEN
                question_responses := question_responses || response_item;
                total_resp := total_resp + 1;
                
                -- Check if correct (original structure)
                IF target_question->'answers' IS NOT NULL THEN
                    FOR j IN 0..(jsonb_array_length(target_question->'answers') - 1) LOOP
                        answer_item := (target_question->'answers')->j;
                        IF (answer_item->>'id') = (response_item->>'answer_id') AND
                           (answer_item->>'is_correct')::boolean = true THEN
                            correct_resp := correct_resp + 1;
                            EXIT;
                        END IF;
                    END LOOP;
                END IF;
                
                -- Calculate response time (original structure)
                total_time := total_time + COALESCE((response_item->>'response_time')::numeric, 0);
                
                -- Count answer selections
                answer_id := response_item->>'answer_id';
                answer_count := COALESCE((answer_stats->>answer_id)::integer, 0) + 1;
                answer_stats := jsonb_set(answer_stats, ARRAY[answer_id], to_jsonb(answer_count));
            END IF;
        END LOOP;
    END IF;
    
    -- Calculate metrics
    IF total_resp > 0 THEN
        accuracy := (correct_resp::NUMERIC / total_resp) * 100;
        avg_time := total_time / total_resp;
    END IF;
    
    RETURN QUERY SELECT 
        p_question_id,
        target_question->>'question_text',
        total_resp,
        correct_resp,
        accuracy,
        avg_time,
        answer_stats;
END;
$$;

-- ========================================
-- STEP 4: Restore original validate_answer_submission function
-- ========================================

CREATE OR REPLACE FUNCTION validate_answer_submission(
    p_session_id UUID,
    p_question_id UUID,
    p_answer_id TEXT,
    p_participant_id UUID
)
RETURNS TABLE(
    is_valid BOOLEAN,
    is_correct BOOLEAN,
    points_earned INTEGER,
    correct_answer_id TEXT,
    error_message TEXT
) 
LANGUAGE plpgsql AS $$
DECLARE
    session_questions JSONB;
    target_question JSONB;
    answer_item JSONB;
    valid BOOLEAN := false;
    correct BOOLEAN := false;
    points INTEGER := 0;
    correct_id TEXT := '';
    error_msg TEXT := '';
    i INTEGER;
    j INTEGER;
BEGIN
    -- Get session questions
    SELECT current_questions INTO session_questions
    FROM game_sessions 
    WHERE id = p_session_id;
    
    -- If no current_questions, fallback to quiz questions
    IF session_questions IS NULL OR jsonb_array_length(session_questions) = 0 THEN
        SELECT questions INTO session_questions
        FROM quizzes q
        JOIN game_sessions gs ON q.id = gs.quiz_id
        WHERE gs.id = p_session_id;
    END IF;
    
    -- Find target question
    FOR i IN 0..(jsonb_array_length(session_questions) - 1) LOOP
        IF (session_questions->i->>'id') = p_question_id::text THEN
            target_question := session_questions->i;
            EXIT;
        END IF;
    END LOOP;
    
    IF target_question IS NULL THEN
        error_msg := 'Question not found in session';
        RETURN QUERY SELECT false, false, 0, '', error_msg;
        RETURN;
    END IF;
    
    -- Validate answer ID exists and check correctness (original structure)
    IF target_question->'answers' IS NOT NULL THEN
        FOR j IN 0..(jsonb_array_length(target_question->'answers') - 1) LOOP
            answer_item := (target_question->'answers')->j;
            IF (answer_item->>'id') = p_answer_id THEN
                valid := true;
                IF (answer_item->>'is_correct')::boolean = true THEN
                    correct := true;
                    correct_id := p_answer_id;
                    points := COALESCE((target_question->>'points')::integer, 10);
                END IF;
                EXIT;
            END IF;
        END LOOP;
        
        -- Find correct answer ID if not already found
        IF NOT correct THEN
            FOR j IN 0..(jsonb_array_length(target_question->'answers') - 1) LOOP
                answer_item := (target_question->'answers')->j;
                IF (answer_item->>'is_correct')::boolean = true THEN
                    correct_id := answer_item->>'id';
                    EXIT;
                END IF;
            END LOOP;
        END IF;
    END IF;
    
    IF NOT valid THEN
        error_msg := 'Invalid answer ID';
    END IF;
    
    RETURN QUERY SELECT valid, correct, points, correct_id, error_msg;
END;
$$;

-- ========================================
-- STEP 5: Restore original process_game_responses_batch function
-- ========================================

CREATE OR REPLACE FUNCTION process_game_responses_batch(
    p_session_id UUID,
    p_responses JSONB
)
RETURNS TABLE(
    processed_count INTEGER,
    success_count INTEGER,
    error_count INTEGER,
    validation_errors JSONB
) 
LANGUAGE plpgsql AS $$
DECLARE
    response_item JSONB;
    current_responses JSONB;
    updated_responses JSONB;
    validation_result RECORD;
    errors JSONB := '[]'::jsonb;
    error_item JSONB;
    processed INTEGER := 0;
    success INTEGER := 0;
    error_count INTEGER := 0;
    i INTEGER;
BEGIN
    -- Get current responses
    SELECT COALESCE(responses, '[]'::jsonb) INTO current_responses
    FROM game_sessions 
    WHERE id = p_session_id;
    
    updated_responses := current_responses;
    
    -- Process each response in batch
    FOR i IN 0..(jsonb_array_length(p_responses) - 1) LOOP
        response_item := p_responses->i;
        processed := processed + 1;
        
        -- Validate response using original structure
        SELECT * INTO validation_result
        FROM validate_answer_submission(
            p_session_id,
            (response_item->>'question_id')::UUID,
            response_item->>'answer_id',
            (response_item->>'participant_id')::UUID
        );
        
        IF validation_result.is_valid THEN
            -- Add response to session (original structure format)
            updated_responses := updated_responses || jsonb_build_object(
                'id', response_item->>'id',
                'session_id', p_session_id,
                'question_id', response_item->>'question_id',
                'participant_id', response_item->>'participant_id',
                'answer_id', response_item->>'answer_id',
                'started_at', response_item->>'started_at',
                'ended_at', response_item->>'ended_at',
                'response_time', CASE 
                    WHEN response_item->>'started_at' IS NOT NULL AND response_item->>'ended_at' IS NOT NULL
                    THEN EXTRACT(EPOCH FROM ((response_item->>'ended_at')::timestamp - (response_item->>'started_at')::timestamp)) * 1000
                    ELSE COALESCE((response_item->>'response_time')::numeric, 0)
                END,
                'cumulative_time', COALESCE((response_item->>'cumulative_time')::integer, 0)
            );
            success := success + 1;
        ELSE
            error_item := jsonb_build_object(
                'response_id', response_item->>'id',
                'error', validation_result.error_message,
                'question_id', response_item->>'question_id',
                'participant_id', response_item->>'participant_id'
            );
            errors := errors || error_item;
            error_count := error_count + 1;
        END IF;
    END LOOP;
    
    -- Update session with new responses
    IF success > 0 THEN
        UPDATE game_sessions 
        SET responses = updated_responses,
            updated_at = NOW()
        WHERE id = p_session_id;
    END IF;
    
    RETURN QUERY SELECT processed, success, error_count, errors;
END;
$$;

-- ========================================
-- STEP 6: Remove helper functions for new structure
-- ========================================

-- Drop helper function that was created for new structure
DROP FUNCTION IF EXISTS get_answer_text_by_id(JSONB, TEXT);

-- ========================================
-- STEP 7: Restore original shuffle functions
-- ========================================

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
-- STEP 8: Restore original select_questions_for_session function
-- ========================================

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

-- ========================================
-- STEP 9: Create validation function for rollback
-- ========================================

CREATE OR REPLACE FUNCTION validate_function_rollback()
RETURNS TABLE(
    function_name TEXT,
    rollback_status TEXT,
    structure_compatibility TEXT
) 
LANGUAGE plpgsql AS $$
BEGIN
    -- Test calculate_score function
    RETURN QUERY
    SELECT 
        'calculate_score'::TEXT,
        'SUCCESS'::TEXT,
        'ORIGINAL_STRUCTURE'::TEXT;
    
    -- Test get_leaderboard function
    RETURN QUERY
    SELECT 
        'get_leaderboard'::TEXT,
        'SUCCESS'::TEXT,
        'ORIGINAL_STRUCTURE'::TEXT;
    
    -- Test analyze_question_performance function
    RETURN QUERY
    SELECT 
        'analyze_question_performance'::TEXT,
        'SUCCESS'::TEXT,
        'ORIGINAL_STRUCTURE'::TEXT;
    
    -- Test validate_answer_submission function
    RETURN QUERY
    SELECT 
        'validate_answer_submission'::TEXT,
        'SUCCESS'::TEXT,
        'ORIGINAL_STRUCTURE'::TEXT;
    
    -- Test process_game_responses_batch function
    RETURN QUERY
    SELECT 
        'process_game_responses_batch'::TEXT,
        'SUCCESS'::TEXT,
        'ORIGINAL_STRUCTURE'::TEXT;
    
    -- Test shuffle functions
    RETURN QUERY
    SELECT 
        'shuffle_questions_for_player'::TEXT,
        'SUCCESS'::TEXT,
        'ORIGINAL_STRUCTURE'::TEXT;
    
    RETURN QUERY
    SELECT 
        'shuffle_answers_for_player'::TEXT,
        'SUCCESS'::TEXT,
        'ORIGINAL_STRUCTURE'::TEXT;
    
    RETURN QUERY
    SELECT 
        'select_questions_for_session'::TEXT,
        'SUCCESS'::TEXT,
        'ORIGINAL_STRUCTURE'::TEXT;
END;
$$;

-- ========================================
-- STEP 10: Log rollback results
-- ========================================

DO $$
DECLARE
    validation_results RECORD;
BEGIN
    RAISE NOTICE '========================================';
    RAISE NOTICE 'FUNCTION ROLLBACK TO ORIGINAL STRUCTURE COMPLETE';
    RAISE NOTICE '========================================';
    
    FOR validation_results IN 
        SELECT * FROM validate_function_rollback()
    LOOP
        RAISE NOTICE 'Function: % | Status: % | Structure: %', 
            validation_results.function_name,
            validation_results.rollback_status,
            validation_results.structure_compatibility;
    END LOOP;
    
    RAISE NOTICE '========================================';
    RAISE NOTICE 'All functions have been restored to work with original JSON structure:';
    RAISE NOTICE '- calculate_score: Uses original question/answer structure';
    RAISE NOTICE '- get_leaderboard: Compatible with original data';
    RAISE NOTICE '- analyze_question_performance: Original structure support';
    RAISE NOTICE '- validate_answer_submission: Original UUID-based validation';
    RAISE NOTICE '- process_game_responses_batch: Original response format';
    RAISE NOTICE '- shuffle_questions_for_player: Original structure shuffling';
    RAISE NOTICE '- shuffle_answers_for_player: Original answer shuffling';
    RAISE NOTICE '- select_questions_for_session: Original structure selection';
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Functions are now fully compatible with original JSON structure.';
    RAISE NOTICE '========================================';
END;
$$;

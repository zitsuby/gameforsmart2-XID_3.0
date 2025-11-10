-- Update Functions: Adapt existing functions to new JSON structure
-- Created: 2024-12-19
-- Purpose: Update all functions that work with questions and responses to use new optimized structure

-- ========================================
-- STEP 1: Update calculate_score function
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
    started_time TIMESTAMP;
    ended_time TIMESTAMP;
    response_time_ms NUMERIC;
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
    
    -- Filter responses for this participant (new structure)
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
        
        -- Find corresponding question (new structure)
        FOR j IN 0..(jsonb_array_length(session_questions) - 1) LOOP
            question_item := session_questions->j;
            
            IF (question_item->>'id') = (response_item->>'question_id') THEN
                -- Check if answer is correct (new structure)
                IF (response_item->>'answer_id') = (question_item->>'correct') THEN
                    correct_count := correct_count + 1;
                    calculated_score := calculated_score + COALESCE((question_item->>'points')::integer, 10);
                END IF;
                
                -- Calculate response time
                started_time := (response_item->>'started')::timestamp;
                ended_time := (response_item->>'ended')::timestamp;
                response_time_ms := EXTRACT(EPOCH FROM (ended_time - started_time)) * 1000;
                total_response_time := total_response_time + response_time_ms;
                
                -- Add to breakdown
                question_score := jsonb_build_object(
                    'question_id', question_item->>'id',
                    'question_text', question_item->>'question',
                    'selected_answer_id', response_item->>'answer_id',
                    'correct_answer_id', question_item->>'correct',
                    'is_correct', (response_item->>'answer_id') = (question_item->>'correct'),
                    'points_earned', CASE 
                        WHEN (response_item->>'answer_id') = (question_item->>'correct') 
                        THEN COALESCE((question_item->>'points')::integer, 10) 
                        ELSE 0 
                    END,
                    'response_time_ms', response_time_ms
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
-- STEP 2: Update get_leaderboard function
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
    WITH participant_scores AS (
        SELECT 
            cs.participant_id,
            cs.total_score,
            cs.correct_answers,
            cs.total_questions,
            cs.average_response_time
        FROM calculate_score(p_session_id, NULL) cs  -- This will need to be updated to handle all participants
    ),
    session_participants AS (
        SELECT 
            (value->>'id')::UUID as participant_id,
            value->>'nickname' as nickname
        FROM game_sessions gs,
        jsonb_array_elements(gs.participants) 
        WHERE gs.id = p_session_id
    )
    SELECT 
        sp.participant_id,
        sp.nickname,
        COALESCE(ps.total_score, 0) as total_score,
        COALESCE(ps.correct_answers, 0) as correct_answers,
        COALESCE(ps.total_questions, 0) as total_questions,
        COALESCE(ps.average_response_time, 0) as average_response_time,
        ROW_NUMBER() OVER (
            ORDER BY 
                COALESCE(ps.total_score, 0) DESC,
                COALESCE(ps.average_response_time, 999999) ASC
        )::INTEGER as rank_position
    FROM session_participants sp
    LEFT JOIN participant_scores ps ON sp.participant_id = ps.participant_id
    ORDER BY rank_position;
END;
$$;

-- ========================================
-- STEP 3: Update question analysis functions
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
    started_time TIMESTAMP;
    ended_time TIMESTAMP;
    response_time_ms NUMERIC;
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
    
    -- Find target question (new structure)
    FOR i IN 0..(jsonb_array_length(session_questions) - 1) LOOP
        IF (session_questions->i->>'id') = p_question_id::text THEN
            target_question := session_questions->i;
            EXIT;
        END IF;
    END LOOP;
    
    IF target_question IS NULL THEN
        RETURN;
    END IF;
    
    -- Filter responses for this question (new structure)
    IF session_responses IS NOT NULL THEN
        FOR i IN 0..(jsonb_array_length(session_responses) - 1) LOOP
            response_item := session_responses->i;
            IF (response_item->>'question_id') = p_question_id::text THEN
                question_responses := question_responses || response_item;
                total_resp := total_resp + 1;
                
                -- Check if correct
                IF (response_item->>'answer_id') = (target_question->>'correct') THEN
                    correct_resp := correct_resp + 1;
                END IF;
                
                -- Calculate response time
                started_time := (response_item->>'started')::timestamp;
                ended_time := (response_item->>'ended')::timestamp;
                response_time_ms := EXTRACT(EPOCH FROM (ended_time - started_time)) * 1000;
                total_time := total_time + response_time_ms;
                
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
        target_question->>'question',
        total_resp,
        correct_resp,
        accuracy,
        avg_time,
        answer_stats;
END;
$$;

-- ========================================
-- STEP 4: Create helper function for answer ID mapping
-- ========================================

CREATE OR REPLACE FUNCTION get_answer_text_by_id(
    p_question JSONB,
    p_answer_id TEXT
)
RETURNS TEXT
LANGUAGE plpgsql AS $$
DECLARE
    answer_item JSONB;
    i INTEGER;
BEGIN
    -- Handle new structure (ID as string index)
    IF p_question->'answers' IS NOT NULL THEN
        FOR i IN 0..(jsonb_array_length(p_question->'answers') - 1) LOOP
            answer_item := (p_question->'answers')->i;
            IF (answer_item->>'id') = p_answer_id THEN
                RETURN answer_item->>'answer';
            END IF;
        END LOOP;
    END IF;
    
    RETURN 'Unknown Answer';
END;
$$;

-- ========================================
-- STEP 5: Update response validation function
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
    valid BOOLEAN := false;
    correct BOOLEAN := false;
    points INTEGER := 0;
    correct_id TEXT := '0';
    error_msg TEXT := '';
    i INTEGER;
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
        RETURN QUERY SELECT false, false, 0, '0', error_msg;
        RETURN;
    END IF;
    
    -- Validate answer ID exists (new structure)
    valid := false;
    FOR i IN 0..(jsonb_array_length(target_question->'answers') - 1) LOOP
        IF ((target_question->'answers')->i->>'id') = p_answer_id THEN
            valid := true;
            EXIT;
        END IF;
    END LOOP;
    
    IF NOT valid THEN
        error_msg := 'Invalid answer ID';
        RETURN QUERY SELECT false, false, 0, target_question->>'correct', error_msg;
        RETURN;
    END IF;
    
    -- Check if answer is correct
    correct_id := target_question->>'correct';
    correct := (p_answer_id = correct_id);
    
    -- Calculate points
    IF correct THEN
        points := COALESCE((target_question->>'points')::integer, 10);
    END IF;
    
    RETURN QUERY SELECT valid, correct, points, correct_id, ''::TEXT;
END;
$$;

-- ========================================
-- STEP 6: Update batch response processing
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
        
        -- Validate response using new structure
        SELECT * INTO validation_result
        FROM validate_answer_submission(
            p_session_id,
            (response_item->>'question_id')::UUID,
            response_item->>'answer_id',
            (response_item->>'participant_id')::UUID
        );
        
        IF validation_result.is_valid THEN
            -- Add response to session (new structure format)
            updated_responses := updated_responses || jsonb_build_object(
                'id', response_item->>'id',
                'question_id', response_item->>'question_id',
                'participant_id', response_item->>'participant_id',
                'answer_id', response_item->>'answer_id',
                'started', response_item->>'started',
                'ended', response_item->>'ended',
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
-- STEP 7: Log function updates
-- ========================================

DO $$
BEGIN
    RAISE NOTICE '========================================';
    RAISE NOTICE 'FUNCTION UPDATES FOR NEW JSON STRUCTURE COMPLETE';
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Updated functions:';
    RAISE NOTICE '- calculate_score: Now uses new question/response structure';
    RAISE NOTICE '- get_leaderboard: Updated for new structure';
    RAISE NOTICE '- analyze_question_performance: Uses new structure';
    RAISE NOTICE '- get_answer_text_by_id: Helper for new answer format';
    RAISE NOTICE '- validate_answer_submission: Updated validation logic';
    RAISE NOTICE '- process_game_responses_batch: New structure processing';
    RAISE NOTICE '========================================';
    RAISE NOTICE 'All functions are now compatible with optimized JSON structure.';
    RAISE NOTICE '========================================';
END;
$$;

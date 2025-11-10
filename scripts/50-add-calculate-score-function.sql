-- ===================================
-- ADD CALCULATE SCORE FUNCTION FOR OPTIMIZED SCHEMA
-- ===================================
-- File: 50-add-calculate-score-function.sql
-- Purpose: Add missing calculate_score function for JSONB optimized schema
-- Date: 2025-09-16

-- Function to calculate and update participant score in JSONB structure
CREATE OR REPLACE FUNCTION calculate_score(
    session_id_input UUID,
    participant_id_input UUID
)
RETURNS INTEGER AS $$
DECLARE
    session_record RECORD;
    quiz_questions JSONB;
    participant_score INTEGER := 0;
    response_record JSONB;
    question_record JSONB;
    answer_record JSONB;
    updated_participants JSONB;
    participant_index INTEGER := -1;
    current_index INTEGER := 0;
BEGIN
    -- Get session data with participants and responses
    SELECT participants, responses, quiz_id 
    INTO session_record 
    FROM game_sessions 
    WHERE id = session_id_input;
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Game session not found: %', session_id_input;
    END IF;
    
    -- Get quiz questions
    SELECT questions INTO quiz_questions FROM quizzes WHERE id = session_record.quiz_id;
    
    IF quiz_questions IS NULL THEN
        RAISE EXCEPTION 'Quiz questions not found for session: %', session_id_input;
    END IF;
    
    -- Find participant index in the participants array
    FOR response_record IN SELECT * FROM jsonb_array_elements(session_record.participants)
    LOOP
        IF (response_record->>'id')::UUID = participant_id_input THEN
            participant_index := current_index;
            EXIT;
        END IF;
        current_index := current_index + 1;
    END LOOP;
    
    IF participant_index = -1 THEN
        RAISE EXCEPTION 'Participant not found: %', participant_id_input;
    END IF;
    
    -- Calculate score for this participant
    FOR response_record IN SELECT * FROM jsonb_array_elements(session_record.responses)
    LOOP
        -- Check if this response belongs to current participant
        IF (response_record->>'participant_id')::UUID = participant_id_input THEN
            -- Find the corresponding question
            FOR question_record IN SELECT * FROM jsonb_array_elements(quiz_questions)
            LOOP
                IF (question_record->>'id')::UUID = (response_record->>'question_id')::UUID THEN
                    -- Check if the selected answer is correct
                    FOR answer_record IN SELECT * FROM jsonb_array_elements(question_record->'answers')
                    LOOP
                        IF (answer_record->>'id')::UUID = (response_record->>'answer_id')::UUID 
                           AND (answer_record->>'is_correct')::boolean = true THEN
                            -- Add points for correct answer
                            participant_score := participant_score + COALESCE((question_record->>'points')::integer, 10);
                            EXIT; -- Exit answer loop once found
                        END IF;
                    END LOOP;
                    EXIT; -- Exit question loop once found
                END IF;
            END LOOP;
        END IF;
    END LOOP;
    
    -- Update participant score in the participants JSONB array
    updated_participants := jsonb_set(
        session_record.participants,
        array[participant_index::text, 'score'],
        to_jsonb(participant_score)
    );
    
    -- Update the game session with new participant score
    UPDATE game_sessions 
    SET participants = updated_participants,
        updated_at = NOW()
    WHERE id = session_id_input;
    
    -- Log the score calculation
    RAISE NOTICE 'Score calculated for participant %: % points', participant_id_input, participant_score;
    
    RETURN participant_score;
END;
$$ LANGUAGE plpgsql;

-- ===================================
-- BULK CALCULATE SCORES FUNCTION
-- ===================================

-- Function to calculate scores for all participants in a session
CREATE OR REPLACE FUNCTION calculate_all_scores(session_id_input UUID)
RETURNS INTEGER AS $$
DECLARE
    session_record RECORD;
    quiz_questions JSONB;
    participant_record JSONB;
    response_record JSONB;
    question_record JSONB;
    answer_record JSONB;
    participant_score INTEGER;
    updated_participants JSONB := '[]'::jsonb;
    total_participants INTEGER := 0;
BEGIN
    -- Get session data
    SELECT participants, responses, quiz_id 
    INTO session_record 
    FROM game_sessions 
    WHERE id = session_id_input;
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Game session not found: %', session_id_input;
    END IF;
    
    -- Get quiz questions
    SELECT questions INTO quiz_questions FROM quizzes WHERE id = session_record.quiz_id;
    
    IF quiz_questions IS NULL THEN
        RAISE EXCEPTION 'Quiz questions not found for session: %', session_id_input;
    END IF;
    
    -- Process each participant
    FOR participant_record IN SELECT * FROM jsonb_array_elements(session_record.participants)
    LOOP
        participant_score := 0;
        
        -- Calculate score for this participant
        FOR response_record IN SELECT * FROM jsonb_array_elements(session_record.responses)
        LOOP
            -- Check if this response belongs to current participant
            IF (response_record->>'participant_id') = (participant_record->>'id') THEN
                -- Find the question
                FOR question_record IN SELECT * FROM jsonb_array_elements(quiz_questions)
                LOOP
                    IF (question_record->>'id') = (response_record->>'question_id') THEN
                        -- Find the correct answer
                        FOR answer_record IN SELECT * FROM jsonb_array_elements(question_record->'answers')
                        LOOP
                            -- Check if this is the selected answer and if it's correct
                            IF (answer_record->>'id') = (response_record->>'answer_id') 
                               AND (answer_record->>'is_correct')::boolean = true THEN
                                participant_score := participant_score + COALESCE((question_record->>'points')::integer, 10);
                            END IF;
                        END LOOP;
                    END IF;
                END LOOP;
            END IF;
        END LOOP;
        
        -- Update participant score
        updated_participants := updated_participants || jsonb_set(
            participant_record,
            '{score}',
            to_jsonb(participant_score)
        );
        
        total_participants := total_participants + 1;
    END LOOP;
    
    -- Update the game session with new participant scores
    UPDATE game_sessions 
    SET participants = updated_participants,
        updated_at = NOW()
    WHERE id = session_id_input;
    
    -- Log the batch calculation
    RAISE NOTICE 'Scores calculated for % participants in session %', total_participants, session_id_input;
    
    RETURN total_participants;
END;
$$ LANGUAGE plpgsql;

-- ===================================
-- HELPER FUNCTION TO GET PARTICIPANT SCORE
-- ===================================

-- Function to get current score of a participant
CREATE OR REPLACE FUNCTION get_participant_score(
    session_id_input UUID,
    participant_id_input UUID
)
RETURNS INTEGER AS $$
DECLARE
    participant_record JSONB;
    current_score INTEGER := 0;
BEGIN
    -- Find participant in the participants JSONB array
    SELECT participant INTO participant_record
    FROM game_sessions gs,
         jsonb_array_elements(gs.participants) AS participant
    WHERE gs.id = session_id_input 
      AND (participant->>'id')::UUID = participant_id_input;
    
    IF participant_record IS NOT NULL THEN
        current_score := COALESCE((participant_record->>'score')::integer, 0);
    END IF;
    
    RETURN current_score;
END;
$$ LANGUAGE plpgsql;

-- ===================================
-- ENHANCED LEADERBOARD FUNCTION WITH RESPONSE TIME
-- ===================================

-- Function untuk get game leaderboard with response time tiebreaker
CREATE OR REPLACE FUNCTION get_leaderboard_with_tiebreaker(session_id_input UUID)
RETURNS TABLE (
    participant_id UUID,
    user_id UUID,
    nickname TEXT,
    avatar_url TEXT,
    score INTEGER,
    avg_time NUMERIC,
    rank INTEGER
) AS $$
BEGIN
    RETURN QUERY
    WITH participant_stats AS (
        SELECT 
            (participant->>'id')::UUID as p_id,
            (participant->>'user_id')::UUID as u_id,
            participant->>'nickname' as p_nickname,
            participant->>'avatar_url' as p_avatar,
            (participant->>'score')::INTEGER as p_score,
            -- Calculate average response time for this participant
            COALESCE((
                SELECT AVG(COALESCE((response->>'cumulative_time')::INTEGER, 0))
                FROM jsonb_array_elements(gs.responses) AS response
                WHERE (response->>'participant_id') = (participant->>'id')
                  AND (response->>'cumulative_time')::INTEGER > 0
            ), 0) as avg_response_time
        FROM game_sessions gs,
             jsonb_array_elements(gs.participants) AS participant
        WHERE gs.id = session_id_input
    )
    SELECT 
        ps.p_id,
        ps.u_id,
        ps.p_nickname,
        ps.p_avatar,
        ps.p_score,
        ps.avg_response_time,
        ROW_NUMBER() OVER (
            ORDER BY ps.p_score DESC, 
                     ps.avg_response_time ASC
        )::INTEGER as rank
    FROM participant_stats ps
    ORDER BY ps.p_score DESC, ps.avg_response_time ASC;
END;
$$ LANGUAGE plpgsql;

-- ===================================
-- TESTING FUNCTIONS
-- ===================================

-- Function to test score calculation for a specific session
CREATE OR REPLACE FUNCTION test_score_calculation(session_id_input UUID)
RETURNS TABLE (
    participant_id UUID,
    nickname TEXT,
    responses_count INTEGER,
    correct_answers INTEGER,
    calculated_score INTEGER
) AS $$
DECLARE
    session_record RECORD;
    quiz_questions JSONB;
BEGIN
    -- Get session data
    SELECT participants, responses, quiz_id 
    INTO session_record 
    FROM game_sessions 
    WHERE id = session_id_input;
    
    -- Get quiz questions  
    SELECT questions INTO quiz_questions FROM quizzes WHERE id = session_record.quiz_id;
    
    RETURN QUERY
    WITH participant_responses AS (
        SELECT 
            (participant->>'id')::UUID as p_id,
            participant->>'nickname' as p_nickname,
            COUNT(response.*) as response_count,
            SUM(
                CASE 
                    WHEN EXISTS (
                        SELECT 1 
                        FROM jsonb_array_elements(quiz_questions) AS question,
                             jsonb_array_elements(question->'answers') AS answer
                        WHERE (question->>'id') = (response->>'question_id')
                          AND (answer->>'id') = (response->>'answer_id')
                          AND (answer->>'is_correct')::boolean = true
                    ) THEN 1 
                    ELSE 0 
                END
            ) as correct_count,
            SUM(
                CASE 
                    WHEN EXISTS (
                        SELECT 1 
                        FROM jsonb_array_elements(quiz_questions) AS question,
                             jsonb_array_elements(question->'answers') AS answer
                        WHERE (question->>'id') = (response->>'question_id')
                          AND (answer->>'id') = (response->>'answer_id')
                          AND (answer->>'is_correct')::boolean = true
                    ) THEN COALESCE((
                        SELECT (question->>'points')::integer
                        FROM jsonb_array_elements(quiz_questions) AS question
                        WHERE (question->>'id') = (response->>'question_id')
                    ), 10)
                    ELSE 0 
                END
            ) as total_score
        FROM jsonb_array_elements(session_record.participants) AS participant
        LEFT JOIN jsonb_array_elements(session_record.responses) AS response
               ON (response->>'participant_id') = (participant->>'id')
        GROUP BY (participant->>'id'), participant->>'nickname'
    )
    SELECT 
        pr.p_id,
        pr.p_nickname,
        pr.response_count::INTEGER,
        pr.correct_count::INTEGER,
        pr.total_score::INTEGER
    FROM participant_responses pr
    ORDER BY pr.total_score DESC;
END;
$$ LANGUAGE plpgsql;

-- ===================================
-- SUCCESS MESSAGE
-- ===================================

SELECT 'Calculate Score Functions berhasil ditambahkan!' as message,
       'Functions: calculate_score, calculate_all_scores, get_participant_score, get_leaderboard_with_tiebreaker, test_score_calculation' as functions_added;

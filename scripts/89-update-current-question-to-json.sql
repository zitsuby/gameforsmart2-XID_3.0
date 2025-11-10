-- Migration: Update current_question column to JSON and add helper functions
-- Created: 2024-12-19
-- Purpose: Change current_question from integer to JSONB to store selected questions

-- Step 1: Add new JSONB column for storing selected questions
ALTER TABLE game_sessions 
ADD COLUMN current_questions JSONB DEFAULT '[]'::jsonb;

-- Step 2: Create function to select and shuffle questions for a game session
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
    -- Get all questions from the quiz
    SELECT questions INTO all_questions
    FROM quizzes 
    WHERE id = p_quiz_id;
    
    IF all_questions IS NULL THEN
        RETURN '[]'::jsonb;
    END IF;
    
    question_count := jsonb_array_length(all_questions);
    
    -- Determine how many questions to select
    IF p_question_limit = 'all' THEN
        limit_number := question_count;
    ELSE
        limit_number := LEAST(p_question_limit::integer, question_count);
    END IF;
    
    -- If limit is same as total, return all questions
    IF limit_number >= question_count THEN
        RETURN all_questions;
    END IF;
    
    -- Create session-specific seed for consistent randomization
    session_seed := p_session_id::text;
    
    -- Use session seed to select questions consistently
    -- This ensures all players get the same set of questions
    WITH numbered_questions AS (
        SELECT 
            value as question,
            row_number() OVER () as rn
        FROM jsonb_array_elements(all_questions)
    ),
    seeded_random AS (
        SELECT 
            question,
            rn,
            -- Create deterministic "random" number based on session seed and question index
            ABS(('x' || md5(session_seed || rn::text))::bit(32)::int) % 1000000 as seed_value
        FROM numbered_questions
    ),
    selected AS (
        SELECT question
        FROM seeded_random
        ORDER BY seed_value
        LIMIT limit_number
    )
    SELECT jsonb_agg(question ORDER BY random()) INTO selected_questions
    FROM selected;
    
    RETURN COALESCE(selected_questions, '[]'::jsonb);
END;
$$;

-- Step 3: Create function to shuffle questions for individual players
CREATE OR REPLACE FUNCTION shuffle_questions_for_player(
    p_questions JSONB,
    p_participant_id TEXT
)
RETURNS JSONB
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

-- Step 4: Create function to shuffle answers within questions for individual players
CREATE OR REPLACE FUNCTION shuffle_answers_for_player(
    p_questions JSONB,
    p_participant_id TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
    result_questions JSONB := '[]'::jsonb;
    question_item JSONB;
    answers JSONB;
    shuffled_answers JSONB;
    participant_seed TEXT;
    question_index INTEGER := 0;
BEGIN
    IF p_questions IS NULL OR jsonb_array_length(p_questions) = 0 THEN
        RETURN '[]'::jsonb;
    END IF;
    
    participant_seed := p_participant_id;
    
    -- Process each question
    FOR question_item IN SELECT value FROM jsonb_array_elements(p_questions)
    LOOP
        answers := question_item->'answers';
        
        IF answers IS NOT NULL AND jsonb_array_length(answers) > 0 THEN
            -- Shuffle answers for this question
            WITH numbered_answers AS (
                SELECT 
                    value as answer,
                    row_number() OVER () as rn
                FROM jsonb_array_elements(answers)
            ),
            seeded_random AS (
                SELECT 
                    answer,
                    -- Create deterministic "random" number based on participant seed, question index, and answer index
                    ABS(('x' || md5(participant_seed || question_index::text || rn::text))::bit(32)::int) % 1000000 as seed_value
                FROM numbered_answers
            )
            SELECT jsonb_agg(answer ORDER BY seed_value) INTO shuffled_answers
            FROM seeded_random;
            
            -- Update question with shuffled answers
            question_item := jsonb_set(question_item, '{answers}', shuffled_answers);
        END IF;
        
        -- Add question to result
        result_questions := result_questions || jsonb_build_array(question_item);
        question_index := question_index + 1;
    END LOOP;
    
    RETURN result_questions;
END;
$$;

-- Step 5: Update existing sessions to have empty current_questions (they'll be populated when needed)
UPDATE game_sessions SET current_questions = '[]'::jsonb WHERE current_questions IS NULL;

-- Step 6: Make current_questions NOT NULL
ALTER TABLE game_sessions ALTER COLUMN current_questions SET NOT NULL;

-- Step 7: Drop the old current_question column (after backing up if needed)
-- Uncomment the line below after ensuring everything works correctly
-- ALTER TABLE game_sessions DROP COLUMN current_question;

-- Step 8: Add index for better performance
CREATE INDEX IF NOT EXISTS idx_game_sessions_current_questions ON game_sessions USING GIN (current_questions);

-- Step 9: Add comments for documentation
COMMENT ON COLUMN game_sessions.current_questions IS 'JSONB array containing the selected questions for this game session. Questions are selected from the quiz and stored here to ensure all players get the same set of questions, but shuffled differently per player.';
COMMENT ON FUNCTION select_questions_for_session IS 'Selects a subset of questions from a quiz based on question_limit. Uses session ID as seed to ensure consistent selection across all players in the session.';
COMMENT ON FUNCTION shuffle_questions_for_player IS 'Shuffles the order of questions for a specific player using participant ID as seed. Ensures each player gets questions in different order to prevent cheating.';
COMMENT ON FUNCTION shuffle_answers_for_player IS 'Shuffles the answers within each question for a specific player using participant ID as seed. Prevents answer pattern memorization.';

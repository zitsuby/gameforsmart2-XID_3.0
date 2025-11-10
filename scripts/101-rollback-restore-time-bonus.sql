-- Rollback: Restore time bonus calculation
-- File: scripts/101-rollback-restore-time-bonus.sql
-- Purpose: Restore time bonus calculation if needed

-- Drop existing function
DROP FUNCTION IF EXISTS calculate_score(TEXT, TEXT);

-- Restore calculate_score function WITH time bonus
CREATE OR REPLACE FUNCTION calculate_score(
    session_id_input TEXT,
    participant_id_input TEXT
) RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    total_score INTEGER := 0;
    session_data RECORD;
    response_item JSONB;
    question_item JSONB;
    correct_answer_id TEXT;
    response_time_seconds NUMERIC;
    time_bonus INTEGER;
    base_points INTEGER;
    participant_responses JSONB[];
    session_questions JSONB[];
BEGIN
    -- Get session data
    SELECT responses, current_questions, participants
    INTO session_data
    FROM game_sessions 
    WHERE id = session_id_input::uuid;
    
    IF session_data IS NULL THEN
        RAISE NOTICE 'Session not found: %', session_id_input;
        RETURN 0;
    END IF;
    
    -- Get participant responses
    SELECT ARRAY(
        SELECT value 
        FROM jsonb_array_elements(COALESCE(session_data.responses, '[]'::jsonb)) 
        WHERE value->>'participant_id' = participant_id_input
    ) INTO participant_responses;
    
    -- Get session questions (prefer current_questions, fallback to quiz table)
    IF session_data.current_questions IS NOT NULL AND jsonb_array_length(session_data.current_questions) > 0 THEN
        SELECT ARRAY(SELECT value FROM jsonb_array_elements(session_data.current_questions)) INTO session_questions;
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
    
    -- Process each response
    FOREACH response_item IN ARRAY participant_responses
    LOOP
        -- Find corresponding question
        SELECT q INTO question_item
        FROM unnest(session_questions) q
        WHERE q->>'id' = response_item->>'question_id';
        
        IF question_item IS NOT NULL THEN
            -- Get correct answer ID (support both structures)
            IF question_item->>'correct' IS NOT NULL THEN
                -- New optimized structure
                correct_answer_id := question_item->>'correct';
                RAISE NOTICE 'New structure - Question: %, Correct: %', question_item->>'id', correct_answer_id;
            ELSE
                -- Old structure - find correct answer
                SELECT answer->>'id' INTO correct_answer_id
                FROM jsonb_array_elements(question_item->'answers') answer
                WHERE (answer->>'is_correct')::boolean = true;
                RAISE NOTICE 'Old structure - Question: %, Correct: %', question_item->>'id', correct_answer_id;
            END IF;
            
            base_points := COALESCE((question_item->>'points')::INTEGER, 10);
            
            -- Check if answer is correct
            IF response_item->>'answer_id' = correct_answer_id THEN
                -- Calculate time bonus (RESTORED)
                response_time_seconds := 0;
                
                -- Try cumulative_time first (milliseconds)
                IF (response_item->>'cumulative_time') IS NOT NULL AND (response_item->>'cumulative_time')::NUMERIC > 0 THEN
                    response_time_seconds := (response_item->>'cumulative_time')::NUMERIC / 1000.0;
                ELSIF (response_item->>'started') IS NOT NULL AND (response_item->>'ended') IS NOT NULL THEN
                    -- Fallback to started/ended time
                    response_time_seconds := EXTRACT(EPOCH FROM 
                        (response_item->>'ended')::timestamp - 
                        (response_item->>'started')::timestamp
                    );
                END IF;
                
                -- Calculate time bonus (faster = more bonus, max 50% of base points)
                time_bonus := 0;
                IF response_time_seconds > 0 AND response_time_seconds <= 30 THEN
                    time_bonus := ROUND(base_points * (30 - response_time_seconds) / 60.0);
                    time_bonus := GREATEST(0, LEAST(time_bonus, base_points / 2));
                END IF;
                
                total_score := total_score + base_points + time_bonus;
                
                RAISE NOTICE 'Correct answer! Question: %, Base: %, Time bonus: %, Total: %', 
                    question_item->>'id', base_points, time_bonus, (base_points + time_bonus);
            ELSE
                RAISE NOTICE 'Wrong answer. Question: %, Selected: %, Correct: %', 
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
    
    RAISE NOTICE 'Final score for participant % (WITH time bonus): %', participant_id_input, total_score;
    RETURN total_score;
    
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Error in calculate_score: %', SQLERRM;
        RETURN 0;
END;
$$;

-- Grant permissions
GRANT EXECUTE ON FUNCTION calculate_score(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION calculate_score(TEXT, TEXT) TO anon;

-- Add helpful comment
COMMENT ON FUNCTION calculate_score(TEXT, TEXT) IS 
'Calculates participant score with base points + time bonus (RESTORED). Supports both old and new JSON structures.';

RAISE NOTICE '=== Time bonus calculation RESTORED ===';
RAISE NOTICE 'Score calculation now includes time bonus again';
RAISE NOTICE 'Example: 4 correct answers × 10 points + time bonus = variable total';

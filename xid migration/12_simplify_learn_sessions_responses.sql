-- =====================================================
-- Script 12: Simplify Learn Sessions Responses Structure
-- =====================================================
-- This script simplifies the responses JSONB structure in learn_sessions
-- by removing timing and metadata fields, keeping only essential data:
-- - id, answer_id, question_id

BEGIN;

-- Update existing learn_sessions to use simplified responses structure
UPDATE learn_sessions 
SET responses = jsonb_build_object(
    'point', COALESCE((responses->>'point')::integer, 0),
    'answers', (
        SELECT COALESCE(jsonb_agg(
            jsonb_build_object(
                'id', answer_item->>'id',
                'answer_id', answer_item->>'answer_id', 
                'question_id', answer_item->>'question_id'
            )
        ), '[]'::jsonb)
        FROM jsonb_array_elements(COALESCE(responses->'answers', '[]'::jsonb)) AS answer_item
        WHERE answer_item->>'id' IS NOT NULL 
        AND answer_item->>'question_id' IS NOT NULL
    )
)
WHERE responses IS NOT NULL 
AND jsonb_typeof(responses) = 'object'
AND responses ? 'answers';

-- Update the validation function to match the new simplified structure
DROP FUNCTION IF EXISTS validate_learn_session_responses(jsonb) CASCADE;

CREATE OR REPLACE FUNCTION validate_learn_session_responses(responses_data jsonb)
RETURNS boolean
LANGUAGE plpgsql
AS $$
BEGIN
    -- Check if responses_data is an object
    IF jsonb_typeof(responses_data) != 'object' THEN
        RETURN false;
    END IF;
    
    -- Check if it has required keys
    IF NOT (responses_data ? 'answers' AND responses_data ? 'point') THEN
        RETURN false;
    END IF;
    
    -- Check if point is a number
    IF jsonb_typeof(responses_data->'point') != 'number' THEN
        RETURN false;
    END IF;
    
    -- Check if answers is an array
    IF jsonb_typeof(responses_data->'answers') != 'array' THEN
        RETURN false;
    END IF;
    
    -- Validate each answer object in the array
    IF jsonb_array_length(responses_data->'answers') > 0 THEN
        -- Check if all answers have required fields
        IF EXISTS (
            SELECT 1 
            FROM jsonb_array_elements(responses_data->'answers') AS answer_item
            WHERE NOT (
                answer_item ? 'id' AND 
                answer_item ? 'answer_id' AND 
                answer_item ? 'question_id' AND
                jsonb_typeof(answer_item->'id') = 'string' AND
                jsonb_typeof(answer_item->'question_id') = 'string'
                -- Note: answer_id can be null for unanswered questions
            )
        ) THEN
            RETURN false;
        END IF;
    END IF;
    
    RETURN true;
END;
$$;

-- Update the constraint to use the new validation function
ALTER TABLE learn_sessions 
DROP CONSTRAINT IF EXISTS validate_learn_session_responses_structure;

ALTER TABLE learn_sessions 
ADD CONSTRAINT validate_learn_session_responses_structure 
CHECK (
    responses IS NULL OR 
    validate_learn_session_responses(responses)
);

-- Recreate the trigger with proper function
DROP TRIGGER IF EXISTS learn_sessions_jsonb_validation_trigger ON learn_sessions;

-- Create a trigger function that calls the validation
CREATE OR REPLACE FUNCTION trigger_validate_learn_session_responses()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    -- Only validate if responses is not null
    IF NEW.responses IS NOT NULL THEN
        IF NOT validate_learn_session_responses(NEW.responses) THEN
            RAISE EXCEPTION 'Invalid responses structure in learn_sessions';
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$;

CREATE TRIGGER learn_sessions_jsonb_validation_trigger
    BEFORE INSERT OR UPDATE ON learn_sessions
    FOR EACH ROW
    EXECUTE FUNCTION trigger_validate_learn_session_responses();

-- Verify the changes
DO $$
DECLARE
    invalid_count INTEGER;
    total_count INTEGER;
BEGIN
    -- Count total learn_sessions with responses
    SELECT COUNT(*) INTO total_count 
    FROM learn_sessions 
    WHERE responses IS NOT NULL;
    
    -- Count invalid responses (should be 0 after update)
    SELECT COUNT(*) INTO invalid_count 
    FROM learn_sessions 
    WHERE responses IS NOT NULL 
    AND NOT validate_learn_session_responses(responses);
    
    RAISE NOTICE 'Learn Sessions Responses Structure Update Summary:';
    RAISE NOTICE '  - Total sessions with responses: %', total_count;
    RAISE NOTICE '  - Invalid responses after update: %', invalid_count;
    
    IF invalid_count > 0 THEN
        RAISE WARNING 'Found % invalid responses after update. Please check the data.', invalid_count;
    ELSE
        RAISE NOTICE '  ✅ All responses have been successfully simplified';
    END IF;
END;
$$;

COMMIT;

-- Example of the new simplified structure:
-- {
--   "point": 30,
--   "answers": [
--     {
--       "id": "6d42aee1-fe3d-48b8-82ff-5d01d09f8b8d",
--       "answer_id": "0",
--       "question_id": "d3ex91w23amg0000x0dg"
--     },
--     {
--       "id": "7e53bff2-gf4e-59c9-93gg-6e02e0ag9c9e", 
--       "answer_id": "2",
--       "question_id": "d3ex92x23amg0000x0eh"
--     }
--   ]
-- }

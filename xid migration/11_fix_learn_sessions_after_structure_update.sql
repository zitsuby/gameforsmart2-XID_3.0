-- ========================================
-- LEARN_SESSIONS POST-STRUCTURE UPDATE FIXES
-- Script: 11_fix_learn_sessions_after_structure_update.sql
-- Purpose: Fix functions, triggers, and policies after learn_sessions structure changes
-- Author: System Migration
-- Date: 2025-10-02
-- ========================================

-- This script addresses issues that arise after running script 10 (structure update):
-- 1. Update RLS policies to use XID-based subqueries (not old UUID casting)
-- 2. Ensure validation functions work with new JSONB structure
-- 3. Add validation for new JSONB columns (questions, responses)
-- 4. Update any functions that might reference old column names

BEGIN;

-- ========================================
-- STEP 1: UPDATE RLS POLICIES FOR LEARN_SESSIONS
-- ========================================

-- Drop existing RLS policies that use old UUID casting approach
DROP POLICY IF EXISTS "Users can manage own learn sessions" ON learn_sessions;

-- Create new RLS policies that work with XID system
-- These policies use subqueries to link user_id (XID) to auth.uid() (UUID) via profiles table

CREATE POLICY "Users can view own learn sessions" ON learn_sessions
    FOR SELECT USING (
        user_id IN (SELECT id FROM profiles WHERE auth_user_id = auth.uid())
    );

CREATE POLICY "Users can create learn sessions" ON learn_sessions
    FOR INSERT WITH CHECK (
        user_id IN (SELECT id FROM profiles WHERE auth_user_id = auth.uid())
    );

CREATE POLICY "Users can update own learn sessions" ON learn_sessions
    FOR UPDATE USING (
        user_id IN (SELECT id FROM profiles WHERE auth_user_id = auth.uid())
    );

CREATE POLICY "Users can delete own learn sessions" ON learn_sessions
    FOR DELETE USING (
        user_id IN (SELECT id FROM profiles WHERE auth_user_id = auth.uid())
    );

-- ========================================
-- STEP 2: ADD JSONB VALIDATION FUNCTIONS
-- ========================================

-- Function to validate questions JSONB structure
CREATE OR REPLACE FUNCTION validate_learn_questions_jsonb(questions_data JSONB)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
    -- Check if questions is an array
    IF jsonb_typeof(questions_data) != 'array' THEN
        RETURN FALSE;
    END IF;
    
    -- If empty array, it's valid
    IF jsonb_array_length(questions_data) = 0 THEN
        RETURN TRUE;
    END IF;
    
    -- Check each question in the array
    FOR i IN 0..jsonb_array_length(questions_data) - 1 LOOP
        DECLARE
            question JSONB := questions_data -> i;
        BEGIN
            -- Check required fields for each question
            IF NOT (
                question ? 'id' AND
                question ? 'type' AND
                question ? 'question' AND
                question ? 'answers' AND
                question ? 'correct' AND
                jsonb_typeof(question -> 'answers') = 'array'
            ) THEN
                RETURN FALSE;
            END IF;
            
            -- Check if answers array is not empty
            IF jsonb_array_length(question -> 'answers') = 0 THEN
                RETURN FALSE;
            END IF;
            
            -- Check each answer has required fields
            FOR j IN 0..jsonb_array_length(question -> 'answers') - 1 LOOP
                DECLARE
                    answer JSONB := question -> 'answers' -> j;
                BEGIN
                    IF NOT (
                        answer ? 'id' AND
                        answer ? 'answer'
                    ) THEN
                        RETURN FALSE;
                    END IF;
                END;
            END LOOP;
        END;
    END LOOP;
    
    RETURN TRUE;
END;
$$;

-- Function to validate responses JSONB structure
CREATE OR REPLACE FUNCTION validate_learn_responses_jsonb(responses_data JSONB)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
    -- Check if responses is an object
    IF jsonb_typeof(responses_data) != 'object' THEN
        RETURN FALSE;
    END IF;
    
    -- Check required top-level fields
    IF NOT (
        responses_data ? 'answers' AND
        responses_data ? 'point' AND
        jsonb_typeof(responses_data -> 'answers') = 'array' AND
        jsonb_typeof(responses_data -> 'point') = 'number'
    ) THEN
        RETURN FALSE;
    END IF;
    
    -- If answers array is empty, it's valid (no responses yet)
    IF jsonb_array_length(responses_data -> 'answers') = 0 THEN
        RETURN TRUE;
    END IF;
    
    -- Check each answer in the answers array
    FOR i IN 0..jsonb_array_length(responses_data -> 'answers') - 1 LOOP
        DECLARE
            answer JSONB := responses_data -> 'answers' -> i;
        BEGIN
            -- Check required fields for each answer
            IF NOT (
                answer ? 'id' AND
                answer ? 'answer_id' AND
                answer ? 'question_id'
            ) THEN
                RETURN FALSE;
            END IF;
        END;
    END LOOP;
    
    RETURN TRUE;
END;
$$;

-- ========================================
-- STEP 3: UPDATE VALIDATION TRIGGER FUNCTION
-- ========================================

-- Update the existing check_user_references_and_xid function to include JSONB validation
CREATE OR REPLACE FUNCTION check_user_references_and_xid()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    -- Validate XID format for id column (only if it's being set)
    IF NEW.id IS NOT NULL AND NOT validate_xid_format(NEW.id) THEN
        RAISE EXCEPTION 'Invalid XID format for %.id: % (expected 20 character XID)', 
            TG_TABLE_NAME, NEW.id;
    END IF;
    
    -- Check the specific table and columns for user references
    IF TG_TABLE_NAME = 'friendships' THEN
        IF NOT validate_user_reference(NEW.requester_id) THEN
            RAISE EXCEPTION 'Invalid requester_id: user does not exist (got: %, length: %)', 
                NEW.requester_id, LENGTH(NEW.requester_id);
        END IF;
        IF NOT validate_user_reference(NEW.addressee_id) THEN
            RAISE EXCEPTION 'Invalid addressee_id: user does not exist (got: %, length: %)', 
                NEW.addressee_id, LENGTH(NEW.addressee_id);
        END IF;
        
    ELSIF TG_TABLE_NAME = 'game_sessions' THEN
        IF NOT validate_user_reference(NEW.host_id) THEN
            RAISE EXCEPTION 'Invalid host_id: user does not exist (got: %, length: %)', 
                NEW.host_id, LENGTH(NEW.host_id);
        END IF;
        -- Validate quiz_id XID format
        IF NOT validate_xid_format(NEW.quiz_id) THEN
            RAISE EXCEPTION 'Invalid XID format for quiz_id: % (expected 20 character XID)', 
                NEW.quiz_id;
        END IF;
        
    ELSIF TG_TABLE_NAME = 'groups' THEN
        IF NOT validate_user_reference(NEW.creator_id) THEN
            RAISE EXCEPTION 'Invalid creator_id: user does not exist (got: %, length: %)', 
                NEW.creator_id, LENGTH(NEW.creator_id);
        END IF;
        
    ELSIF TG_TABLE_NAME = 'learn_sessions' THEN
        -- Validate user_id reference
        IF NOT validate_user_reference(NEW.user_id) THEN
            RAISE EXCEPTION 'Invalid user_id: user does not exist (got: %, length: %)', 
                NEW.user_id, LENGTH(NEW.user_id);
        END IF;
        -- Validate quiz_id XID format
        IF NOT validate_xid_format(NEW.quiz_id) THEN
            RAISE EXCEPTION 'Invalid XID format for quiz_id: % (expected 20 character XID)', 
                NEW.quiz_id;
        END IF;
        -- Validate questions JSONB structure
        IF NEW.questions IS NOT NULL AND NOT validate_learn_questions_jsonb(NEW.questions) THEN
            RAISE EXCEPTION 'Invalid questions JSONB structure for learn_sessions';
        END IF;
        -- Validate responses JSONB structure
        IF NEW.responses IS NOT NULL AND NOT validate_learn_responses_jsonb(NEW.responses) THEN
            RAISE EXCEPTION 'Invalid responses JSONB structure for learn_sessions';
        END IF;
        
    ELSIF TG_TABLE_NAME = 'quizzes' THEN
        IF NOT validate_user_reference(NEW.creator_id) THEN
            RAISE EXCEPTION 'Invalid creator_id: user does not exist (got: %, length: %)', 
                NEW.creator_id, LENGTH(NEW.creator_id);
        END IF;
        
    ELSIF TG_TABLE_NAME = 'reports' THEN
        IF NOT validate_user_reference(NEW.reporter_id) THEN
            RAISE EXCEPTION 'Invalid reporter_id: user does not exist (got: %, length: %)', 
                NEW.reporter_id, LENGTH(NEW.reporter_id);
        END IF;
        IF NEW.reported_user_id IS NOT NULL AND NOT validate_user_reference(NEW.reported_user_id) THEN
            RAISE EXCEPTION 'Invalid reported_user_id: user does not exist (got: %, length: %)', 
                NEW.reported_user_id, LENGTH(NEW.reported_user_id);
        END IF;
        IF NEW.resolved_by IS NOT NULL AND NOT validate_user_reference(NEW.resolved_by) THEN
            RAISE EXCEPTION 'Invalid resolved_by: user does not exist (got: %, length: %)', 
                NEW.resolved_by, LENGTH(NEW.resolved_by);
        END IF;
        -- Validate content_id XID format if provided
        IF NEW.reported_content_id IS NOT NULL AND NOT validate_xid_format(NEW.reported_content_id) THEN
            RAISE EXCEPTION 'Invalid XID format for reported_content_id: % (expected 20 character XID)', 
                NEW.reported_content_id;
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$;

-- ========================================
-- STEP 4: ENSURE TRIGGERS ARE PROPERLY ATTACHED
-- ========================================

-- Drop and recreate learn_sessions triggers to ensure they're using the updated functions
DROP TRIGGER IF EXISTS learn_sessions_user_reference_check ON learn_sessions;
DROP TRIGGER IF EXISTS auto_generate_xid_learn_sessions ON learn_sessions;

-- Recreate validation trigger
CREATE TRIGGER learn_sessions_user_reference_check
    BEFORE INSERT OR UPDATE ON learn_sessions
    FOR EACH ROW EXECUTE FUNCTION check_user_references_and_xid();

-- Recreate XID generation trigger
CREATE TRIGGER auto_generate_xid_learn_sessions
    BEFORE INSERT ON learn_sessions
    FOR EACH ROW EXECUTE FUNCTION set_xid();

-- ========================================
-- STEP 5: ADD HELPER FUNCTIONS FOR LEARN SYSTEM
-- ========================================

-- Function to extract question IDs from questions JSONB
CREATE OR REPLACE FUNCTION get_question_ids_from_learn_session(session_id TEXT)
RETURNS TEXT[]
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
    question_ids TEXT[];
BEGIN
    SELECT ARRAY(
        SELECT jsonb_array_elements_text(
            jsonb_path_query_array(questions, '$[*].id')
        )
    )
    INTO question_ids
    FROM learn_sessions
    WHERE id = session_id;
    
    RETURN COALESCE(question_ids, ARRAY[]::TEXT[]);
END;
$$;

-- Function to get total points from responses JSONB
CREATE OR REPLACE FUNCTION get_total_points_from_responses(responses_data JSONB)
RETURNS INTEGER
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
    IF responses_data IS NULL OR NOT (responses_data ? 'point') THEN
        RETURN 0;
    END IF;
    
    RETURN (responses_data ->> 'point')::INTEGER;
END;
$$;

-- Function to count answered questions from responses JSONB
CREATE OR REPLACE FUNCTION count_answered_questions(responses_data JSONB)
RETURNS INTEGER
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
    IF responses_data IS NULL OR NOT (responses_data ? 'answers') THEN
        RETURN 0;
    END IF;
    
    RETURN jsonb_array_length(responses_data -> 'answers');
END;
$$;

-- ========================================
-- STEP 6: ADD COMMENTS FOR DOCUMENTATION
-- ========================================

COMMENT ON FUNCTION validate_learn_questions_jsonb(JSONB) IS 
'Validates the structure of questions JSONB in learn_sessions. Ensures each question has required fields: id, type, question, answers, correct.';

COMMENT ON FUNCTION validate_learn_responses_jsonb(JSONB) IS 
'Validates the structure of responses JSONB in learn_sessions. Ensures it has answers array and point number, with each answer having id, answer_id, question_id.';

COMMENT ON FUNCTION get_question_ids_from_learn_session(TEXT) IS 
'Extracts an array of question IDs from a learn session questions JSONB column.';

COMMENT ON FUNCTION get_total_points_from_responses(JSONB) IS 
'Extracts the total points earned from a responses JSONB structure.';

COMMENT ON FUNCTION count_answered_questions(JSONB) IS 
'Counts the number of answered questions in a responses JSONB structure.';

COMMIT;

-- ========================================
-- VERIFICATION QUERIES
-- ========================================

-- Check that RLS policies are properly created
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual,
    with_check
FROM pg_policies 
WHERE tablename = 'learn_sessions'
ORDER BY policyname;

-- Check that triggers are properly attached
SELECT 
    trigger_name,
    event_manipulation,
    action_timing,
    action_statement
FROM information_schema.triggers 
WHERE event_object_table = 'learn_sessions'
ORDER BY trigger_name;

-- Check that validation functions exist
SELECT 
    routine_name,
    routine_type,
    data_type
FROM information_schema.routines 
WHERE routine_name LIKE '%learn%'
AND routine_schema = 'public'
ORDER BY routine_name;

-- ========================================
-- MIGRATION SUMMARY
-- ========================================

/*
MIGRATION COMPLETED: learn_sessions post-structure update fixes

CHANGES MADE:
✅ Updated RLS policies to use XID-based subqueries instead of UUID casting
✅ Added JSONB validation functions for questions and responses columns
✅ Updated validation trigger function to include JSONB structure checks
✅ Ensured all triggers are properly attached to learn_sessions table
✅ Added helper functions for extracting data from JSONB columns
✅ Added comprehensive documentation and comments

NEW RLS POLICIES:
- "Users can view own learn sessions" (SELECT)
- "Users can create learn sessions" (INSERT) 
- "Users can update own learn sessions" (UPDATE)
- "Users can delete own learn sessions" (DELETE)

NEW VALIDATION FUNCTIONS:
- validate_learn_questions_jsonb(): Validates questions JSONB structure
- validate_learn_responses_jsonb(): Validates responses JSONB structure

NEW HELPER FUNCTIONS:
- get_question_ids_from_learn_session(): Extract question IDs from session
- get_total_points_from_responses(): Get total points from responses
- count_answered_questions(): Count answered questions in responses

UPDATED FUNCTIONS:
- check_user_references_and_xid(): Now includes JSONB validation for learn_sessions

NEXT STEPS:
1. Update frontend learn pages to use new JSONB structure
2. Test learn session creation with new validation
3. Test learn session queries with new RLS policies
4. Update any existing learn sessions data if needed
*/

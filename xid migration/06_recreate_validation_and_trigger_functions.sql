-- ============================================================================
-- Migration: Recreate Validation and Trigger Functions with CASCADE
-- Description: Drop and recreate both validate_user_reference and 
--              check_user_references_and_xid functions to refresh any cached references
-- Issue: Triggers still use old cached versions of functions
-- Combines: Original scripts 06 + 07
-- ============================================================================

BEGIN;

-- ============================================================================
-- PART 1: Recreate validate_user_reference function (from script 06)
-- ============================================================================

-- Step 1: Drop the validation function with CASCADE to remove all dependencies
DROP FUNCTION IF EXISTS validate_user_reference(TEXT) CASCADE;

-- Step 2: Recreate the validation function with updated logic
CREATE OR REPLACE FUNCTION validate_user_reference(user_id_text TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
BEGIN
    IF user_id_text IS NULL THEN
        RETURN TRUE; -- NULL is allowed for nullable columns
    END IF;
    
    -- For XID references (like creator_id in quizzes), check against profiles.id
    -- For UUID references (like auth references), check against profiles.auth_user_id
    
    -- First try to validate as XID (20 character format)
    IF validate_xid_format(user_id_text) THEN
        RETURN EXISTS (
            SELECT 1 FROM profiles 
            WHERE id = user_id_text
        );
    END IF;
    
    -- If not XID format, try as UUID (for backward compatibility)
    BEGIN
        RETURN EXISTS (
            SELECT 1 FROM profiles 
            WHERE auth_user_id = user_id_text::UUID
        );
    EXCEPTION WHEN invalid_text_representation THEN
        RETURN FALSE; -- Invalid UUID format
    END;
END;
$$;

-- ============================================================================
-- PART 2: Recreate trigger function (from script 07)
-- ============================================================================

-- Step 3: Drop any existing triggers first
DROP TRIGGER IF EXISTS game_sessions_user_reference_check ON game_sessions;

-- Step 4: Drop the trigger function with CASCADE to remove all dependencies
DROP FUNCTION IF EXISTS check_user_references_and_xid() CASCADE;

-- Step 5: Recreate the trigger function with updated logic
CREATE OR REPLACE FUNCTION check_user_references_and_xid()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    -- Validate XID format for id column
    IF NOT validate_xid_format(NEW.id) THEN
        RAISE EXCEPTION 'Invalid XID format for id: %', NEW.id;
    END IF;
    
    -- Check the specific table and columns for user references
    IF TG_TABLE_NAME = 'friendships' THEN
        -- For friendships, requester_id and addressee_id should be XID references to profiles.id
        IF NOT validate_user_reference(NEW.requester_id) THEN
            RAISE EXCEPTION 'Invalid requester_id: user does not exist';
        END IF;
        IF NOT validate_user_reference(NEW.addressee_id) THEN
            RAISE EXCEPTION 'Invalid addressee_id: user does not exist';
        END IF;
    ELSIF TG_TABLE_NAME = 'game_sessions' THEN
        -- For game_sessions, host_id should be XID reference to profiles.id
        -- Add debug logging to see what's happening
        RAISE NOTICE 'Validating host_id: %, validate_user_reference result: %', 
            NEW.host_id, validate_user_reference(NEW.host_id);
            
        IF NOT validate_user_reference(NEW.host_id) THEN
            RAISE EXCEPTION 'Invalid host_id: user does not exist (host_id: %)', NEW.host_id;
        END IF;
        -- Validate quiz_id XID format
        IF NOT validate_xid_format(NEW.quiz_id) THEN
            RAISE EXCEPTION 'Invalid XID format for quiz_id: %', NEW.quiz_id;
        END IF;
    ELSIF TG_TABLE_NAME = 'groups' THEN
        -- For groups, creator_id should be XID reference to profiles.id
        IF NOT validate_user_reference(NEW.creator_id) THEN
            RAISE EXCEPTION 'Invalid creator_id: user does not exist';
        END IF;
    ELSIF TG_TABLE_NAME = 'learn_sessions' THEN
        -- For learn_sessions, user_id should be XID reference to profiles.id
        IF NOT validate_user_reference(NEW.user_id) THEN
            RAISE EXCEPTION 'Invalid user_id: user does not exist';
        END IF;
        -- Validate quiz_id XID format
        IF NOT validate_xid_format(NEW.quiz_id) THEN
            RAISE EXCEPTION 'Invalid XID format for quiz_id: %', NEW.quiz_id;
        END IF;
    ELSIF TG_TABLE_NAME = 'quizzes' THEN
        -- For quizzes, creator_id should be XID reference to profiles.id
        IF NOT validate_user_reference(NEW.creator_id) THEN
            RAISE EXCEPTION 'Invalid creator_id: user does not exist';
        END IF;
    ELSIF TG_TABLE_NAME = 'reports' THEN
        -- For reports, user references should be XID references to profiles.id
        IF NOT validate_user_reference(NEW.reporter_id) THEN
            RAISE EXCEPTION 'Invalid reporter_id: user does not exist';
        END IF;
        IF NEW.reported_user_id IS NOT NULL AND NOT validate_user_reference(NEW.reported_user_id) THEN
            RAISE EXCEPTION 'Invalid reported_user_id: user does not exist';
        END IF;
        IF NEW.resolved_by IS NOT NULL AND NOT validate_user_reference(NEW.resolved_by) THEN
            RAISE EXCEPTION 'Invalid resolved_by: user does not exist';
        END IF;
        -- Validate content_id XID format if provided
        IF NEW.reported_content_id IS NOT NULL AND NOT validate_xid_format(NEW.reported_content_id) THEN
            RAISE EXCEPTION 'Invalid XID format for reported_content_id: %', NEW.reported_content_id;
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$;

-- Step 6: Recreate the main trigger
CREATE TRIGGER game_sessions_user_reference_check
    BEFORE INSERT OR UPDATE ON game_sessions
    FOR EACH ROW
    EXECUTE FUNCTION check_user_references_and_xid();

-- Step 7: Recreate any other triggers that might have been dropped
-- (Add other triggers here if needed)

COMMIT;

-- ============================================================================
-- TESTING
-- ============================================================================

-- Test the functions after recreation
SELECT 
    'Testing validate_user_reference with XID' as test_name,
    validate_user_reference('01mdpvgg001000000gnn') as result
UNION ALL
SELECT 
    'Testing validate_user_reference with UUID' as test_name,
    validate_user_reference('5c874efe-b0fe-4553-911a-264095ce94b7') as result
UNION ALL
SELECT 
    'Testing validate_user_reference after trigger recreation' as test_name,
    validate_user_reference('01mdpvgg001000000gnn') as result;

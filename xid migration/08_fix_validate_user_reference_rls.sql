-- ============================================================================
-- Migration: Fix validate_user_reference RLS Issue
-- Description: Add SECURITY DEFINER to validate_user_reference function to bypass RLS
-- Issue: Function cannot access profiles table due to RLS restrictions during trigger execution
-- Original: Script 10
-- ============================================================================

BEGIN;

-- Drop and recreate validate_user_reference with SECURITY DEFINER
DROP FUNCTION IF EXISTS validate_user_reference(TEXT) CASCADE;

CREATE OR REPLACE FUNCTION validate_user_reference(user_id_text TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER  -- This allows the function to bypass RLS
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

-- Recreate the trigger that was dropped by CASCADE
CREATE OR REPLACE TRIGGER game_sessions_user_reference_check
    BEFORE INSERT OR UPDATE ON game_sessions
    FOR EACH ROW
    EXECUTE FUNCTION check_user_references_and_xid();

-- Recreate other triggers that might have been dropped
-- Add other table triggers here if needed

COMMIT;

-- ============================================================================
-- TESTING
-- ============================================================================

-- Test the function after recreation
SELECT 
    'Testing validate_user_reference with XID after SECURITY DEFINER' as test_name,
    validate_user_reference('01mdpvgg001000000gnn') as result
UNION ALL
SELECT 
    'Testing validate_user_reference with UUID after SECURITY DEFINER' as test_name,
    validate_user_reference('5c874efe-b0fe-4553-911a-264095ce94b7') as result;

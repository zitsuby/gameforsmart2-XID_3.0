-- ============================================================================
-- Migration: Fix set_profile_ids Function Logic
-- Description: Update the function to ALWAYS generate XID for id column,
--              regardless of whether a value is provided or not
-- Issue: Function only generates XID when id IS NULL, but frontend provides
--        explicit values, so trigger doesn't override them
-- ============================================================================

BEGIN;

-- Update the set_profile_ids function to always generate XID
CREATE OR REPLACE FUNCTION set_profile_ids()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    -- Automatically set auth_user_id to current authenticated user if not provided
    IF NEW.auth_user_id IS NULL THEN
        NEW.auth_user_id := auth.uid();
    END IF;
    
    -- ALWAYS generate new XID for id column, regardless of input
    -- This ensures proper XID format even if frontend provides UUID
    NEW.id := generate_xid();
    
    RETURN NEW;
END;
$$;

-- Test the function by checking its source
DO $$
DECLARE
    func_source TEXT;
BEGIN
    SELECT pg_get_functiondef(oid) INTO func_source
    FROM pg_proc 
    WHERE proname = 'set_profile_ids' 
    AND pronamespace = 'public'::regnamespace;
    
    IF func_source LIKE '%NEW.id := generate_xid();%' THEN
        RAISE NOTICE 'Function set_profile_ids successfully updated to always generate XID.';
    ELSE
        RAISE EXCEPTION 'Function update verification failed.';
    END IF;
END $$;

COMMIT;

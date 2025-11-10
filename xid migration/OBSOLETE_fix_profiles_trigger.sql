-- ============================================================================
-- Migration: Fix Missing Profiles Trigger for XID Generation
-- Description: Create the missing trigger to ensure XID generation even when 
--              id is explicitly provided during INSERT
-- Issue: When frontend explicitly provides id value, default value is ignored
--        and no trigger exists to override with proper XID
-- ============================================================================

BEGIN;

-- Create the missing trigger for profiles table
-- This will ensure that even if frontend provides an id value, 
-- it gets overridden with a proper XID
CREATE TRIGGER profiles_set_ids
    BEFORE INSERT ON profiles
    FOR EACH ROW EXECUTE FUNCTION set_profile_ids();

-- Verify the trigger was created
DO $$
DECLARE
    trigger_exists BOOLEAN;
BEGIN
    SELECT EXISTS (
        SELECT 1 
        FROM information_schema.triggers 
        WHERE trigger_name = 'profiles_set_ids'
        AND event_object_table = 'profiles'
        AND event_object_schema = 'public'
    ) INTO trigger_exists;
    
    IF trigger_exists THEN
        RAISE NOTICE 'Trigger profiles_set_ids successfully created.';
    ELSE
        RAISE EXCEPTION 'Failed to create trigger profiles_set_ids.';
    END IF;
END $$;

COMMIT;

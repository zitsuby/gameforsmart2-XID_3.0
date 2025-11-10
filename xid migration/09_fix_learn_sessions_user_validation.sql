-- ============================================================================
-- Migration: Fix Learn Sessions User Validation
-- Description: Fix validate_user_reference to properly handle XID references
--              This ensures learn_sessions can insert with profile.id (XID)
-- Issue: Error creating restart session - user validation failing with XID
-- Date: 2025-10-02
-- ============================================================================

BEGIN;

-- ============================================================================
-- STEP 1: Fix validate_user_reference to handle both XID and UUID
-- ============================================================================

DROP FUNCTION IF EXISTS validate_user_reference(TEXT) CASCADE;

CREATE OR REPLACE FUNCTION validate_user_reference(user_id_text TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
    IF user_id_text IS NULL THEN
        RETURN TRUE; -- NULL is allowed for nullable columns
    END IF;
    
    -- First try to validate as XID (20 character format) by checking profiles.id
    -- XID format check is simpler - just check length
    IF LENGTH(user_id_text) = 20 THEN
        RETURN EXISTS (
            SELECT 1 FROM profiles 
            WHERE id = user_id_text
        );
    END IF;
    
    -- If not XID format (not 20 chars), try as UUID for backward compatibility
    -- This handles cases where UUID strings might still be passed
    BEGIN
        RETURN EXISTS (
            SELECT 1 FROM profiles 
            WHERE auth_user_id = user_id_text::UUID
        );
    EXCEPTION 
        WHEN invalid_text_representation THEN
            RETURN FALSE; -- Invalid UUID format
        WHEN OTHERS THEN
            RETURN FALSE; -- Any other error
    END;
END;
$$;

COMMENT ON FUNCTION validate_user_reference(TEXT) IS 
'Validates user references by checking both XID (profiles.id) and UUID (profiles.auth_user_id) formats. Returns TRUE if user exists, FALSE otherwise.';

-- ============================================================================
-- STEP 2: Recreate trigger function with better error messages
-- ============================================================================

DROP FUNCTION IF EXISTS check_user_references_and_xid() CASCADE;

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
        -- For learn_sessions, user_id should be XID reference to profiles.id
        IF NOT validate_user_reference(NEW.user_id) THEN
            RAISE EXCEPTION 'Invalid user_id: user does not exist (got: %, length: %)', 
                NEW.user_id, LENGTH(NEW.user_id);
        END IF;
        -- Validate quiz_id XID format
        IF NOT validate_xid_format(NEW.quiz_id) THEN
            RAISE EXCEPTION 'Invalid XID format for quiz_id: % (expected 20 character XID)', 
                NEW.quiz_id;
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

COMMENT ON FUNCTION check_user_references_and_xid() IS 
'Trigger function to validate user references and XID formats before insert/update. Provides detailed error messages for debugging.';

-- ============================================================================
-- STEP 3: Recreate all triggers
-- ============================================================================

-- Drop existing triggers
DROP TRIGGER IF EXISTS friendships_user_reference_check ON friendships;
DROP TRIGGER IF EXISTS game_sessions_user_reference_check ON game_sessions;
DROP TRIGGER IF EXISTS groups_user_reference_check ON groups;
DROP TRIGGER IF EXISTS learn_sessions_user_reference_check ON learn_sessions;
DROP TRIGGER IF EXISTS quizzes_user_reference_check ON quizzes;
DROP TRIGGER IF EXISTS reports_user_reference_check ON reports;

-- Recreate triggers
CREATE TRIGGER friendships_user_reference_check
    BEFORE INSERT OR UPDATE ON friendships
    FOR EACH ROW 
    EXECUTE FUNCTION check_user_references_and_xid();

CREATE TRIGGER game_sessions_user_reference_check
    BEFORE INSERT OR UPDATE ON game_sessions
    FOR EACH ROW 
    EXECUTE FUNCTION check_user_references_and_xid();

CREATE TRIGGER groups_user_reference_check
    BEFORE INSERT OR UPDATE ON groups
    FOR EACH ROW 
    EXECUTE FUNCTION check_user_references_and_xid();

CREATE TRIGGER learn_sessions_user_reference_check
    BEFORE INSERT OR UPDATE ON learn_sessions
    FOR EACH ROW 
    EXECUTE FUNCTION check_user_references_and_xid();

CREATE TRIGGER quizzes_user_reference_check
    BEFORE INSERT OR UPDATE ON quizzes
    FOR EACH ROW 
    EXECUTE FUNCTION check_user_references_and_xid();

CREATE TRIGGER reports_user_reference_check
    BEFORE INSERT OR UPDATE ON reports
    FOR EACH ROW 
    EXECUTE FUNCTION check_user_references_and_xid();

-- ============================================================================
-- STEP 4: Add foreign key constraints for proper referential integrity
-- ============================================================================

-- These are TEXT to TEXT foreign keys (XID to XID)
-- They provide proper database-level referential integrity

-- friendships table
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'friendships_requester_id_fkey'
        AND table_name = 'friendships'
    ) THEN
        ALTER TABLE friendships 
            ADD CONSTRAINT friendships_requester_id_fkey 
            FOREIGN KEY (requester_id) REFERENCES profiles(id) ON DELETE CASCADE;
    END IF;
    
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'friendships_addressee_id_fkey'
        AND table_name = 'friendships'
    ) THEN
        ALTER TABLE friendships 
            ADD CONSTRAINT friendships_addressee_id_fkey 
            FOREIGN KEY (addressee_id) REFERENCES profiles(id) ON DELETE CASCADE;
    END IF;
END $$;

-- game_sessions table
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'game_sessions_host_id_fkey'
        AND table_name = 'game_sessions'
    ) THEN
        ALTER TABLE game_sessions 
            ADD CONSTRAINT game_sessions_host_id_fkey 
            FOREIGN KEY (host_id) REFERENCES profiles(id) ON DELETE CASCADE;
    END IF;
END $$;

-- groups table
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'groups_creator_id_fkey'
        AND table_name = 'groups'
    ) THEN
        ALTER TABLE groups 
            ADD CONSTRAINT groups_creator_id_fkey 
            FOREIGN KEY (creator_id) REFERENCES profiles(id) ON DELETE CASCADE;
    END IF;
END $$;

-- learn_sessions table (THIS IS THE KEY FIX!)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'learn_sessions_user_id_fkey'
        AND table_name = 'learn_sessions'
    ) THEN
        ALTER TABLE learn_sessions 
            ADD CONSTRAINT learn_sessions_user_id_fkey 
            FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
        RAISE NOTICE '✅ Created foreign key: learn_sessions.user_id -> profiles.id';
    ELSE
        RAISE NOTICE '✓ Foreign key already exists: learn_sessions.user_id -> profiles.id';
    END IF;
END $$;

-- quizzes table
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'quizzes_creator_id_fkey'
        AND table_name = 'quizzes'
    ) THEN
        ALTER TABLE quizzes 
            ADD CONSTRAINT quizzes_creator_id_fkey 
            FOREIGN KEY (creator_id) REFERENCES profiles(id) ON DELETE CASCADE;
    END IF;
END $$;

COMMIT;

-- ============================================================================
-- VERIFICATION & TESTING
-- ============================================================================

-- Test the functions
SELECT 
    '✅ Migration 09 completed successfully' as status,
    'validate_user_reference and check_user_references_and_xid recreated' as changes,
    'All triggers recreated with improved error messages' as additional_info;

-- Display function signatures
SELECT 
    routine_name, 
    routine_type,
    data_type as return_type
FROM information_schema.routines
WHERE routine_schema = 'public'
    AND routine_name IN ('validate_user_reference', 'check_user_references_and_xid', 'validate_xid_format')
ORDER BY routine_name;

-- Display triggers
SELECT 
    trigger_name,
    event_object_table as table_name,
    action_timing,
    event_manipulation as event
FROM information_schema.triggers
WHERE trigger_schema = 'public'
    AND trigger_name LIKE '%user_reference_check'
ORDER BY event_object_table;

-- Display foreign key constraints
SELECT 
    tc.table_name,
    tc.constraint_name,
    kcu.column_name,
    ccu.table_name AS foreign_table_name,
    ccu.column_name AS foreign_column_name
FROM information_schema.table_constraints AS tc 
JOIN information_schema.key_column_usage AS kcu
    ON tc.constraint_name = kcu.constraint_name
    AND tc.table_schema = kcu.table_schema
JOIN information_schema.constraint_column_usage AS ccu
    ON ccu.constraint_name = tc.constraint_name
    AND ccu.table_schema = tc.table_schema
WHERE tc.constraint_type = 'FOREIGN KEY'
    AND tc.table_schema = 'public'
    AND tc.table_name IN ('friendships', 'game_sessions', 'groups', 'learn_sessions', 'quizzes', 'reports')
ORDER BY tc.table_name, tc.constraint_name;


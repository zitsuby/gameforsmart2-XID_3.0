-- ============================================================================
-- Migration: Fix Validation Functions for XID System
-- Description: Fix validate_user_reference and related functions to work with
--              the new dual ID system (XID for internal IDs, UUID for auth references)
-- Issue: Functions still expect UUID but now receive XID for creator_id
-- ============================================================================

BEGIN;

-- Step 1: Update validate_user_reference to handle XID references correctly
-- This function should validate that an XID exists in profiles.id (not auth_user_id)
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

-- Step 2: Create a separate function for validating UUID references to auth.users
CREATE OR REPLACE FUNCTION validate_auth_user_reference(auth_user_id_text TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
BEGIN
    IF auth_user_id_text IS NULL THEN
        RETURN TRUE; -- NULL is allowed for nullable columns
    END IF;
    
    -- Check if the TEXT value can be cast to UUID and exists in profiles.auth_user_id
    BEGIN
        RETURN EXISTS (
            SELECT 1 FROM profiles 
            WHERE auth_user_id = auth_user_id_text::UUID
        );
    EXCEPTION WHEN invalid_text_representation THEN
        RETURN FALSE; -- Invalid UUID format
    END;
END;
$$;

-- Step 3: Update check_user_references_and_xid trigger function
-- This function needs to understand which columns are XID vs UUID references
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
        IF NOT validate_user_reference(NEW.host_id) THEN
            RAISE EXCEPTION 'Invalid host_id: user does not exist';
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

-- Step 4: Fix ensure_creator_as_owner function for XID system
-- This function was using creator_id as UUID but now it should be XID
CREATE OR REPLACE FUNCTION ensure_creator_as_owner()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    creator_username TEXT;
    creator_member JSONB;
    existing_members JSONB;
    creator_auth_id UUID;
BEGIN
    -- Only process if this is a new group creation
    IF TG_OP = 'INSERT' THEN
        -- Get creator's auth_user_id and username from profiles table using XID
        SELECT auth_user_id, username 
        INTO creator_auth_id, creator_username
        FROM profiles 
        WHERE id = NEW.creator_id;  -- creator_id is now XID
        
        -- Fallback if not found (shouldn't happen with proper validation)
        IF creator_username IS NULL OR creator_auth_id IS NULL THEN
            RAISE EXCEPTION 'Creator profile not found for XID: %', NEW.creator_id;
        END IF;
        
        -- Create creator member object using UUID for JSONB (auth reference)
        creator_member := jsonb_build_object(
            'user_id', creator_auth_id,  -- Store UUID in JSONB for auth.users reference
            'username', creator_username,
            'role', 'owner'
        );
        
        -- Check if members array exists and if creator is already in it
        existing_members := COALESCE(NEW.members, '[]'::jsonb);
        
        -- Check if creator is already in members array (by UUID)
        IF NOT EXISTS (
            SELECT 1
            FROM jsonb_array_elements(existing_members) as member
            WHERE (member->>'user_id')::UUID = creator_auth_id
        ) THEN
            -- Add creator as owner to members array
            NEW.members := existing_members || jsonb_build_array(creator_member);
            
            RAISE NOTICE 'Added creator % (XID: %) as owner to group %', creator_username, NEW.creator_id, NEW.name;
        ELSE
            RAISE NOTICE 'Creator % already exists in members for group %', creator_username, NEW.name;
        END IF;
        
        -- Ensure settings JSONB exists with default values if not provided (simplified structure)
        IF NEW.settings IS NULL THEN
            NEW.settings := jsonb_build_object(
                'members_can_invite', false,
                'admins_approval', true, -- Default to requiring approval for new groups
                'is_public', false, -- Default to private groups
                'max_members', '50' -- Default to 50 members
            );
            
            RAISE NOTICE 'Added default settings to group %', NEW.name;
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$;

-- Step 5: Verification queries (user should check these results)
DO $$
DECLARE
    test_result BOOLEAN;
    test_xid TEXT := '01mdpvgg001000000gnn'; -- Example XID
    test_uuid TEXT := '5c874efe-b0fe-4553-911a-264095ce94b7'; -- Example UUID
BEGIN
    -- Test XID validation
    RAISE NOTICE 'Testing validation functions...';
    
    -- Test if our example XID exists
    SELECT EXISTS(SELECT 1 FROM profiles WHERE id = test_xid) INTO test_result;
    RAISE NOTICE 'Example XID % exists in profiles.id: %', test_xid, test_result;
    
    -- Test if our example UUID exists
    SELECT EXISTS(SELECT 1 FROM profiles WHERE auth_user_id = test_uuid::UUID) INTO test_result;
    RAISE NOTICE 'Example UUID % exists in profiles.auth_user_id: %', test_uuid, test_result;
    
    RAISE NOTICE 'Validation functions have been updated for XID system.';
    RAISE NOTICE 'Please test quiz creation now!';
END $$;

COMMIT;

-- ============================================================================
-- INSTRUCTIONS FOR USER:
-- 1. Run this migration script in your Supabase SQL editor
-- 2. Check the output messages for validation results
-- 3. Test quiz creation from the frontend
-- 4. If errors persist, check that profiles.id contains XID values
-- ============================================================================
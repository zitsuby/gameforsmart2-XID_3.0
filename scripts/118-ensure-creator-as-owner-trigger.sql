-- ==========================================
-- Ensure Creator as Owner & Default Settings
-- ==========================================
-- This trigger ensures that when a new group is created:
-- 1. The creator is automatically added to the members JSONB as owner
-- 2. Default settings JSONB is added if not provided

-- Function to ensure creator is added as owner and default settings are set
CREATE OR REPLACE FUNCTION ensure_creator_as_owner()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    creator_username TEXT;
    creator_member JSONB;
    existing_members JSONB;
BEGIN
    -- Only process if this is a new group creation
    IF TG_OP = 'INSERT' THEN
        -- Get creator's username from profiles table
        SELECT username INTO creator_username
        FROM profiles
        WHERE id = NEW.creator_id;
        
        -- Fallback if username not found
        IF creator_username IS NULL THEN
            -- Try to get email from auth.users table
            SELECT COALESCE(
                SPLIT_PART(email, '@', 1),
                'User'
            ) INTO creator_username
            FROM auth.users
            WHERE id = NEW.creator_id;
            
            -- Final fallback
            IF creator_username IS NULL THEN
                creator_username := 'User';
            END IF;
        END IF;
        
        -- Create creator member object
        creator_member := jsonb_build_object(
            'user_id', NEW.creator_id,
            'username', creator_username,
            'role', 'owner'
        );
        
        -- Check if members array exists and if creator is already in it
        existing_members := COALESCE(NEW.members, '[]'::jsonb);
        
        -- Check if creator is already in members array
        IF NOT EXISTS (
            SELECT 1
            FROM jsonb_array_elements(existing_members) as member
            WHERE member->>'user_id' = NEW.creator_id::text
        ) THEN
            -- Add creator as owner to members array
            NEW.members := existing_members || jsonb_build_array(creator_member);
            
            RAISE NOTICE 'Added creator % as owner to group %', creator_username, NEW.name;
        ELSE
            RAISE NOTICE 'Creator % already exists in members for group %', creator_username, NEW.name;
        END IF;
        
        -- Ensure settings JSONB exists with default values if not provided
        IF NEW.settings IS NULL THEN
            NEW.settings := jsonb_build_object(
                'members_can_invite', false,
                'admins_approval', true, -- Default to requiring approval for new groups
                'members_can_edit_group_info', false,
                'is_public', false, -- Default to private groups
                'max_members', '50' -- Default to 50 members
            );
            
            RAISE NOTICE 'Added default settings to group %', NEW.name;
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$;

-- Create trigger to run before insert on groups table
DROP TRIGGER IF EXISTS trigger_ensure_creator_as_owner ON groups;

CREATE TRIGGER trigger_ensure_creator_as_owner
    BEFORE INSERT ON groups
    FOR EACH ROW
    EXECUTE FUNCTION ensure_creator_as_owner();

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION ensure_creator_as_owner() TO authenticated;
GRANT EXECUTE ON FUNCTION ensure_creator_as_owner() TO service_role;

-- Test the trigger with a sample insert (commented out for safety)
/*
-- Test trigger functionality
DO $$
DECLARE
    test_user_id UUID;
    test_group_id UUID;
BEGIN
    -- Get a test user ID (replace with actual user ID for testing)
    SELECT id INTO test_user_id
    FROM profiles
    LIMIT 1;
    
    IF test_user_id IS NOT NULL THEN
        -- Test group creation
        INSERT INTO groups (
            name,
            description,
            is_public,
            invite_code,
            max_members,
            creator_id
        ) VALUES (
            'Test Group for Trigger',
            'Testing automatic creator addition',
            true,
            'TEST' || EXTRACT(EPOCH FROM NOW())::text,
            50,
            test_user_id
        ) RETURNING id INTO test_group_id;
        
        -- Verify creator was added
        IF EXISTS (
            SELECT 1
            FROM groups
            WHERE id = test_group_id
            AND jsonb_array_length(members) > 0
            AND EXISTS (
                SELECT 1
                FROM jsonb_array_elements(members) as member
                WHERE member->>'user_id' = test_user_id::text
                AND member->>'role' = 'owner'
            )
        ) THEN
            RAISE NOTICE 'SUCCESS: Creator was automatically added as owner';
        ELSE
            RAISE NOTICE 'FAILED: Creator was not added as owner';
        END IF;
        
        -- Cleanup test group
        DELETE FROM groups WHERE id = test_group_id;
        RAISE NOTICE 'Test group cleaned up';
    ELSE
        RAISE NOTICE 'No users found for testing';
    END IF;
END;
$$;
*/

COMMENT ON FUNCTION ensure_creator_as_owner() IS 'Automatically adds group creator as owner in members JSONB and sets default settings when a new group is created';
COMMENT ON TRIGGER trigger_ensure_creator_as_owner ON groups IS 'Ensures creator is always added as owner and default settings are set when creating a new group';

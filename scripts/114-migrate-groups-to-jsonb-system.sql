-- Migration Script: Convert Groups to JSONB System
-- This script adds JSONB columns for members and join_requests to groups table
-- and migrates existing data from separate tables

BEGIN;

-- Add JSONB columns if they don't exist
DO $$ 
BEGIN
    -- Add members column if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'groups' AND column_name = 'members'
    ) THEN
        ALTER TABLE public.groups ADD COLUMN members JSONB DEFAULT '[]'::jsonb;
        RAISE NOTICE 'Added members JSONB column to groups table';
    END IF;
    
    -- Add join_requests column if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'groups' AND column_name = 'join_requests'
    ) THEN
        ALTER TABLE public.groups ADD COLUMN join_requests JSONB DEFAULT '[]'::jsonb;
        RAISE NOTICE 'Added join_requests JSONB column to groups table';
    END IF;
    
    -- Add settings column if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'groups' AND column_name = 'settings'
    ) THEN
        ALTER TABLE public.groups ADD COLUMN settings JSONB DEFAULT '{
            "members_can_send_messages": true,
            "members_can_edit_group_info": false,
            "members_can_add_members": false,
            "admins_must_approve_members": false,
            "disappearing_messages": false,
            "disappearing_timer": null
        }'::jsonb;
        RAISE NOTICE 'Added settings JSONB column to groups table';
    END IF;
END $$;

-- Function to migrate group_members data to groups.members JSONB
CREATE OR REPLACE FUNCTION migrate_group_members_to_jsonb()
RETURNS void AS $$
DECLARE
    group_record RECORD;
    member_record RECORD;
    members_array JSONB;
BEGIN
    -- Check if group_members table exists
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'group_members') THEN
        RAISE NOTICE 'Migrating data from group_members table to groups.members JSONB...';
        
        -- Loop through each group
        FOR group_record IN 
            SELECT DISTINCT g.id, g.creator_id
            FROM groups g
        LOOP
            members_array := '[]'::jsonb;
            
            -- Get all members for this group
            FOR member_record IN
                SELECT 
                    gm.user_id,
                    gm.role,
                    gm.joined_at,
                    p.username,
                    p.fullname,
                    p.avatar_url
                FROM group_members gm
                LEFT JOIN profiles p ON p.id = gm.user_id
                WHERE gm.group_id = group_record.id
            LOOP
                -- Determine final role (creator should be owner)
                DECLARE
                    final_role TEXT := member_record.role;
                BEGIN
                    IF member_record.user_id = group_record.creator_id THEN
                        final_role := 'owner';
                    END IF;
                    
                    -- Add member to array
                    members_array := members_array || jsonb_build_object(
                        'id', gen_random_uuid(),
                        'user_id', member_record.user_id,
                        'username', COALESCE(member_record.username, 'Unknown User'),
                        'fullname', COALESCE(member_record.fullname, member_record.username, 'Unknown User'),
                        'avatar_url', member_record.avatar_url,
                        'role', final_role,
                        'joined_at', COALESCE(member_record.joined_at, NOW())
                    );
                END;
            END LOOP;
            
            -- Update group with members data
            UPDATE groups 
            SET members = members_array 
            WHERE id = group_record.id;
            
            RAISE NOTICE 'Migrated % members for group %', jsonb_array_length(members_array), group_record.id;
        END LOOP;
        
        RAISE NOTICE 'Group members migration completed';
    ELSE
        RAISE NOTICE 'group_members table does not exist, skipping migration';
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Function to migrate group_join_requests data to groups.join_requests JSONB
CREATE OR REPLACE FUNCTION migrate_join_requests_to_jsonb()
RETURNS void AS $$
DECLARE
    group_record RECORD;
    request_record RECORD;
    requests_array JSONB;
BEGIN
    -- Check if group_join_requests table exists
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'group_join_requests') THEN
        RAISE NOTICE 'Migrating data from group_join_requests table to groups.join_requests JSONB...';
        
        -- Loop through each group
        FOR group_record IN 
            SELECT DISTINCT g.id
            FROM groups g
        LOOP
            requests_array := '[]'::jsonb;
            
            -- Get all join requests for this group
            FOR request_record IN
                SELECT 
                    gjr.id as request_id,
                    gjr.user_id,
                    gjr.status,
                    gjr.created_at,
                    p.username,
                    p.fullname,
                    p.avatar_url
                FROM group_join_requests gjr
                LEFT JOIN profiles p ON p.id = gjr.user_id
                WHERE gjr.group_id = group_record.id
                AND gjr.status IN ('pending', 'approved', 'rejected')
            LOOP
                -- Add request to array
                requests_array := requests_array || jsonb_build_object(
                    'id', COALESCE(request_record.request_id::text, gen_random_uuid()::text),
                    'user_id', request_record.user_id,
                    'username', COALESCE(request_record.username, 'Unknown User'),
                    'fullname', COALESCE(request_record.fullname, request_record.username, 'Unknown User'),
                    'avatar_url', request_record.avatar_url,
                    'status', request_record.status,
                    'requested_at', COALESCE(request_record.created_at, NOW()),
                    'processed_at', CASE 
                        WHEN request_record.status = 'pending' THEN NULL 
                        ELSE NOW() 
                    END,
                    'processed_by', CASE 
                        WHEN request_record.status = 'pending' THEN NULL 
                        ELSE NULL -- We don't have this data in old table
                    END
                );
            END LOOP;
            
            -- Update group with join requests data only if there are requests
            IF jsonb_array_length(requests_array) > 0 THEN
                UPDATE groups 
                SET join_requests = requests_array 
                WHERE id = group_record.id;
                
                RAISE NOTICE 'Migrated % join requests for group %', jsonb_array_length(requests_array), group_record.id;
            END IF;
        END LOOP;
        
        RAISE NOTICE 'Join requests migration completed';
    ELSE
        RAISE NOTICE 'group_join_requests table does not exist, skipping migration';
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Function to ensure group creators are in members JSONB
CREATE OR REPLACE FUNCTION ensure_creators_in_members()
RETURNS void AS $$
DECLARE
    group_record RECORD;
    creator_profile RECORD;
    members_array JSONB;
    has_creator BOOLEAN;
BEGIN
    RAISE NOTICE 'Ensuring all group creators are in members JSONB...';
    
    FOR group_record IN 
        SELECT id, creator_id, members
        FROM groups 
        WHERE creator_id IS NOT NULL
    LOOP
        members_array := COALESCE(group_record.members, '[]'::jsonb);
        
        -- Check if creator is already in members
        has_creator := FALSE;
        
        FOR i IN 0..jsonb_array_length(members_array) - 1 LOOP
            IF (members_array->i->>'user_id')::uuid = group_record.creator_id THEN
                has_creator := TRUE;
                EXIT;
            END IF;
        END LOOP;
        
        -- If creator not found, add them
        IF NOT has_creator THEN
            -- Get creator profile info
            SELECT username, fullname, avatar_url 
            INTO creator_profile
            FROM profiles 
            WHERE id = group_record.creator_id;
            
            -- Add creator to members array
            members_array := members_array || jsonb_build_object(
                'id', gen_random_uuid(),
                'user_id', group_record.creator_id,
                'username', COALESCE(creator_profile.username, 'Group Creator'),
                'fullname', COALESCE(creator_profile.fullname, creator_profile.username, 'Group Creator'),
                'avatar_url', creator_profile.avatar_url,
                'role', 'owner',
                'joined_at', NOW()
            );
            
            -- Update group
            UPDATE groups 
            SET members = members_array 
            WHERE id = group_record.id;
            
            RAISE NOTICE 'Added creator to members for group %', group_record.id;
        END IF;
    END LOOP;
    
    RAISE NOTICE 'Creator membership check completed';
END;
$$ LANGUAGE plpgsql;

-- Execute migrations
SELECT migrate_group_members_to_jsonb();
SELECT migrate_join_requests_to_jsonb();
SELECT ensure_creators_in_members();

-- Clean up migration functions
DROP FUNCTION IF EXISTS migrate_group_members_to_jsonb();
DROP FUNCTION IF EXISTS migrate_join_requests_to_jsonb();
DROP FUNCTION IF EXISTS ensure_creators_in_members();

-- Create indexes on JSONB columns for better performance
CREATE INDEX IF NOT EXISTS idx_groups_members_user_id 
ON groups USING GIN ((members));

CREATE INDEX IF NOT EXISTS idx_groups_join_requests_status 
ON groups USING GIN ((join_requests));

-- Add helpful comments
COMMENT ON COLUMN groups.members IS 'JSONB array of group members with user_id, username, fullname, avatar_url, role, joined_at';
COMMENT ON COLUMN groups.join_requests IS 'JSONB array of join requests with id, user_id, username, fullname, avatar_url, status, requested_at, processed_at, processed_by';

RAISE NOTICE 'Groups JSONB migration completed successfully!';
RAISE NOTICE 'You can now safely drop the old group_members and group_join_requests tables if desired.';

COMMIT;


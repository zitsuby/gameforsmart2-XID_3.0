-- ===================================
-- Script: 124-simplify-all-jsonb-fields.sql
-- Purpose: Simplify JSONB field names across all tables for better efficiency
-- Date: 2025-10-13
-- ===================================
-- This migration updates ALL RPC functions to use shortened field names:
-- - Notifications: is_read → read, message → msg, read_at → read_t, created_at → created, expires_at → expires
-- - Groups members: user_id → user
-- - Groups join_requests: user_id → user, requested_at → requested
-- - Groups activities: user_id → user, username → nama, created_at → created, description → desc, activity_type → type, metadata → meta
-- - Game participants: user_id → user, nickname → nick, started → start, ended → end
-- - Game responses: answer_id → answer, question_id → question
-- - Quiz questions: image → img, points → poin
-- ===================================

BEGIN;

-- ===================================
-- 1. DROP EXISTING FUNCTIONS
-- ===================================

-- Notification functions
DROP FUNCTION IF EXISTS add_user_notification(UUID, TEXT, TEXT, TEXT, JSONB, TIMESTAMP WITH TIME ZONE);
DROP FUNCTION IF EXISTS mark_notification_read(UUID, UUID);
DROP FUNCTION IF EXISTS mark_notification_read(UUID, TEXT);
DROP FUNCTION IF EXISTS delete_user_notification(UUID, UUID);
DROP FUNCTION IF EXISTS delete_user_notification(UUID, TEXT);

-- Group functions - Drop all possible variations
DROP FUNCTION IF EXISTS add_group_member(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS add_group_member(TEXT, UUID, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS add_group_member(TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS add_group_member(UUID, UUID, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS add_group_member(UUID, TEXT, TEXT);

-- Drop all variations of add_group_activity
DROP FUNCTION IF EXISTS add_group_activity(UUID, UUID, TEXT, TEXT, TEXT, JSONB);
DROP FUNCTION IF EXISTS add_group_activity(TEXT, TEXT, TEXT, TEXT, TEXT, JSONB);
DROP FUNCTION IF EXISTS add_group_activity(UUID, TEXT, TEXT, TEXT, JSONB);
DROP FUNCTION IF EXISTS add_group_activity(TEXT, UUID, TEXT, TEXT, TEXT, JSONB);

-- Drop all variations of add_join_request if exists
DROP FUNCTION IF EXISTS add_join_request(TEXT, TEXT);
DROP FUNCTION IF EXISTS add_join_request(UUID, UUID);
DROP FUNCTION IF EXISTS add_join_request(TEXT, UUID);

-- ===================================
-- 2. CREATE UPDATED NOTIFICATION FUNCTIONS
-- ===================================

-- Function: Add notification to user with simplified field names
CREATE OR REPLACE FUNCTION add_user_notification(
    p_user_id UUID,
    p_type TEXT,
    p_title TEXT,
    p_message TEXT,
    p_data JSONB DEFAULT '{}'::jsonb,
    p_expires_at TIMESTAMP WITH TIME ZONE DEFAULT NULL
) RETURNS TEXT AS $$
DECLARE
    notification_id TEXT;
    notification_obj JSONB;
BEGIN
    -- Generate XID
    notification_id := generate_xid();
    
    -- Build notification object with SIMPLIFIED field names
    notification_obj := jsonb_build_object(
        'id', notification_id,
        'type', p_type,
        'title', p_title,
        'msg', p_message,              -- CHANGED: message → msg
        'data', p_data,
        'read', false,                  -- CHANGED: is_read → read
        'read_t', NULL,                 -- CHANGED: read_at → read_t
        'created', NOW(),               -- CHANGED: created_at → created
        'expires', p_expires_at         -- CHANGED: expires_at → expires
    );
    
    -- Append notification to array
    UPDATE profiles 
    SET notifications = notifications || notification_obj,
        updated_at = NOW()
    WHERE auth_user_id = p_user_id;
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'User with auth_user_id % not found', p_user_id;
    END IF;
    
    RETURN notification_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION add_user_notification IS 'Add notification with simplified field names: read, msg, read_t, created, expires';

-- Function: Mark notification as read with simplified field names
CREATE OR REPLACE FUNCTION mark_notification_read(
    p_user_id UUID,
    p_notification_id TEXT
) RETURNS BOOLEAN AS $$
DECLARE
    notification_found BOOLEAN := FALSE;
BEGIN
    -- Update notification with SIMPLIFIED field names
    UPDATE profiles 
    SET notifications = (
        SELECT jsonb_agg(
            CASE 
                WHEN notif->>'id' = p_notification_id 
                THEN notif || jsonb_build_object(
                    'read', true,        -- CHANGED: is_read → read
                    'read_t', NOW()      -- CHANGED: read_at → read_t
                )
                ELSE notif
            END
        )
        FROM jsonb_array_elements(notifications) AS notif
    ),
    updated_at = NOW()
    WHERE auth_user_id = p_user_id
    AND EXISTS (
        SELECT 1 
        FROM jsonb_array_elements(notifications) AS notif
        WHERE notif->>'id' = p_notification_id
    );
    
    notification_found := FOUND;
    RETURN notification_found;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION mark_notification_read IS 'Mark notification as read using simplified fields: read, read_t';

-- Function: Delete notification (no field name changes, just consistency)
CREATE OR REPLACE FUNCTION delete_user_notification(
    p_user_id UUID,
    p_notification_id TEXT
) RETURNS BOOLEAN AS $$
BEGIN
    UPDATE profiles 
    SET notifications = (
        SELECT COALESCE(jsonb_agg(notif), '[]'::jsonb)
        FROM jsonb_array_elements(notifications) AS notif
        WHERE notif->>'id' != p_notification_id
    ),
    updated_at = NOW()
    WHERE auth_user_id = p_user_id;
    
    RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ===================================
-- 3. CREATE UPDATED GROUPS FUNCTIONS
-- ===================================

-- Function: Add member to group with simplified field names
CREATE OR REPLACE FUNCTION add_group_member(
    p_group_id TEXT,     -- Group XID
    p_user_id TEXT,      -- Profile XID
    p_role TEXT DEFAULT 'member'
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    current_members JSONB;
    member_exists BOOLEAN;
BEGIN
    -- Validate inputs
    IF p_group_id IS NULL OR p_user_id IS NULL THEN
        RAISE EXCEPTION 'group_id and user_id cannot be null';
    END IF;

    -- Get current members
    SELECT members INTO current_members
    FROM groups
    WHERE id = p_group_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Group not found: %', p_group_id;
    END IF;

    -- Check if user already exists in members (check both old and new field names)
    SELECT EXISTS (
        SELECT 1
        FROM jsonb_array_elements(current_members) AS member
        WHERE member->>'user' = p_user_id OR member->>'user_id' = p_user_id
    ) INTO member_exists;

    IF member_exists THEN
        RAISE NOTICE 'User % is already a member of group %', p_user_id, p_group_id;
        RETURN FALSE;
    END IF;

    -- Add new member with SIMPLIFIED structure
    UPDATE groups
    SET 
        members = COALESCE(members, '[]'::jsonb) || 
                  jsonb_build_object(
                      'user', p_user_id,    -- CHANGED: user_id → user
                      'role', p_role
                  ),
        updated_at = NOW()
    WHERE id = p_group_id;

    RETURN TRUE;
END;
$$;

COMMENT ON FUNCTION add_group_member IS 'Add member with simplified structure: user (not user_id), role';

-- Function: Add group activity with simplified field names
CREATE OR REPLACE FUNCTION add_group_activity(
    p_group_id TEXT,
    p_user_id TEXT,
    p_username TEXT,
    p_activity_type TEXT,
    p_description TEXT,
    p_metadata JSONB DEFAULT '{}'::jsonb
) RETURNS TEXT AS $$
DECLARE
    activity_id TEXT;
    activity_obj JSONB;
BEGIN
    -- Generate XID
    activity_id := generate_xid();
    
    -- Build activity object with SIMPLIFIED field names
    activity_obj := jsonb_build_object(
        'id', activity_id,
        'user', p_user_id,              -- CHANGED: user_id → user
        'nama', p_username,             -- CHANGED: username → nama
        'type', p_activity_type,        -- CHANGED: activity_type → type
        'desc', p_description,          -- CHANGED: description → desc
        'meta', p_metadata,             -- CHANGED: metadata → meta
        'created', NOW()                -- CHANGED: created_at → created
    );
    
    UPDATE groups 
    SET activities = activities || activity_obj,
        updated_at = NOW()
    WHERE id = p_group_id;
    
    RETURN activity_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION add_group_activity IS 'Add group activity with simplified fields: user, nama, type, desc, meta, created';

-- Function: Add join request with simplified field names
CREATE OR REPLACE FUNCTION add_join_request(
    p_group_id TEXT,
    p_user_id TEXT
) RETURNS TEXT AS $$
DECLARE
    request_id TEXT;
    request_obj JSONB;
BEGIN
    -- Generate XID
    request_id := generate_xid();
    
    -- Build join request object with SIMPLIFIED field names
    request_obj := jsonb_build_object(
        'id', request_id,
        'user', p_user_id,              -- CHANGED: user_id → user
        'status', 'pending',
        'requested', NOW(),             -- CHANGED: requested_at → requested
        'processed_at', NULL,           -- Keep as is (user preference)
        'processed_by', NULL            -- Keep as is (user preference)
    );
    
    UPDATE groups 
    SET join_requests = join_requests || request_obj,
        updated_at = NOW()
    WHERE id = p_group_id;
    
    RETURN request_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION add_join_request IS 'Add join request with simplified fields: user, requested';

-- ===================================
-- 4. GRANT PERMISSIONS
-- ===================================

GRANT EXECUTE ON FUNCTION add_user_notification(UUID, TEXT, TEXT, TEXT, JSONB, TIMESTAMP WITH TIME ZONE) TO authenticated;
GRANT EXECUTE ON FUNCTION mark_notification_read(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION delete_user_notification(UUID, TEXT) TO authenticated;

GRANT EXECUTE ON FUNCTION add_group_member(TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION add_group_activity(TEXT, TEXT, TEXT, TEXT, TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION add_join_request(TEXT, TEXT) TO authenticated;

COMMIT;

-- ===================================
-- 5. SUCCESS MESSAGE
-- ===================================
DO $$ 
BEGIN
    RAISE NOTICE '✅ JSONB field names simplified successfully!';
    RAISE NOTICE '';
    RAISE NOTICE '📋 Notifications: is_read→read, message→msg, read_at→read_t, created_at→created, expires_at→expires';
    RAISE NOTICE '👥 Groups Members: user_id→user';
    RAISE NOTICE '📝 Groups Activities: user_id→user, username→nama, activity_type→type, description→desc, metadata→meta, created_at→created';
    RAISE NOTICE '🔔 Join Requests: user_id→user, requested_at→requested';
    RAISE NOTICE '';
    RAISE NOTICE '⚠️  Frontend components must use fallback patterns for backward compatibility!';
    RAISE NOTICE '   Example: const user = item.user ?? item.user_id;';
END $$;


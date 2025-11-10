-- ===================================
-- Script: 122-fix-notifications-use-xid.sql
-- Update notification RPC functions to use XID instead of UUID
-- ===================================

BEGIN;

-- ===================================
-- 1. DROP EXISTING FUNCTIONS
-- ===================================

DROP FUNCTION IF EXISTS add_user_notification(UUID, TEXT, TEXT, TEXT, JSONB, TIMESTAMP WITH TIME ZONE);
DROP FUNCTION IF EXISTS mark_notification_read(UUID, UUID);
DROP FUNCTION IF EXISTS mark_notification_read(UUID, TEXT);
DROP FUNCTION IF EXISTS delete_user_notification(UUID, UUID);
DROP FUNCTION IF EXISTS delete_user_notification(UUID, TEXT);

-- ===================================
-- 2. CREATE UPDATED RPC FUNCTIONS WITH XID
-- ===================================

-- Function: Add notification to user (now returns XID as TEXT)
CREATE FUNCTION add_user_notification(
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
    -- Generate XID instead of UUID
    notification_id := generate_xid();
    
    notification_obj := jsonb_build_object(
        'id', notification_id,
        'type', p_type,
        'title', p_title,
        'message', p_message,
        'data', p_data,
        'is_read', false,
        'read_at', NULL,
        'created_at', NOW(),
        'expires_at', p_expires_at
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

-- Function: Mark notification as read (now accepts XID as TEXT)
CREATE FUNCTION mark_notification_read(
    p_user_id UUID,
    p_notification_id TEXT
) RETURNS BOOLEAN AS $$
DECLARE
    notification_found BOOLEAN := FALSE;
BEGIN
    -- Update notification to mark as read
    UPDATE profiles 
    SET notifications = (
        SELECT jsonb_agg(
            CASE 
                WHEN notif->>'id' = p_notification_id 
                THEN notif || jsonb_build_object('is_read', true, 'read_at', NOW())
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

-- Function: Delete notification (now accepts XID as TEXT)
CREATE FUNCTION delete_user_notification(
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
-- 3. GRANT PERMISSIONS
-- ===================================

GRANT EXECUTE ON FUNCTION add_user_notification(UUID, TEXT, TEXT, TEXT, JSONB, TIMESTAMP WITH TIME ZONE) TO authenticated;
GRANT EXECUTE ON FUNCTION mark_notification_read(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION delete_user_notification(UUID, TEXT) TO authenticated;

COMMIT;

-- ===================================
-- 4. SUCCESS MESSAGE
-- ===================================
DO $$ 
BEGIN
    RAISE NOTICE '✅ Notification functions updated to use XID!';
    RAISE NOTICE '📋 Notification IDs now use XID format (TEXT) instead of UUID';
    RAISE NOTICE '🔧 Updated functions: add_user_notification, mark_notification_read, delete_user_notification';
END $$;


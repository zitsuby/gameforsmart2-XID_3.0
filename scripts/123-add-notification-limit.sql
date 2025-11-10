-- ===================================
-- Script: 123-add-notification-limit.sql
-- Menambahkan limit 15 notifikasi per user
-- Notifikasi terlama akan otomatis terhapus saat ada notifikasi baru
-- ===================================

BEGIN;

-- ===================================
-- 1. DROP EXISTING FUNCTION
-- ===================================

DROP FUNCTION IF EXISTS add_user_notification(UUID, TEXT, TEXT, TEXT, JSONB, TIMESTAMP WITH TIME ZONE);

-- ===================================
-- 2. CREATE UPDATED FUNCTION WITH LIMIT
-- ===================================

-- Function: Add notification to user with limit (15 notifications max)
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
    current_notifications JSONB;
    notification_count INTEGER;
    max_notifications INTEGER := 15;  -- Limit maksimal 15 notifikasi
BEGIN
    -- Generate XID instead of UUID
    notification_id := generate_xid();
    
    -- Build notification object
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
    
    -- Get current notifications
    SELECT notifications INTO current_notifications
    FROM profiles 
    WHERE auth_user_id = p_user_id;
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'User with auth_user_id % not found', p_user_id;
    END IF;
    
    -- Get current notification count
    notification_count := jsonb_array_length(COALESCE(current_notifications, '[]'::jsonb));
    
    -- If we have 15 or more notifications, remove the oldest one(s)
    IF notification_count >= max_notifications THEN
        -- Keep only the most recent (max_notifications - 1) notifications
        -- Then add the new one
        UPDATE profiles 
        SET notifications = (
            SELECT jsonb_agg(notif ORDER BY (notif->>'created_at')::TIMESTAMP WITH TIME ZONE DESC)
            FROM (
                SELECT notif
                FROM jsonb_array_elements(notifications) AS notif
                ORDER BY (notif->>'created_at')::TIMESTAMP WITH TIME ZONE DESC
                LIMIT (max_notifications - 1)
            ) AS recent_notifs
        ) || notification_obj,
        updated_at = NOW()
        WHERE auth_user_id = p_user_id;
    ELSE
        -- Just append the new notification
        UPDATE profiles 
        SET notifications = COALESCE(notifications, '[]'::jsonb) || notification_obj,
            updated_at = NOW()
        WHERE auth_user_id = p_user_id;
    END IF;
    
    RETURN notification_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ===================================
-- 3. GRANT PERMISSIONS
-- ===================================

GRANT EXECUTE ON FUNCTION add_user_notification(UUID, TEXT, TEXT, TEXT, JSONB, TIMESTAMP WITH TIME ZONE) TO authenticated;

COMMIT;

-- ===================================
-- 4. SUCCESS MESSAGE
-- ===================================
DO $$ 
BEGIN
    RAISE NOTICE '✅ Notification limit added successfully!';
    RAISE NOTICE '📊 Maximum notifications per user: 15';
    RAISE NOTICE '🗑️ Oldest notifications will be automatically removed when limit is reached';
    RAISE NOTICE '📝 New notifications are always added at the end of the array';
END $$;


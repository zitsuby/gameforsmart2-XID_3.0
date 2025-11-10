-- ===================================
-- Script: 121-add-notifications-jsonb-to-profiles-fixed.sql
-- Menambahkan kolom notifications JSONB ke tabel profiles
-- dan RPC functions untuk manage notifications
-- ===================================

BEGIN;

-- ===================================
-- 1. ADD NOTIFICATIONS COLUMN TO PROFILES
-- ===================================

-- Add notifications column if not exists
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'profiles' 
        AND column_name = 'notifications'
    ) THEN
        ALTER TABLE public.profiles 
        ADD COLUMN notifications JSONB DEFAULT '[]'::jsonb;
        
        RAISE NOTICE 'Column notifications added to profiles table';
    ELSE
        RAISE NOTICE 'Column notifications already exists in profiles table';
    END IF;
END $$;

-- Add index for notifications JSONB for better performance
CREATE INDEX IF NOT EXISTS idx_profiles_notifications_gin 
ON public.profiles USING GIN (notifications);

COMMENT ON COLUMN public.profiles.notifications IS 
'Array of notifications stored as JSONB. Format: [{"id": "uuid", "type": "text", "title": "text", "message": "text", "data": {}, "is_read": boolean, "read_at": "timestamp", "created_at": "timestamp", "expires_at": "timestamp"}]';

-- ===================================
-- 2. DROP EXISTING FUNCTIONS (IF ANY)
-- ===================================

DROP FUNCTION IF EXISTS add_user_notification(UUID, TEXT, TEXT, TEXT, JSONB, TIMESTAMP WITH TIME ZONE);
DROP FUNCTION IF EXISTS add_user_notification(UUID, TEXT, TEXT, TEXT, JSONB);
DROP FUNCTION IF EXISTS add_user_notification(UUID, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS mark_notification_read(UUID, UUID);
DROP FUNCTION IF EXISTS delete_user_notification(UUID, UUID);
DROP FUNCTION IF EXISTS get_user_notifications(UUID, TEXT, BOOLEAN, INTEGER);
DROP FUNCTION IF EXISTS get_user_notifications(UUID, TEXT);
DROP FUNCTION IF EXISTS get_user_notifications(UUID);
DROP FUNCTION IF EXISTS mark_all_notifications_read(UUID);
DROP FUNCTION IF EXISTS cleanup_expired_notifications();
DROP FUNCTION IF EXISTS get_unread_notification_count(UUID);

-- ===================================
-- 3. CREATE RPC FUNCTIONS FOR NOTIFICATIONS
-- ===================================

-- Function: Add notification to user
CREATE FUNCTION add_user_notification(
    p_user_id UUID,
    p_type TEXT,
    p_title TEXT,
    p_message TEXT,
    p_data JSONB DEFAULT '{}'::jsonb,
    p_expires_at TIMESTAMP WITH TIME ZONE DEFAULT NULL
) RETURNS UUID AS $$
DECLARE
    notification_id UUID;
    notification_obj JSONB;
BEGIN
    notification_id := gen_random_uuid();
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

-- Function: Mark notification as read
CREATE FUNCTION mark_notification_read(
    p_user_id UUID,
    p_notification_id UUID
) RETURNS BOOLEAN AS $$
DECLARE
    notification_found BOOLEAN := FALSE;
BEGIN
    -- Update notification to mark as read
    UPDATE profiles 
    SET notifications = (
        SELECT jsonb_agg(
            CASE 
                WHEN (notif->>'id')::UUID = p_notification_id 
                THEN notif || jsonb_build_object('is_read', true, 'read_at', NOW())
                ELSE notif
            END
        )
        FROM jsonb_array_elements(notifications) AS notif
    ),
    updated_at = NOW()
    WHERE id = p_user_id
    AND EXISTS (
        SELECT 1 
        FROM jsonb_array_elements(notifications) AS notif
        WHERE (notif->>'id')::UUID = p_notification_id
    );
    
    notification_found := FOUND;
    RETURN notification_found;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function: Delete notification
CREATE FUNCTION delete_user_notification(
    p_user_id UUID,
    p_notification_id UUID
) RETURNS BOOLEAN AS $$
BEGIN
    UPDATE profiles 
    SET notifications = (
        SELECT COALESCE(jsonb_agg(notif), '[]'::jsonb)
        FROM jsonb_array_elements(notifications) AS notif
        WHERE (notif->>'id')::UUID != p_notification_id
    ),
    updated_at = NOW()
    WHERE id = p_user_id;
    
    RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function: Get user notifications (with filters)
CREATE FUNCTION get_user_notifications(
    p_user_id UUID,
    p_type TEXT DEFAULT NULL,
    p_unread_only BOOLEAN DEFAULT FALSE,
    p_limit INTEGER DEFAULT 50
) RETURNS TABLE (
    id UUID,
    type TEXT,
    title TEXT,
    message TEXT,
    data JSONB,
    is_read BOOLEAN,
    read_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE,
    expires_at TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        (notif->>'id')::UUID as id,
        notif->>'type' as type,
        notif->>'title' as title,
        notif->>'message' as message,
        (notif->'data')::JSONB as data,
        (notif->>'is_read')::BOOLEAN as is_read,
        (notif->>'read_at')::TIMESTAMP WITH TIME ZONE as read_at,
        (notif->>'created_at')::TIMESTAMP WITH TIME ZONE as created_at,
        (notif->>'expires_at')::TIMESTAMP WITH TIME ZONE as expires_at
    FROM profiles p,
         jsonb_array_elements(p.notifications) AS notif
    WHERE p.id = p_user_id
    AND (p_type IS NULL OR notif->>'type' = p_type)
    AND (NOT p_unread_only OR (notif->>'is_read')::BOOLEAN = false)
    AND ((notif->>'expires_at')::TIMESTAMP WITH TIME ZONE IS NULL 
         OR (notif->>'expires_at')::TIMESTAMP WITH TIME ZONE > NOW())
    ORDER BY (notif->>'created_at')::TIMESTAMP WITH TIME ZONE DESC
    LIMIT p_limit;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function: Mark all notifications as read
CREATE FUNCTION mark_all_notifications_read(
    p_user_id UUID
) RETURNS INTEGER AS $$
DECLARE
    updated_count INTEGER;
BEGIN
    UPDATE profiles 
    SET notifications = (
        SELECT COALESCE(
            jsonb_agg(
                notif || jsonb_build_object('is_read', true, 'read_at', NOW())
            ),
            '[]'::jsonb
        )
        FROM jsonb_array_elements(notifications) AS notif
    ),
    updated_at = NOW()
    WHERE id = p_user_id;
    
    GET DIAGNOSTICS updated_count = ROW_COUNT;
    RETURN updated_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function: Clean up expired notifications
CREATE FUNCTION cleanup_expired_notifications()
RETURNS INTEGER AS $$
DECLARE
    cleaned_count INTEGER := 0;
BEGIN
    UPDATE profiles 
    SET notifications = (
        SELECT COALESCE(jsonb_agg(notif), '[]'::jsonb)
        FROM jsonb_array_elements(notifications) AS notif
        WHERE (notif->>'expires_at')::TIMESTAMP WITH TIME ZONE IS NULL
           OR (notif->>'expires_at')::TIMESTAMP WITH TIME ZONE > NOW()
    ),
    updated_at = NOW()
    WHERE EXISTS (
        SELECT 1
        FROM jsonb_array_elements(notifications) AS notif
        WHERE (notif->>'expires_at')::TIMESTAMP WITH TIME ZONE IS NOT NULL
        AND (notif->>'expires_at')::TIMESTAMP WITH TIME ZONE < NOW()
    );
    
    GET DIAGNOSTICS cleaned_count = ROW_COUNT;
    RETURN cleaned_count;
END;
$$ LANGUAGE plpgsql;

-- Function: Get unread notification count
CREATE FUNCTION get_unread_notification_count(
    p_user_id UUID
) RETURNS INTEGER AS $$
DECLARE
    unread_count INTEGER;
BEGIN
    SELECT COUNT(*)::INTEGER INTO unread_count
    FROM profiles p,
         jsonb_array_elements(p.notifications) AS notif
    WHERE p.id = p_user_id
    AND (notif->>'is_read')::BOOLEAN = false
    AND ((notif->>'expires_at')::TIMESTAMP WITH TIME ZONE IS NULL 
         OR (notif->>'expires_at')::TIMESTAMP WITH TIME ZONE > NOW());
    
    RETURN COALESCE(unread_count, 0);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ===================================
-- 4. GRANT PERMISSIONS
-- ===================================

-- Grant execute permissions to authenticated users
GRANT EXECUTE ON FUNCTION add_user_notification(UUID, TEXT, TEXT, TEXT, JSONB, TIMESTAMP WITH TIME ZONE) TO authenticated;
GRANT EXECUTE ON FUNCTION mark_notification_read(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION delete_user_notification(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_user_notifications(UUID, TEXT, BOOLEAN, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION mark_all_notifications_read(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_unread_notification_count(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION cleanup_expired_notifications() TO service_role;

COMMIT;

-- ===================================
-- 5. SUCCESS MESSAGE
-- ===================================
DO $$ 
BEGIN
    RAISE NOTICE '✅ Notifications JSONB system successfully installed!';
    RAISE NOTICE '📋 Column: profiles.notifications (JSONB array)';
    RAISE NOTICE '🔧 Functions created: 7 RPC functions';
    RAISE NOTICE '📝 Ready to use for invite notifications!';
END $$;


-- ===================================
-- Script: cleanup_game_invite_notifications.sql
-- Menghapus notifikasi game invite ketika session berakhir
-- ===================================

BEGIN;

-- ===================================
-- 1. CREATE FUNCTION TO CLEANUP GAME INVITE NOTIFICATIONS
-- ===================================

-- Function: Delete game invite notifications when session ends
CREATE OR REPLACE FUNCTION cleanup_game_invite_notifications_on_session_end()
RETURNS TRIGGER AS $$
BEGIN
    -- Jika status session berubah menjadi 'ended' atau 'completed'
    IF (NEW.status IN ('ended', 'completed') AND OLD.status NOT IN ('ended', 'completed')) THEN
        -- Hapus notifikasi game_invite yang terkait dengan session ini
        UPDATE profiles 
        SET notifications = (
            SELECT COALESCE(jsonb_agg(notif), '[]'::jsonb)
            FROM jsonb_array_elements(notifications) AS notif
            WHERE NOT (
                notif->>'type' = 'game_invite' 
                AND (notif->'data'->>'session_id')::TEXT = NEW.id::TEXT
            )
        ),
        updated_at = NOW()
        WHERE EXISTS (
            SELECT 1
            FROM jsonb_array_elements(notifications) AS notif
            WHERE notif->>'type' = 'game_invite' 
            AND (notif->'data'->>'session_id')::TEXT = NEW.id::TEXT
        );
        
        RAISE NOTICE 'Cleaned up game invite notifications for session: %', NEW.id;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ===================================
-- 2. CREATE TRIGGER ON GAME_SESSIONS
-- ===================================

-- Drop existing trigger if exists
DROP TRIGGER IF EXISTS trigger_cleanup_game_invite_on_session_end ON game_sessions;

-- Create trigger to cleanup notifications when session ends
CREATE TRIGGER trigger_cleanup_game_invite_on_session_end
    AFTER UPDATE ON game_sessions
    FOR EACH ROW
    WHEN (NEW.status IN ('ended', 'completed') AND OLD.status NOT IN ('ended', 'completed'))
    EXECUTE FUNCTION cleanup_game_invite_notifications_on_session_end();

-- ===================================
-- 3. CREATE MANUAL CLEANUP FUNCTION
-- ===================================

-- Function: Manual cleanup for specific session
CREATE OR REPLACE FUNCTION cleanup_game_invite_for_session(
    p_session_id UUID
) RETURNS INTEGER AS $$
DECLARE
    cleaned_count INTEGER := 0;
BEGIN
    UPDATE profiles 
    SET notifications = (
        SELECT COALESCE(jsonb_agg(notif), '[]'::jsonb)
        FROM jsonb_array_elements(notifications) AS notif
        WHERE NOT (
            notif->>'type' = 'game_invite' 
            AND (notif->'data'->>'session_id')::TEXT = p_session_id::TEXT
        )
    ),
    updated_at = NOW()
    WHERE EXISTS (
        SELECT 1
        FROM jsonb_array_elements(notifications) AS notif
        WHERE notif->>'type' = 'game_invite' 
        AND (notif->'data'->>'session_id')::TEXT = p_session_id::TEXT
    );
    
    GET DIAGNOSTICS cleaned_count = ROW_COUNT;
    RETURN cleaned_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ===================================
-- 4. CREATE CLEANUP FUNCTION FOR EXPIRED SESSIONS
-- ===================================

-- Function: Cleanup notifications for all ended/expired sessions
CREATE OR REPLACE FUNCTION cleanup_all_ended_session_notifications()
RETURNS INTEGER AS $$
DECLARE
    cleaned_count INTEGER := 0;
    session_ids TEXT[];
BEGIN
    -- Get all ended session IDs
    SELECT ARRAY_AGG(id::TEXT) INTO session_ids
    FROM game_sessions
    WHERE status IN ('ended', 'completed');
    
    -- Cleanup notifications for all ended sessions
    UPDATE profiles 
    SET notifications = (
        SELECT COALESCE(jsonb_agg(notif), '[]'::jsonb)
        FROM jsonb_array_elements(notifications) AS notif
        WHERE NOT (
            notif->>'type' = 'game_invite' 
            AND (notif->'data'->>'session_id')::TEXT = ANY(session_ids)
        )
    ),
    updated_at = NOW()
    WHERE EXISTS (
        SELECT 1
        FROM jsonb_array_elements(notifications) AS notif
        WHERE notif->>'type' = 'game_invite' 
        AND (notif->'data'->>'session_id')::TEXT = ANY(session_ids)
    );
    
    GET DIAGNOSTICS cleaned_count = ROW_COUNT;
    RETURN cleaned_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ===================================
-- 5. GRANT PERMISSIONS
-- ===================================

GRANT EXECUTE ON FUNCTION cleanup_game_invite_for_session(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION cleanup_all_ended_session_notifications() TO service_role;
GRANT EXECUTE ON FUNCTION cleanup_game_invite_notifications_on_session_end() TO authenticated;

-- ===================================
-- 6. CREATE INDEX FOR PERFORMANCE
-- ===================================

-- Index untuk mempercepat query pada game_sessions.status
CREATE INDEX IF NOT EXISTS idx_game_sessions_status 
ON game_sessions(status) 
WHERE status IN ('ended', 'completed');

-- ===================================
-- 7. CLEANUP EXISTING ENDED SESSION NOTIFICATIONS
-- ===================================

-- Clean up existing notifications for ended sessions
DO $$ 
DECLARE
    cleaned_count INTEGER;
BEGIN
    SELECT cleanup_all_ended_session_notifications() INTO cleaned_count;
    RAISE NOTICE 'Initial cleanup: Removed % notifications for ended sessions', cleaned_count;
END $$;

COMMIT;

-- ===================================
-- 8. SUCCESS MESSAGE
-- ===================================
DO $$ 
BEGIN
    RAISE NOTICE '✅ Game invite notification cleanup system installed!';
    RAISE NOTICE '🔧 Trigger: Auto-cleanup on session end';
    RAISE NOTICE '🗑️  Manual cleanup function: cleanup_game_invite_for_session(session_id)';
    RAISE NOTICE '🧹 Batch cleanup function: cleanup_all_ended_session_notifications()';
    RAISE NOTICE '📝 Notifications will be automatically deleted when game session ends';
END $$;


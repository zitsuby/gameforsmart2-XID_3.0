-- ===================================
-- Script: update_game_notification_lifecycle.sql
-- Update lifecycle notifikasi game invitation dengan status tracking dan delayed deletion
-- ===================================

BEGIN;

-- ===================================
-- 1. DROP OLD TRIGGER AND FUNCTION
-- ===================================

-- Drop trigger lama yang langsung delete
DROP TRIGGER IF EXISTS trigger_cleanup_game_invite_on_session_end ON game_sessions;
DROP TRIGGER IF EXISTS trigger_update_game_invite_on_status_change ON game_sessions;

-- Drop function lama
DROP FUNCTION IF EXISTS cleanup_game_invite_notifications_on_session_end();
DROP FUNCTION IF EXISTS update_game_invite_on_status_change();

-- ===================================
-- 2. CREATE NEW FUNCTION TO UPDATE NOTIFICATION STATUS
-- ===================================

-- Function: Update game invite notifications with status and scheduled deletion
CREATE OR REPLACE FUNCTION update_game_invite_on_status_change()
RETURNS TRIGGER AS $$
BEGIN
    -- Ketika countdown dimulai: update game_status menjadi 'started'
    IF (OLD.countdown_started_at IS NULL AND NEW.countdown_started_at IS NOT NULL) THEN
        UPDATE profiles 
        SET notifications = (
            SELECT jsonb_agg(
                CASE 
                    WHEN notif->>'type' IN ('game_invitation', 'game_invite', 'group_quiz_invitation')
                         AND (notif->'data'->>'session_id')::TEXT = NEW.id::TEXT
                    THEN jsonb_set(notif, '{data,game_status}', '"started"')
                    ELSE notif
                END
            )
            FROM jsonb_array_elements(notifications) AS notif
        ),
        updated_at = NOW()
        WHERE EXISTS (
            SELECT 1
            FROM jsonb_array_elements(notifications) AS notif
            WHERE notif->>'type' IN ('game_invitation', 'game_invite', 'group_quiz_invitation')
            AND (notif->'data'->>'session_id')::TEXT = NEW.id::TEXT
        );
        
        RAISE NOTICE 'Updated game invite notifications to "started" status (countdown began) for session: %', NEW.id;
    END IF;
    
    -- Ketika game ended/completed: update game_status menjadi 'ended' + set scheduled_deletion_at
    IF (NEW.status IN ('ended', 'completed') AND OLD.status NOT IN ('ended', 'completed')) THEN
        UPDATE profiles 
        SET notifications = (
            SELECT jsonb_agg(
                CASE 
                    WHEN notif->>'type' IN ('game_invitation', 'game_invite', 'group_quiz_invitation')
                         AND (notif->'data'->>'session_id')::TEXT = NEW.id::TEXT
                    THEN jsonb_set(
                        jsonb_set(notif, '{data,game_status}', '"ended"'),
                        '{scheduled_deletion_at}', 
                        to_jsonb((NOW() + INTERVAL '1 hour')::TEXT)
                    )
                    ELSE notif
                END
            )
            FROM jsonb_array_elements(notifications) AS notif
        ),
        updated_at = NOW()
        WHERE EXISTS (
            SELECT 1
            FROM jsonb_array_elements(notifications) AS notif
            WHERE notif->>'type' IN ('game_invitation', 'game_invite', 'group_quiz_invitation')
            AND (notif->'data'->>'session_id')::TEXT = NEW.id::TEXT
        );
        
        RAISE NOTICE 'Updated game invite notifications to "ended" status with 1-hour deletion schedule for session: %', NEW.id;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ===================================
-- 3. CREATE NEW TRIGGER ON GAME_SESSIONS
-- ===================================

-- Drop old trigger if exists
DROP TRIGGER IF EXISTS trigger_update_game_invite_on_status_change ON game_sessions;

-- Create trigger untuk update notification status
CREATE TRIGGER trigger_update_game_invite_on_status_change
    AFTER UPDATE ON game_sessions
    FOR EACH ROW
    WHEN (
        (OLD.countdown_started_at IS NULL AND NEW.countdown_started_at IS NOT NULL) OR
        (NEW.status IN ('ended', 'completed') AND OLD.status NOT IN ('ended', 'completed'))
    )
    EXECUTE FUNCTION update_game_invite_on_status_change();

-- ===================================
-- 4. CREATE FUNCTION TO CLEANUP EXPIRED NOTIFICATIONS
-- ===================================

-- Function: Cleanup notifications yang sudah scheduled_deletion_at lewat
CREATE OR REPLACE FUNCTION cleanup_expired_game_notifications()
RETURNS INTEGER AS $$
DECLARE
    cleaned_count INTEGER := 0;
BEGIN
    UPDATE profiles 
    SET notifications = (
        SELECT COALESCE(jsonb_agg(notif), '[]'::jsonb)
        FROM jsonb_array_elements(notifications) AS notif
        WHERE NOT (
            notif->>'type' IN ('game_invitation', 'game_invite', 'group_quiz_invitation')
            AND (notif->>'scheduled_deletion_at')::TIMESTAMPTZ < NOW()
        )
    ),
    updated_at = NOW()
    WHERE EXISTS (
        SELECT 1
        FROM jsonb_array_elements(notifications) AS notif
        WHERE notif->>'type' IN ('game_invitation', 'game_invite', 'group_quiz_invitation')
        AND (notif->>'scheduled_deletion_at')::TIMESTAMPTZ < NOW()
    );
    
    GET DIAGNOSTICS cleaned_count = ROW_COUNT;
    
    RAISE NOTICE 'Cleaned up % profiles with expired game invite notifications', cleaned_count;
    RETURN cleaned_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ===================================
-- 5. UPDATE EXISTING CLEANUP FUNCTIONS
-- ===================================

-- Update manual cleanup function untuk specific session (tetap support immediate deletion jika diperlukan)
CREATE OR REPLACE FUNCTION cleanup_game_invite_for_session(
    p_session_id TEXT,
    p_immediate BOOLEAN DEFAULT FALSE
) RETURNS INTEGER AS $$
DECLARE
    cleaned_count INTEGER := 0;
BEGIN
    IF p_immediate THEN
        -- Immediate deletion (hard delete)
        UPDATE profiles 
        SET notifications = (
            SELECT COALESCE(jsonb_agg(notif), '[]'::jsonb)
            FROM jsonb_array_elements(notifications) AS notif
            WHERE NOT (
                notif->>'type' IN ('game_invitation', 'game_invite', 'group_quiz_invitation')
                AND (notif->'data'->>'session_id')::TEXT = p_session_id
            )
        ),
        updated_at = NOW()
        WHERE EXISTS (
            SELECT 1
            FROM jsonb_array_elements(notifications) AS notif
            WHERE notif->>'type' IN ('game_invitation', 'game_invite', 'group_quiz_invitation')
            AND (notif->'data'->>'session_id')::TEXT = p_session_id
        );
    ELSE
        -- Scheduled deletion (set scheduled_deletion_at)
        UPDATE profiles 
        SET notifications = (
            SELECT jsonb_agg(
                CASE 
                    WHEN notif->>'type' IN ('game_invitation', 'game_invite', 'group_quiz_invitation')
                         AND (notif->'data'->>'session_id')::TEXT = p_session_id
                    THEN jsonb_set(
                        jsonb_set(notif, '{data,game_status}', '"ended"'),
                        '{scheduled_deletion_at}', 
                        to_jsonb((NOW() + INTERVAL '1 hour')::TEXT)
                    )
                    ELSE notif
                END
            )
            FROM jsonb_array_elements(notifications) AS notif
        ),
        updated_at = NOW()
        WHERE EXISTS (
            SELECT 1
            FROM jsonb_array_elements(notifications) AS notif
            WHERE notif->>'type' IN ('game_invitation', 'game_invite', 'group_quiz_invitation')
            AND (notif->'data'->>'session_id')::TEXT = p_session_id
        );
    END IF;
    
    GET DIAGNOSTICS cleaned_count = ROW_COUNT;
    RETURN cleaned_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ===================================
-- 6. GRANT PERMISSIONS
-- ===================================

GRANT EXECUTE ON FUNCTION update_game_invite_on_status_change() TO authenticated;
GRANT EXECUTE ON FUNCTION cleanup_expired_game_notifications() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION cleanup_game_invite_for_session(TEXT, BOOLEAN) TO authenticated, service_role;

-- ===================================
-- 7. CREATE INDEX FOR PERFORMANCE
-- ===================================

-- Index untuk mempercepat query pada game_sessions.status
CREATE INDEX IF NOT EXISTS idx_game_sessions_status_active_ended 
ON game_sessions(status) 
WHERE status IN ('active', 'ended', 'completed');

-- ===================================
-- 8. MIGRATE EXISTING NOTIFICATIONS
-- ===================================

-- Update existing game invitations dengan default game_status
DO $$ 
BEGIN
    UPDATE profiles 
    SET notifications = (
        SELECT jsonb_agg(
            CASE 
                WHEN notif->>'type' IN ('game_invitation', 'game_invite', 'group_quiz_invitation')
                     AND notif->'data'->>'game_status' IS NULL
                THEN jsonb_set(notif, '{data,game_status}', '"pending"')
                ELSE notif
            END
        )
        FROM jsonb_array_elements(notifications) AS notif
    )
    WHERE EXISTS (
        SELECT 1
        FROM jsonb_array_elements(notifications) AS notif
        WHERE notif->>'type' IN ('game_invitation', 'game_invite', 'group_quiz_invitation')
        AND notif->'data'->>'game_status' IS NULL
    );
    
    RAISE NOTICE 'Migrated existing game invitation notifications with default "pending" status';
END $$;

COMMIT;

-- ===================================
-- 9. SUCCESS MESSAGE
-- ===================================
DO $$ 
BEGIN
    RAISE NOTICE '✅ Game invite notification lifecycle system updated!';
    RAISE NOTICE '🔧 New Trigger: update_game_invite_on_status_change';
    RAISE NOTICE '📊 Status tracking: pending → started → ended';
    RAISE NOTICE '⏰ Delayed deletion: 1 hour after game ends';
    RAISE NOTICE '🗑️  Cleanup function: cleanup_expired_game_notifications()';
    RAISE NOTICE '📝 Notifications will show status badges and auto-delete after 1 hour';
END $$;



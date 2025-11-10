-- ===================================
-- Script: update_game_notification_finished_status.sql
-- Update notification system to handle 'finished' game status
-- ===================================

BEGIN;

-- ===================================
-- 1. DROP OLD TRIGGER AND FUNCTION
-- ===================================

-- Drop existing trigger
DROP TRIGGER IF EXISTS trigger_update_game_invite_on_status_change ON game_sessions;

-- Drop existing function
DROP FUNCTION IF EXISTS update_game_invite_on_status_change();

-- ===================================
-- 2. CREATE UPDATED FUNCTION TO HANDLE 'FINISHED' STATUS
-- ===================================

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
    
    -- Ketika game ended/completed/finished: update game_status menjadi 'finished' + set scheduled_deletion_at
    IF (NEW.status IN ('ended', 'completed', 'finished') AND OLD.status NOT IN ('ended', 'completed', 'finished')) THEN
        UPDATE profiles 
        SET notifications = (
            SELECT jsonb_agg(
                CASE 
                    WHEN notif->>'type' IN ('game_invitation', 'game_invite', 'group_quiz_invitation')
                         AND (notif->'data'->>'session_id')::TEXT = NEW.id::TEXT
                    THEN jsonb_set(
                        jsonb_set(notif, '{data,game_status}', '"finished"'),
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
        
        RAISE NOTICE 'Updated game invite notifications to "finished" status with 1-hour deletion schedule for session: %', NEW.id;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ===================================
-- 3. CREATE NEW TRIGGER ON GAME_SESSIONS
-- ===================================

-- Create trigger untuk update notification status
CREATE TRIGGER trigger_update_game_invite_on_status_change
    AFTER UPDATE ON game_sessions
    FOR EACH ROW
    WHEN (
        (OLD.countdown_started_at IS NULL AND NEW.countdown_started_at IS NOT NULL) OR
        (NEW.status IN ('ended', 'completed', 'finished') AND OLD.status NOT IN ('ended', 'completed', 'finished'))
    )
    EXECUTE FUNCTION update_game_invite_on_status_change();

-- ===================================
-- 4. UPDATE EXISTING CLEANUP FUNCTIONS
-- ===================================

-- Update cleanup function to handle 'finished' status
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
        -- Scheduled deletion (set scheduled_deletion_at with 'finished' status)
        UPDATE profiles 
        SET notifications = (
            SELECT jsonb_agg(
                CASE 
                    WHEN notif->>'type' IN ('game_invitation', 'game_invite', 'group_quiz_invitation')
                         AND (notif->'data'->>'session_id')::TEXT = p_session_id
                    THEN jsonb_set(
                        jsonb_set(notif, '{data,game_status}', '"finished"'),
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
-- 5. GRANT PERMISSIONS
-- ===================================

GRANT EXECUTE ON FUNCTION update_game_invite_on_status_change() TO authenticated;
GRANT EXECUTE ON FUNCTION cleanup_game_invite_for_session(TEXT, BOOLEAN) TO authenticated, service_role;

-- ===================================
-- 6. UPDATE EXISTING NOTIFICATIONS
-- ===================================

-- Update existing 'ended' notifications to 'finished'
DO $$ 
BEGIN
    UPDATE profiles 
    SET notifications = (
        SELECT jsonb_agg(
            CASE 
                WHEN notif->>'type' IN ('game_invitation', 'game_invite', 'group_quiz_invitation')
                     AND notif->'data'->>'game_status' = 'ended'
                THEN jsonb_set(notif, '{data,game_status}', '"finished"')
                ELSE notif
            END
        )
        FROM jsonb_array_elements(notifications) AS notif
    )
    WHERE EXISTS (
        SELECT 1
        FROM jsonb_array_elements(notifications) AS notif
        WHERE notif->>'type' IN ('game_invitation', 'game_invite', 'group_quiz_invitation')
        AND notif->'data'->>'game_status' = 'ended'
    );
    
    RAISE NOTICE 'Updated existing "ended" notifications to "finished" status';
END $$;

COMMIT;

-- ===================================
-- 7. SUCCESS MESSAGE
-- ===================================
DO $$ 
BEGIN
    RAISE NOTICE '✅ Game notification system updated to handle "finished" status!';
    RAISE NOTICE '🎮 Status flow: pending → started → finished';
    RAISE NOTICE '⏰ Notifications show "Game finished" when game ends';
    RAISE NOTICE '🗑️ Auto-delete after 1 hour from finished time';
END $$;

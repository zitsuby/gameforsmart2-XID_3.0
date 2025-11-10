-- ===================================
-- Script: drop_old_triggers.sql
-- Drop existing triggers and functions before running the main migration
-- Run this FIRST if you get "already exists" errors
-- ===================================

-- Drop all existing triggers
DROP TRIGGER IF EXISTS trigger_cleanup_game_invite_on_session_end ON game_sessions;
DROP TRIGGER IF EXISTS trigger_update_game_invite_on_status_change ON game_sessions;

-- Drop all existing functions
DROP FUNCTION IF EXISTS cleanup_game_invite_notifications_on_session_end();
DROP FUNCTION IF EXISTS update_game_invite_on_status_change();
DROP FUNCTION IF EXISTS cleanup_expired_game_notifications();
DROP FUNCTION IF EXISTS cleanup_game_invite_for_session(TEXT, BOOLEAN);
DROP FUNCTION IF EXISTS cleanup_game_invite_for_session(UUID);
DROP FUNCTION IF EXISTS cleanup_all_ended_session_notifications();

-- Success message
DO $$ 
BEGIN
    RAISE NOTICE '✅ All old triggers and functions dropped successfully';
    RAISE NOTICE '📝 Now you can run: update_game_notification_lifecycle.sql';
END $$;


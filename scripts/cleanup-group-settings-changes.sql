-- Script Cleanup: Remove All Group Settings Changes
-- This script removes all changes made for group settings and notification system

-- Drop all functions that were added for group settings and notifications
DROP FUNCTION IF EXISTS public.update_member_role(UUID, TEXT);
DROP FUNCTION IF EXISTS public.kick_group_member(UUID);
DROP FUNCTION IF EXISTS public.has_group_permission(UUID, TEXT);
DROP FUNCTION IF EXISTS public.mark_notification_read(UUID);
DROP FUNCTION IF EXISTS public.mark_all_notifications_read();
DROP FUNCTION IF EXISTS public.get_unread_notification_count();
DROP FUNCTION IF EXISTS public.cleanup_old_notifications();
DROP FUNCTION IF EXISTS public.accept_group_invitation(UUID);
DROP FUNCTION IF EXISTS public.decline_group_invitation(UUID);
DROP FUNCTION IF EXISTS public.test_notifications_table();

-- Drop tables that were added
DROP TABLE IF EXISTS public.group_join_requests CASCADE;
DROP TABLE IF EXISTS public.group_settings_permissions CASCADE;

-- Remove columns that were added to groups table
ALTER TABLE public.groups DROP COLUMN IF EXISTS cover_url;
ALTER TABLE public.groups DROP COLUMN IF EXISTS allow_member_invite;
ALTER TABLE public.groups DROP COLUMN IF EXISTS require_approval;

-- Reset group_members role constraint to original
ALTER TABLE public.group_members DROP CONSTRAINT IF EXISTS group_members_role_check;
ALTER TABLE public.group_members ADD CONSTRAINT group_members_role_check 
CHECK (role IN ('admin', 'moderator', 'member'));

-- Remove added columns from user_notifications table
ALTER TABLE public.user_notifications DROP COLUMN IF EXISTS is_read;
ALTER TABLE public.user_notifications DROP COLUMN IF EXISTS metadata;
ALTER TABLE public.user_notifications DROP COLUMN IF EXISTS expires_at;

-- Reset user_notifications type constraint to original
ALTER TABLE public.user_notifications DROP CONSTRAINT IF EXISTS user_notifications_type_check;

-- Drop indexes that were added
DROP INDEX IF EXISTS idx_group_join_requests_group_id;
DROP INDEX IF EXISTS idx_group_join_requests_user_id;
DROP INDEX IF EXISTS idx_group_join_requests_status;
DROP INDEX IF EXISTS idx_group_settings_permissions_group_id;
DROP INDEX IF EXISTS idx_group_settings_permissions_user_id;
DROP INDEX IF EXISTS idx_user_notifications_is_read;
DROP INDEX IF EXISTS idx_user_notifications_metadata;

-- Drop RLS policies that were added
DROP POLICY IF EXISTS "Group members can view join requests" ON public.group_join_requests;
DROP POLICY IF EXISTS "Users can create join requests" ON public.group_join_requests;
DROP POLICY IF EXISTS "Admins can update join requests" ON public.group_join_requests;
DROP POLICY IF EXISTS "Group owners can manage permissions" ON public.group_settings_permissions;
DROP POLICY IF EXISTS "Users can view their own permissions" ON public.group_settings_permissions;
DROP POLICY IF EXISTS "System can create notifications" ON public.user_notifications;
DROP POLICY IF EXISTS "Users can delete their own notifications" ON public.user_notifications;

-- Recreate original RLS policies for user_notifications if they were modified
DROP POLICY IF EXISTS "Users can view their own notifications" ON public.user_notifications;
DROP POLICY IF EXISTS "Users can update their own notifications" ON public.user_notifications;
DROP POLICY IF EXISTS "API can insert notifications" ON public.user_notifications;

CREATE POLICY "Users can view their own notifications" ON public.user_notifications
    FOR SELECT
    USING (user_id = auth.uid());

CREATE POLICY "Users can update their own notifications" ON public.user_notifications
    FOR UPDATE
    USING (user_id = auth.uid());

CREATE POLICY "API can insert notifications" ON public.user_notifications
    FOR INSERT
    WITH CHECK (true);

-- Reset group members who were changed to 'owner' back to 'admin'
UPDATE public.group_members 
SET role = 'admin' 
WHERE role = 'owner' 
AND user_id IN (
  SELECT creator_id FROM public.groups WHERE groups.id = group_members.group_id
);

-- Verification queries to check cleanup
SELECT 'Checking groups table columns...' as status;
SELECT column_name FROM information_schema.columns 
WHERE table_name = 'groups' AND table_schema = 'public'
ORDER BY ordinal_position;

SELECT 'Checking user_notifications table columns...' as status;
SELECT column_name FROM information_schema.columns 
WHERE table_name = 'user_notifications' AND table_schema = 'public'
ORDER BY ordinal_position;

SELECT 'Checking group_members roles...' as status;
SELECT DISTINCT role FROM public.group_members;

SELECT 'Cleanup completed successfully!' as status;

COMMIT;


-- Script 36: Add User Notifications System
-- This script creates the user notifications system for group invitations

-- Create user_notifications table if it doesn't exist
CREATE TABLE IF NOT EXISTS public.user_notifications (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('group_invitation', 'group_request_approved', 'group_request_rejected', 'group_member_joined', 'group_member_left', 'system')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  metadata JSONB DEFAULT '{}',
  is_read BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  read_at TIMESTAMP WITH TIME ZONE,
  expires_at TIMESTAMP WITH TIME ZONE
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_user_notifications_user_id ON public.user_notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_user_notifications_type ON public.user_notifications(type);
CREATE INDEX IF NOT EXISTS idx_user_notifications_is_read ON public.user_notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_user_notifications_created_at ON public.user_notifications(created_at DESC);

-- Enable RLS
ALTER TABLE public.user_notifications ENABLE ROW LEVEL SECURITY;

-- RLS Policies for user_notifications
CREATE POLICY "Users can view their own notifications" ON public.user_notifications
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "System can create notifications" ON public.user_notifications
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Users can update their own notifications" ON public.user_notifications
  FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "Users can delete their own notifications" ON public.user_notifications
  FOR DELETE USING (user_id = auth.uid());

-- Function to mark notification as read
CREATE OR REPLACE FUNCTION public.mark_notification_read(
  notification_id UUID
)
RETURNS BOOLEAN AS $$
DECLARE
  current_user_id UUID;
BEGIN
  current_user_id := auth.uid();
  
  UPDATE public.user_notifications
  SET is_read = true, read_at = NOW()
  WHERE id = notification_id AND user_id = current_user_id;
  
  RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to mark all notifications as read for a user
CREATE OR REPLACE FUNCTION public.mark_all_notifications_read()
RETURNS INTEGER AS $$
DECLARE
  current_user_id UUID;
  updated_count INTEGER;
BEGIN
  current_user_id := auth.uid();
  
  UPDATE public.user_notifications
  SET is_read = true, read_at = NOW()
  WHERE user_id = current_user_id AND is_read = false;
  
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RETURN updated_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get unread notification count
CREATE OR REPLACE FUNCTION public.get_unread_notification_count()
RETURNS INTEGER AS $$
DECLARE
  current_user_id UUID;
  unread_count INTEGER;
BEGIN
  current_user_id := auth.uid();
  
  SELECT COUNT(*)::INTEGER INTO unread_count
  FROM public.user_notifications
  WHERE user_id = current_user_id AND is_read = false;
  
  RETURN COALESCE(unread_count, 0);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to clean up old notifications (optional)
CREATE OR REPLACE FUNCTION public.cleanup_old_notifications()
RETURNS INTEGER AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  -- Delete notifications older than 30 days
  DELETE FROM public.user_notifications
  WHERE created_at < NOW() - INTERVAL '30 days';
  
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to handle group invitation acceptance
CREATE OR REPLACE FUNCTION public.accept_group_invitation(
  notification_id_param UUID
)
RETURNS BOOLEAN AS $$
DECLARE
  current_user_id UUID;
  notification_data RECORD;
  group_id_param UUID;
  member_count INTEGER;
  max_members_count INTEGER;
BEGIN
  current_user_id := auth.uid();
  
  -- Get notification data
  SELECT * INTO notification_data
  FROM public.user_notifications
  WHERE id = notification_id_param 
    AND user_id = current_user_id 
    AND type = 'group_invitation'
    AND is_read = false;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid notification or already processed';
  END IF;
  
  -- Extract group_id from metadata
  group_id_param := (notification_data.metadata->>'group_id')::UUID;
  
  -- Check if user is already in the group
  IF EXISTS (
    SELECT 1 FROM public.group_members 
    WHERE user_id = current_user_id AND group_id = group_id_param
  ) THEN
    RAISE EXCEPTION 'You are already a member of this group';
  END IF;
  
  -- Check if group exists and get max members
  SELECT max_members INTO max_members_count
  FROM public.groups
  WHERE id = group_id_param AND is_active = true;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Group not found or inactive';
  END IF;
  
  -- Check if group is full
  SELECT COUNT(*) INTO member_count
  FROM public.group_members
  WHERE group_id = group_id_param;
  
  IF member_count >= max_members_count THEN
    RAISE EXCEPTION 'Group is full';
  END IF;
  
  -- Add user to group
  INSERT INTO public.group_members (
    group_id,
    user_id,
    role
  ) VALUES (
    group_id_param,
    current_user_id,
    'member'
  );
  
  -- Mark notification as read
  UPDATE public.user_notifications
  SET is_read = true, read_at = NOW()
  WHERE id = notification_id_param;
  
  -- Create notification for the inviter
  INSERT INTO public.user_notifications (
    user_id,
    type,
    title,
    message,
    metadata
  ) VALUES (
    (notification_data.metadata->>'inviter_id')::UUID,
    'group_member_joined',
    'Invitation Accepted',
    (SELECT username FROM public.profiles WHERE id = current_user_id) || ' accepted your invitation to join "' || (notification_data.metadata->>'group_name') || '"',
    jsonb_build_object(
      'group_id', group_id_param,
      'group_name', notification_data.metadata->>'group_name',
      'joiner_id', current_user_id
    )
  );
  
  RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to decline group invitation
CREATE OR REPLACE FUNCTION public.decline_group_invitation(
  notification_id_param UUID
)
RETURNS BOOLEAN AS $$
DECLARE
  current_user_id UUID;
  notification_data RECORD;
BEGIN
  current_user_id := auth.uid();
  
  -- Get notification data
  SELECT * INTO notification_data
  FROM public.user_notifications
  WHERE id = notification_id_param 
    AND user_id = current_user_id 
    AND type = 'group_invitation'
    AND is_read = false;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid notification or already processed';
  END IF;
  
  -- Mark notification as read
  UPDATE public.user_notifications
  SET is_read = true, read_at = NOW()
  WHERE id = notification_id_param;
  
  RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant permissions
GRANT ALL ON public.user_notifications TO service_role;
GRANT ALL ON public.user_notifications TO authenticated;

GRANT EXECUTE ON FUNCTION public.mark_notification_read(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_all_notifications_read() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_unread_notification_count() TO authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_old_notifications() TO authenticated;
GRANT EXECUTE ON FUNCTION public.accept_group_invitation(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.decline_group_invitation(UUID) TO authenticated;

GRANT EXECUTE ON FUNCTION public.mark_notification_read(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.mark_all_notifications_read() TO service_role;
GRANT EXECUTE ON FUNCTION public.get_unread_notification_count() TO service_role;
GRANT EXECUTE ON FUNCTION public.cleanup_old_notifications() TO service_role;
GRANT EXECUTE ON FUNCTION public.accept_group_invitation(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.decline_group_invitation(UUID) TO service_role;

COMMIT;


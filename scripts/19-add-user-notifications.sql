-- Script 19: Menambah sistem notifikasi untuk user
-- Membuat tabel untuk notifikasi real-time ketika user terkena tindakan admin

-- Create user_notifications table
CREATE TABLE IF NOT EXISTS public.user_notifications (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL, -- 'admin_action', 'system', 'report_update', etc
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  data JSONB, -- Additional data for the notification
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_user_notifications_user_id ON public.user_notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_user_notifications_type ON public.user_notifications(type);
CREATE INDEX IF NOT EXISTS idx_user_notifications_is_read ON public.user_notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_user_notifications_created_at ON public.user_notifications(created_at DESC);

-- Enable RLS
ALTER TABLE public.user_notifications ENABLE ROW LEVEL SECURITY;

-- RLS Policies for user_notifications
CREATE POLICY "Users can view their own notifications" ON public.user_notifications
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Users can update their own notifications" ON public.user_notifications
  FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "System can insert notifications" ON public.user_notifications
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Admins can view all notifications" ON public.user_notifications
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() AND (is_admin = true OR role IN ('admin', 'moderator'))
    )
  );

-- Function to create notification when admin action is performed
CREATE OR REPLACE FUNCTION public.notify_user_admin_action()
RETURNS TRIGGER AS $$
DECLARE
  target_username TEXT;
  admin_username TEXT;
  action_message TEXT;
  notification_title TEXT;
BEGIN
  -- Get target user username
  SELECT username INTO target_username 
  FROM public.profiles 
  WHERE id = NEW.target_user_id;

  -- Get admin username
  SELECT username INTO admin_username 
  FROM public.profiles 
  WHERE id = NEW.admin_id;

  -- Create appropriate message based on action type
  CASE NEW.action_type
    WHEN 'user_warn' THEN
      notification_title := 'Peringatan dari Admin';
      action_message := 'Anda mendapat peringatan dari admin ' || COALESCE(admin_username, 'sistem');
    WHEN 'user_ban' THEN
      notification_title := 'Akun Diblokir';
      action_message := 'Akun Anda telah diblokir oleh admin ' || COALESCE(admin_username, 'sistem');
    WHEN 'user_suspend' THEN
      notification_title := 'Akun Ditangguhkan';
      action_message := 'Akun Anda telah ditangguhkan oleh admin ' || COALESCE(admin_username, 'sistem');
    WHEN 'user_delete' THEN
      notification_title := 'Akun Akan Dihapus';
      action_message := 'Akun Anda akan dihapus oleh admin ' || COALESCE(admin_username, 'sistem');
    ELSE
      notification_title := 'Tindakan Admin';
      action_message := 'Admin telah melakukan tindakan pada akun Anda';
  END CASE;

  -- Insert notification for the target user
  INSERT INTO public.user_notifications (
    user_id,
    type,
    title,
    message,
    data
  ) VALUES (
    NEW.target_user_id,
    'admin_action',
    notification_title,
    action_message,
    jsonb_build_object(
      'action_type', NEW.action_type,
      'reason', COALESCE(NEW.reason, NEW.description),
      'admin_id', NEW.admin_id,
      'admin_username', admin_username,
      'admin_action_id', NEW.id
    )
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger to auto-create notifications when admin actions are inserted
DROP TRIGGER IF EXISTS trigger_notify_user_admin_action ON public.admin_actions;
CREATE TRIGGER trigger_notify_user_admin_action
  AFTER INSERT ON public.admin_actions
  FOR EACH ROW
  WHEN (NEW.target_user_id IS NOT NULL)
  EXECUTE FUNCTION public.notify_user_admin_action();

-- Function to mark notification as read
CREATE OR REPLACE FUNCTION public.mark_notification_read(notification_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  UPDATE public.user_notifications 
  SET is_read = true, updated_at = NOW()
  WHERE id = notification_id AND user_id = auth.uid();
  
  RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to mark all notifications as read for a user
CREATE OR REPLACE FUNCTION public.mark_all_notifications_read(target_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN AS $$
BEGIN
  -- Check if caller is the user or an admin
  IF target_user_id != auth.uid() AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Access denied. You can only mark your own notifications as read.';
  END IF;

  UPDATE public.user_notifications 
  SET is_read = true, updated_at = NOW()
  WHERE user_id = target_user_id AND is_read = false;
  
  RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get unread notification count
CREATE OR REPLACE FUNCTION public.get_unread_notification_count(target_user_id UUID DEFAULT auth.uid())
RETURNS INTEGER AS $$
BEGIN
  -- Check if caller is the user or an admin
  IF target_user_id != auth.uid() AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Access denied. You can only check your own notifications.';
  END IF;

  RETURN (
    SELECT COUNT(*)::INTEGER 
    FROM public.user_notifications 
    WHERE user_id = target_user_id AND is_read = false
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant permissions
GRANT ALL ON public.user_notifications TO service_role;
GRANT EXECUTE ON FUNCTION public.notify_user_admin_action() TO service_role;
GRANT EXECUTE ON FUNCTION public.mark_notification_read(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.mark_all_notifications_read(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_unread_notification_count(UUID) TO service_role;

COMMIT;

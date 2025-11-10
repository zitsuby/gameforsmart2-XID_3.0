-- Script 21: Menambah function unwarn_user untuk menghapus peringatan user
-- Melengkapi sistem admin yang sudah ada untuk memberikan kemampuan menghapus peringatan

-- Function untuk menghapus peringatan user (admin action)
CREATE OR REPLACE FUNCTION public.unwarn_user(
  target_user_id UUID,
  unwarn_reason TEXT,
  admin_user_id UUID DEFAULT auth.uid()
)
RETURNS BOOLEAN AS $$
DECLARE
  current_warnings INTEGER;
  new_threat_level TEXT;
  target_username TEXT;
BEGIN
  -- Check if caller is admin
  IF NOT public.is_admin(admin_user_id) THEN
    RAISE EXCEPTION 'Access denied. Admin privileges required.';
  END IF;

  -- Get current warnings count and username
  SELECT warnings_count, username INTO current_warnings, target_username
  FROM public.profiles 
  WHERE id = target_user_id;

  -- Check if user exists
  IF target_username IS NULL THEN
    RAISE EXCEPTION 'User not found.';
  END IF;

  -- Check if user has any warnings to remove
  IF current_warnings <= 0 THEN
    RAISE EXCEPTION 'User has no warnings to remove.';
  END IF;

  -- Calculate new threat level based on reduced warnings
  new_threat_level := CASE 
    WHEN current_warnings - 1 >= 3 THEN 'High'
    WHEN current_warnings - 1 >= 2 THEN 'Medium'
    WHEN current_warnings - 1 >= 1 THEN 'Low'
    ELSE 'Low'
  END;

  -- Update user warnings (decrease by 1)
  UPDATE public.profiles 
  SET 
    warnings_count = GREATEST(warnings_count - 1, 0),
    threat_level = new_threat_level
  WHERE id = target_user_id;

  -- Log admin action
  INSERT INTO public.admin_actions (
    admin_id,
    action_type,
    target_user_id,
    target_content_type,
    target_content_id,
    description,
    metadata,
    target_username,
    reason
  ) VALUES (
    admin_user_id,
    'user_unwarn',
    target_user_id,
    'user',
    target_user_id,
    'UNWARN action performed on user ' || target_username,
    jsonb_build_object(
      'reason', unwarn_reason,
      'target_username', target_username,
      'action_type', 'unwarn',
      'previous_warnings', current_warnings,
      'new_warnings', GREATEST(current_warnings - 1, 0),
      'new_threat_level', new_threat_level
    ),
    target_username,
    unwarn_reason
  );

  RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant permissions untuk function
GRANT EXECUTE ON FUNCTION public.unwarn_user(UUID, TEXT, UUID) TO service_role;

-- Update notification trigger to support unwarn actions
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
    WHEN 'user_unwarn' THEN
      notification_title := 'Peringatan Dihapus';
      action_message := 'Peringatan Anda telah dihapus oleh admin ' || COALESCE(admin_username, 'sistem');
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

-- Re-create trigger (it should already exist from script 19, but we're updating the function)
DROP TRIGGER IF EXISTS trigger_notify_user_admin_action ON public.admin_actions;
CREATE TRIGGER trigger_notify_user_admin_action
  AFTER INSERT ON public.admin_actions
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_user_admin_action();

COMMIT;

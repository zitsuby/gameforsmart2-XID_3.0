-- Create RPC function to create notifications
-- This function allows creating notifications for any user with service role permissions

BEGIN;

-- Create function to create notification for any user
CREATE OR REPLACE FUNCTION create_user_notification(
  target_user_id UUID,
  notification_type VARCHAR(50),
  notification_title VARCHAR(255),
  notification_message TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER -- This allows the function to run with elevated privileges
AS $$
BEGIN
  -- Insert notification for the target user
  INSERT INTO public.notifications (
    user_id,
    type,
    title,
    message,
    read,
    created_at
  ) VALUES (
    target_user_id,
    notification_type,
    notification_title,
    notification_message,
    false,
    NOW()
  );
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION create_user_notification(UUID, VARCHAR(50), VARCHAR(255), TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION create_user_notification(UUID, VARCHAR(50), VARCHAR(255), TEXT) TO service_role;

-- Create function to create notification with metadata
CREATE OR REPLACE FUNCTION create_user_notification_with_data(
  target_user_id UUID,
  notification_type VARCHAR(50),
  notification_title VARCHAR(255),
  notification_message TEXT,
  notification_data JSONB DEFAULT '{}'::jsonb
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  notification_id UUID;
BEGIN
  -- Insert notification and return the ID
  INSERT INTO public.notifications (
    user_id,
    type,
    title,
    message,
    read,
    created_at
  ) VALUES (
    target_user_id,
    notification_type,
    notification_title,
    notification_message,
    false,
    NOW()
  ) RETURNING id INTO notification_id;

  RETURN notification_id;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION create_user_notification_with_data(UUID, VARCHAR(50), VARCHAR(255), TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION create_user_notification_with_data(UUID, VARCHAR(50), VARCHAR(255), TEXT, JSONB) TO service_role;

-- Create function to get unread notification count for a user
CREATE OR REPLACE FUNCTION get_unread_notification_count(user_id_param UUID)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  unread_count INTEGER;
BEGIN
  SELECT COUNT(*)
  FROM public.notifications
  WHERE user_id = user_id_param AND read = false
  INTO unread_count;

  RETURN COALESCE(unread_count, 0);
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION get_unread_notification_count(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_unread_notification_count(UUID) TO service_role;

-- Create function to mark all notifications as read for a user
CREATE OR REPLACE FUNCTION mark_all_notifications_read(user_id_param UUID)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  updated_count INTEGER;
BEGIN
  UPDATE public.notifications
  SET read = true, updated_at = NOW()
  WHERE user_id = user_id_param AND read = false;

  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RETURN updated_count;
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION mark_all_notifications_read(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION mark_all_notifications_read(UUID) TO service_role;

-- Create function to delete old notifications (cleanup)
CREATE OR REPLACE FUNCTION cleanup_old_notifications(days_old INTEGER DEFAULT 30)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  DELETE FROM public.notifications
  WHERE created_at < NOW() - INTERVAL '1 day' * days_old;

  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$;

-- Grant execute permission (only to service_role for cleanup)
GRANT EXECUTE ON FUNCTION cleanup_old_notifications(INTEGER) TO service_role;

COMMIT;

-- Test the function (uncomment to test)
/*
SELECT create_user_notification(
  '00000000-0000-0000-0000-000000000000'::UUID, -- Replace with actual user ID
  'test',
  'Test Notification',
  'This is a test notification created by RPC function'
);
*/

RAISE NOTICE 'Notification RPC functions created successfully';
RAISE NOTICE 'Available functions:';
RAISE NOTICE '- create_user_notification(target_user_id, type, title, message)';
RAISE NOTICE '- create_user_notification_with_data(target_user_id, type, title, message, data)';
RAISE NOTICE '- get_unread_notification_count(user_id)';
RAISE NOTICE '- mark_all_notifications_read(user_id)';
RAISE NOTICE '- cleanup_old_notifications(days_old)';

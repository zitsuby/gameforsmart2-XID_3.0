-- Migration: Add notification function to bypass RLS
-- Purpose: Allow users to send notifications to other users
-- Date: 2025-10-02

-- Drop existing function if it exists
DROP FUNCTION IF EXISTS add_notification_to_user(TEXT, TEXT, TEXT, TEXT, JSONB);

-- Create function to add notification to user (bypasses RLS)
CREATE OR REPLACE FUNCTION add_notification_to_user(
  p_user_id TEXT,
  p_type TEXT,
  p_title TEXT,
  p_message TEXT,
  p_data JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER -- This allows the function to bypass RLS
SET search_path = public
AS $$
DECLARE
  v_new_notification JSONB;
  v_current_notifications JSONB;
  v_updated_notifications JSONB;
BEGIN
  -- Validate user exists
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = p_user_id) THEN
    RAISE EXCEPTION 'User with id % not found', p_user_id;
  END IF;

  -- Create new notification object
  v_new_notification := jsonb_build_object(
    'id', gen_random_uuid()::text,
    'type', p_type,
    'title', p_title,
    'message', p_message,
    'data', p_data,
    'is_read', false,
    'read_at', null,
    'created_at', now()::timestamptz,
    'expires_at', null
  );
  
  -- Get current notifications (initialize as empty array if null)
  SELECT COALESCE(notifications, '[]'::jsonb)
  INTO v_current_notifications
  FROM profiles
  WHERE id = p_user_id;
  
  -- Add new notification to the beginning of array (most recent first)
  v_updated_notifications := jsonb_build_array(v_new_notification) || v_current_notifications;
  
  -- Update profile with new notifications
  UPDATE profiles
  SET 
    notifications = v_updated_notifications,
    updated_at = now()
  WHERE id = p_user_id;
  
  -- Return the new notification
  RETURN v_new_notification;
  
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'Error adding notification to user %: %', p_user_id, SQLERRM;
    RETURN NULL;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION add_notification_to_user(TEXT, TEXT, TEXT, TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION add_notification_to_user(TEXT, TEXT, TEXT, TEXT, JSONB) TO anon;

-- Add comment for documentation
COMMENT ON FUNCTION add_notification_to_user IS 
'Add a notification to a user profile. 
Bypasses RLS to allow cross-user notifications.
Parameters:
  - p_user_id: The user ID to receive the notification
  - p_type: The type of notification (e.g., "group_invitation", "join_approved")
  - p_title: The notification title
  - p_message: The notification message
  - p_data: Additional JSONB data (optional, default: {})
Returns: The created notification object or NULL on error';

-- Test the function (commented out by default)
-- SELECT add_notification_to_user(
--   '01mdpvgg001000000s7s',
--   'test_notification',
--   'Test Title',
--   'Test message',
--   '{"test_key": "test_value"}'::jsonb
-- );


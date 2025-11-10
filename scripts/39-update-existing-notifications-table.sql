-- Script 39: Update Existing User Notifications Table
-- This script updates the existing user_notifications table to match our needs

-- Add missing columns to existing table
DO $$
BEGIN
    -- Add is_read column (mapped from read_at)
    IF NOT EXISTS (SELECT FROM information_schema.columns WHERE table_name = 'user_notifications' AND column_name = 'is_read' AND table_schema = 'public') THEN
        ALTER TABLE public.user_notifications ADD COLUMN is_read BOOLEAN DEFAULT false;
        
        -- Set is_read based on existing read_at column
        UPDATE public.user_notifications SET is_read = true WHERE read_at IS NOT NULL;
        UPDATE public.user_notifications SET is_read = false WHERE read_at IS NULL;
    END IF;
    
    -- Add metadata column (we'll keep both data and metadata for compatibility)
    IF NOT EXISTS (SELECT FROM information_schema.columns WHERE table_name = 'user_notifications' AND column_name = 'metadata' AND table_schema = 'public') THEN
        ALTER TABLE public.user_notifications ADD COLUMN metadata JSONB DEFAULT '{}';
        
        -- Copy data to metadata column
        UPDATE public.user_notifications SET metadata = COALESCE(data, '{}');
    END IF;
    
    -- Add expires_at column if needed
    IF NOT EXISTS (SELECT FROM information_schema.columns WHERE table_name = 'user_notifications' AND column_name = 'expires_at' AND table_schema = 'public') THEN
        ALTER TABLE public.user_notifications ADD COLUMN expires_at TIMESTAMP WITH TIME ZONE;
    END IF;
END $$;

-- Update type constraint to include new types
ALTER TABLE public.user_notifications DROP CONSTRAINT IF EXISTS user_notifications_type_check;
ALTER TABLE public.user_notifications ADD CONSTRAINT user_notifications_type_check 
CHECK (type IN ('group_invitation', 'group_request_approved', 'group_request_rejected', 'group_member_joined', 'group_member_left', 'system', 'group_quiz_invitation'));

-- Create additional indexes
CREATE INDEX IF NOT EXISTS idx_user_notifications_is_read ON public.user_notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_user_notifications_metadata ON public.user_notifications USING gin(metadata);

-- Drop and recreate RLS policies for consistency
DROP POLICY IF EXISTS "Users can view their own notifications" ON public.user_notifications;
DROP POLICY IF EXISTS "Users can update their own notifications" ON public.user_notifications;
DROP POLICY IF EXISTS "API can insert notifications" ON public.user_notifications;

CREATE POLICY "Users can view their own notifications" ON public.user_notifications
    FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Users can update their own notifications" ON public.user_notifications
    FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "System can insert notifications" ON public.user_notifications
    FOR INSERT WITH CHECK (true);

CREATE POLICY "Users can delete their own notifications" ON public.user_notifications
    FOR DELETE USING (user_id = auth.uid());

-- Simple function to mark notification as read
CREATE OR REPLACE FUNCTION public.mark_notification_read(notification_id UUID)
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

-- Function to accept group invitation
CREATE OR REPLACE FUNCTION public.accept_group_invitation(notification_id_param UUID)
RETURNS BOOLEAN AS $$
DECLARE
    current_user_id UUID;
    notification_data RECORD;
    group_id_param UUID;
    member_count INTEGER;
    max_members_count INTEGER;
BEGIN
    current_user_id := auth.uid();
    
    -- Get notification data (try both metadata and data columns)
    SELECT 
        *,
        COALESCE(metadata, data, '{}') as combined_data
    INTO notification_data
    FROM public.user_notifications
    WHERE id = notification_id_param 
        AND user_id = current_user_id 
        AND type = 'group_invitation'
        AND is_read = false;
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Invalid notification or already processed';
    END IF;
    
    -- Extract group_id from metadata or data
    group_id_param := (notification_data.combined_data->>'group_id')::UUID;
    
    IF group_id_param IS NULL THEN
        RAISE EXCEPTION 'Invalid notification: missing group_id';
    END IF;
    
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
    
    -- Create notification for the inviter (if inviter exists)
    IF (notification_data.combined_data->>'inviter_id') IS NOT NULL THEN
        INSERT INTO public.user_notifications (
            user_id,
            type,
            title,
            message,
            metadata,
            data
        ) VALUES (
            (notification_data.combined_data->>'inviter_id')::UUID,
            'group_member_joined',
            'Invitation Accepted',
            (SELECT username FROM public.profiles WHERE id = current_user_id) || ' accepted your invitation to join "' || (notification_data.combined_data->>'group_name') || '"',
            jsonb_build_object(
                'group_id', group_id_param,
                'group_name', notification_data.combined_data->>'group_name',
                'joiner_id', current_user_id
            ),
            jsonb_build_object(
                'group_id', group_id_param,
                'group_name', notification_data.combined_data->>'group_name',
                'joiner_id', current_user_id
            )
        );
    END IF;
    
    RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to decline group invitation
CREATE OR REPLACE FUNCTION public.decline_group_invitation(notification_id_param UUID)
RETURNS BOOLEAN AS $$
DECLARE
    current_user_id UUID;
BEGIN
    current_user_id := auth.uid();
    
    -- Mark notification as read (decline)
    UPDATE public.user_notifications
    SET is_read = true, read_at = NOW()
    WHERE id = notification_id_param 
        AND user_id = current_user_id 
        AND type = 'group_invitation';
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Invalid notification';
    END IF;
    
    RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant permissions
GRANT EXECUTE ON FUNCTION public.mark_notification_read(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.accept_group_invitation(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.decline_group_invitation(UUID) TO authenticated;

-- Test the table structure
SELECT 
    column_name, 
    data_type, 
    is_nullable, 
    column_default
FROM information_schema.columns 
WHERE table_name = 'user_notifications' 
    AND table_schema = 'public'
ORDER BY ordinal_position;


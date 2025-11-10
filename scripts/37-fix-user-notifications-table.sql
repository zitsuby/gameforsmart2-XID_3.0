-- Script 37: Fix User Notifications Table
-- This script safely adds missing columns to existing user_notifications table

-- First, check if table exists and add missing columns
DO $$
BEGIN
    -- Check if user_notifications table exists, if not create it
    IF NOT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'user_notifications' AND table_schema = 'public') THEN
        -- Create the full table
        CREATE TABLE public.user_notifications (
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
    ELSE
        -- Table exists, add missing columns if they don't exist
        
        -- Add is_read column if it doesn't exist
        IF NOT EXISTS (SELECT FROM information_schema.columns WHERE table_name = 'user_notifications' AND column_name = 'is_read' AND table_schema = 'public') THEN
            ALTER TABLE public.user_notifications ADD COLUMN is_read BOOLEAN DEFAULT false;
        END IF;
        
        -- Add read_at column if it doesn't exist
        IF NOT EXISTS (SELECT FROM information_schema.columns WHERE table_name = 'user_notifications' AND column_name = 'read_at' AND table_schema = 'public') THEN
            ALTER TABLE public.user_notifications ADD COLUMN read_at TIMESTAMP WITH TIME ZONE;
        END IF;
        
        -- Add expires_at column if it doesn't exist
        IF NOT EXISTS (SELECT FROM information_schema.columns WHERE table_name = 'user_notifications' AND column_name = 'expires_at' AND table_schema = 'public') THEN
            ALTER TABLE public.user_notifications ADD COLUMN expires_at TIMESTAMP WITH TIME ZONE;
        END IF;
        
        -- Add metadata column if it doesn't exist
        IF NOT EXISTS (SELECT FROM information_schema.columns WHERE table_name = 'user_notifications' AND column_name = 'metadata' AND table_schema = 'public') THEN
            ALTER TABLE public.user_notifications ADD COLUMN metadata JSONB DEFAULT '{}';
        END IF;
        
        -- Update type constraint if needed
        BEGIN
            ALTER TABLE public.user_notifications DROP CONSTRAINT IF EXISTS user_notifications_type_check;
            ALTER TABLE public.user_notifications ADD CONSTRAINT user_notifications_type_check 
                CHECK (type IN ('group_invitation', 'group_request_approved', 'group_request_rejected', 'group_member_joined', 'group_member_left', 'system'));
        EXCEPTION
            WHEN others THEN
                -- Ignore if constraint already exists or can't be added
                NULL;
        END;
    END IF;
END $$;

-- Create indexes for better performance (if they don't exist)
CREATE INDEX IF NOT EXISTS idx_user_notifications_user_id ON public.user_notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_user_notifications_type ON public.user_notifications(type);
CREATE INDEX IF NOT EXISTS idx_user_notifications_is_read ON public.user_notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_user_notifications_created_at ON public.user_notifications(created_at DESC);

-- Enable RLS
ALTER TABLE public.user_notifications ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view their own notifications" ON public.user_notifications;
DROP POLICY IF EXISTS "System can create notifications" ON public.user_notifications;
DROP POLICY IF EXISTS "Users can update their own notifications" ON public.user_notifications;
DROP POLICY IF EXISTS "Users can delete their own notifications" ON public.user_notifications;

-- RLS Policies for user_notifications
CREATE POLICY "Users can view their own notifications" ON public.user_notifications
    FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "System can create notifications" ON public.user_notifications
    FOR INSERT WITH CHECK (true);

CREATE POLICY "Users can update their own notifications" ON public.user_notifications
    FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "Users can delete their own notifications" ON public.user_notifications
    FOR DELETE USING (user_id = auth.uid());

-- Drop existing functions if they exist and recreate them
DROP FUNCTION IF EXISTS public.mark_notification_read(UUID);
DROP FUNCTION IF EXISTS public.mark_all_notifications_read();
DROP FUNCTION IF EXISTS public.get_unread_notification_count();
DROP FUNCTION IF EXISTS public.cleanup_old_notifications();
DROP FUNCTION IF EXISTS public.accept_group_invitation(UUID);
DROP FUNCTION IF EXISTS public.decline_group_invitation(UUID);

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
    
    -- Create notification for the inviter (if inviter exists)
    IF (notification_data.metadata->>'inviter_id') IS NOT NULL THEN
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
    END IF;
    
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

-- Test if everything works by creating a simple function
CREATE OR REPLACE FUNCTION public.test_notifications_table()
RETURNS TEXT AS $$
DECLARE
    test_result TEXT;
BEGIN
    -- Test if we can query the table
    SELECT 'Table user_notifications is working properly' INTO test_result;
    
    -- Try to query count
    PERFORM COUNT(*) FROM public.user_notifications;
    
    RETURN test_result;
EXCEPTION
    WHEN others THEN
        RETURN 'Error: ' || SQLERRM;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant access to test function
GRANT EXECUTE ON FUNCTION public.test_notifications_table() TO authenticated;
GRANT EXECUTE ON FUNCTION public.test_notifications_table() TO service_role;

COMMIT;


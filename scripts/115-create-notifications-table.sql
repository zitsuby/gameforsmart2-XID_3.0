-- Create notifications table if it doesn't exist
-- This script creates the notifications table for user notifications

BEGIN;

-- Create notifications table
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    read BOOLEAN DEFAULT FALSE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_read ON public.notifications(read);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON public.notifications(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON public.notifications(user_id, read);

-- Enable RLS (Row Level Security)
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
DO $$ 
BEGIN
    -- Policy for users to see only their own notifications
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'notifications' 
        AND policyname = 'Users can view own notifications'
    ) THEN
        CREATE POLICY "Users can view own notifications" 
            ON public.notifications FOR SELECT 
            USING (auth.uid() = user_id);
    END IF;

    -- Policy for users to insert their own notifications (for system notifications)
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'notifications' 
        AND policyname = 'Users can insert own notifications'
    ) THEN
        CREATE POLICY "Users can insert own notifications" 
            ON public.notifications FOR INSERT 
            WITH CHECK (auth.uid() = user_id);
    END IF;

    -- Policy for users to update their own notifications (mark as read)
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'notifications' 
        AND policyname = 'Users can update own notifications'
    ) THEN
        CREATE POLICY "Users can update own notifications" 
            ON public.notifications FOR UPDATE 
            USING (auth.uid() = user_id);
    END IF;

    -- Policy for users to delete their own notifications
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'notifications' 
        AND policyname = 'Users can delete own notifications'
    ) THEN
        CREATE POLICY "Users can delete own notifications" 
            ON public.notifications FOR DELETE 
            USING (auth.uid() = user_id);
    END IF;

    -- Policy for service role to insert notifications for any user (for system notifications)
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'notifications' 
        AND policyname = 'Service role can insert notifications'
    ) THEN
        CREATE POLICY "Service role can insert notifications" 
            ON public.notifications FOR INSERT 
            WITH CHECK (auth.role() = 'service_role');
    END IF;
END $$;

-- Create trigger for updating updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger 
        WHERE tgname = 'update_notifications_updated_at'
    ) THEN
        CREATE TRIGGER update_notifications_updated_at
            BEFORE UPDATE ON public.notifications
            FOR EACH ROW
            EXECUTE FUNCTION update_updated_at_column();
    END IF;
END $$;

-- Grant permissions
GRANT ALL ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;

-- Insert some sample notifications for testing (optional)
-- Uncomment the following lines if you want to add sample data

/*
INSERT INTO public.notifications (user_id, type, title, message, read) VALUES
    -- Replace with actual user IDs from your auth.users table
    ('00000000-0000-0000-0000-000000000000', 'join_approved', 'Join Request Approved', 'Your request to join "Test Group" has been approved!', false),
    ('00000000-0000-0000-0000-000000000000', 'group_invitation', 'Group Invitation', 'You have been invited to join "Another Group"', false)
ON CONFLICT DO NOTHING;
*/

COMMIT;

-- Show table info
SELECT 
    'notifications' as table_name,
    COUNT(*) as row_count,
    pg_size_pretty(pg_total_relation_size('public.notifications')) as table_size
FROM public.notifications;

-- Show indexes
SELECT 
    indexname,
    indexdef
FROM pg_indexes 
WHERE tablename = 'notifications' 
AND schemaname = 'public';

RAISE NOTICE 'Notifications table created successfully with RLS policies and indexes';

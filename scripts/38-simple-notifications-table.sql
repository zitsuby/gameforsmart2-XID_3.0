-- Script 38: Simple User Notifications Table Creation
-- This is a minimal script to create user_notifications table

-- Drop table if exists (only run this if you want to start fresh)
-- DROP TABLE IF EXISTS public.user_notifications;

-- Create user_notifications table
CREATE TABLE IF NOT EXISTS public.user_notifications (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    type TEXT NOT NULL DEFAULT 'system',
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    metadata JSONB DEFAULT '{}',
    is_read BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    read_at TIMESTAMP WITH TIME ZONE,
    expires_at TIMESTAMP WITH TIME ZONE
);

-- Add type constraint
ALTER TABLE public.user_notifications 
DROP CONSTRAINT IF EXISTS user_notifications_type_check;

ALTER TABLE public.user_notifications 
ADD CONSTRAINT user_notifications_type_check 
CHECK (type IN ('group_invitation', 'group_request_approved', 'group_request_rejected', 'group_member_joined', 'group_member_left', 'system'));

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_user_notifications_user_id ON public.user_notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_user_notifications_type ON public.user_notifications(type);
CREATE INDEX IF NOT EXISTS idx_user_notifications_is_read ON public.user_notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_user_notifications_created_at ON public.user_notifications(created_at DESC);

-- Enable RLS
ALTER TABLE public.user_notifications ENABLE ROW LEVEL SECURITY;

-- Simple RLS policies
DROP POLICY IF EXISTS "Users can view their own notifications" ON public.user_notifications;
DROP POLICY IF EXISTS "Users can manage their own notifications" ON public.user_notifications;
DROP POLICY IF EXISTS "Allow insert for authenticated users" ON public.user_notifications;

CREATE POLICY "Users can view their own notifications" ON public.user_notifications
    FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Users can manage their own notifications" ON public.user_notifications
    FOR ALL USING (user_id = auth.uid());
    
CREATE POLICY "Allow insert for authenticated users" ON public.user_notifications
    FOR INSERT WITH CHECK (true);

-- Grant permissions
GRANT ALL ON public.user_notifications TO authenticated;
GRANT ALL ON public.user_notifications TO service_role;

-- Test query to verify table structure
SELECT 
    column_name, 
    data_type, 
    is_nullable, 
    column_default
FROM information_schema.columns 
WHERE table_name = 'user_notifications' 
    AND table_schema = 'public'
ORDER BY ordinal_position;


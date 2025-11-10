-- Complete Groups and Notifications Schema
-- Based on the optimal schema structure and current application requirements
-- Run this in your Supabase SQL Editor to fix all console errors

BEGIN;

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ===================================
-- 1. CREATE GROUP_MEMBERS TABLE
-- ===================================

-- Drop table if exists (for clean setup)
-- CAUTION: Only uncomment if you want to start fresh
-- DROP TABLE IF EXISTS public.group_members CASCADE;

-- Create group_members table with proper structure
CREATE TABLE IF NOT EXISTS public.group_members (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'moderator', 'member')),
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Ensure unique membership per group
    UNIQUE(group_id, user_id)
);

-- Create indexes for group_members
CREATE INDEX IF NOT EXISTS idx_group_members_group_id ON public.group_members(group_id);
CREATE INDEX IF NOT EXISTS idx_group_members_user_id ON public.group_members(user_id);
CREATE INDEX IF NOT EXISTS idx_group_members_role ON public.group_members(role);
CREATE INDEX IF NOT EXISTS idx_group_members_joined_at ON public.group_members(joined_at DESC);

-- ===================================
-- 2. CREATE NOTIFICATIONS TABLE
-- ===================================

-- Drop table if exists (for clean setup)
-- CAUTION: Only uncomment if you want to start fresh
-- DROP TABLE IF EXISTS public.notifications CASCADE;

-- Create notifications table
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    type TEXT NOT NULL DEFAULT 'system',
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonb,
    read BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    read_at TIMESTAMP WITH TIME ZONE,
    expires_at TIMESTAMP WITH TIME ZONE,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add type constraint for notifications
ALTER TABLE public.notifications 
DROP CONSTRAINT IF EXISTS notifications_type_check;

ALTER TABLE public.notifications 
ADD CONSTRAINT notifications_type_check 
CHECK (type IN (
    'system', 'group_invitation', 'join_request', 'join_approved', 'join_rejected', 
    'member_kicked', 'member_promoted', 'member_demoted', 'member_added', 
    'game_invite', 'achievement', 'warning', 'ban_notice'
));

-- Create indexes for notifications
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_type ON public.notifications(type);
CREATE INDEX IF NOT EXISTS idx_notifications_read ON public.notifications(read);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON public.notifications(created_at DESC);

-- ===================================
-- 3. CREATE GROUP_INVITATIONS TABLE
-- ===================================

-- Create group_invitations table if it doesn't exist
CREATE TABLE IF NOT EXISTS public.group_invitations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
    invited_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    invited_by_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
    message TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Ensure unique invitation per user per group
    UNIQUE(group_id, invited_user_id)
);

-- Create indexes for group_invitations
CREATE INDEX IF NOT EXISTS idx_group_invitations_group_id ON public.group_invitations(group_id);
CREATE INDEX IF NOT EXISTS idx_group_invitations_invited_user_id ON public.group_invitations(invited_user_id);
CREATE INDEX IF NOT EXISTS idx_group_invitations_invited_by_id ON public.group_invitations(invited_by_id);
CREATE INDEX IF NOT EXISTS idx_group_invitations_status ON public.group_invitations(status);
CREATE INDEX IF NOT EXISTS idx_group_invitations_created_at ON public.group_invitations(created_at DESC);

-- ===================================
-- 4. CREATE GROUP_JOIN_REQUESTS TABLE
-- ===================================

-- Create group_join_requests table for private group join requests
CREATE TABLE IF NOT EXISTS public.group_join_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    message TEXT,
    reviewed_by UUID REFERENCES public.profiles(id),
    reviewed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Ensure unique request per user per group
    UNIQUE(group_id, user_id)
);

-- Create indexes for group_join_requests
CREATE INDEX IF NOT EXISTS idx_group_join_requests_group_id ON public.group_join_requests(group_id);
CREATE INDEX IF NOT EXISTS idx_group_join_requests_user_id ON public.group_join_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_group_join_requests_status ON public.group_join_requests(status);
CREATE INDEX IF NOT EXISTS idx_group_join_requests_created_at ON public.group_join_requests(created_at DESC);

-- ===================================
-- 5. ENABLE ROW LEVEL SECURITY (RLS)
-- ===================================

-- Enable RLS for all tables
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_join_requests ENABLE ROW LEVEL SECURITY;

-- ===================================
-- 6. RLS POLICIES FOR GROUP_MEMBERS
-- ===================================

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view members of their groups" ON public.group_members;
DROP POLICY IF EXISTS "Users can join groups" ON public.group_members;
DROP POLICY IF EXISTS "Users can update their own membership" ON public.group_members;
DROP POLICY IF EXISTS "Users can leave groups" ON public.group_members;
DROP POLICY IF EXISTS "Group admins can manage members" ON public.group_members;

-- Members can view other members in their groups or public groups
CREATE POLICY "Users can view members of their groups" ON public.group_members
    FOR SELECT USING (
        group_id IN (SELECT group_id FROM public.group_members WHERE user_id = auth.uid())
        OR group_id IN (SELECT id FROM public.groups WHERE is_public = true)
    );

-- Users can join groups (through invitations or direct join)
CREATE POLICY "Users can join groups" ON public.group_members
    FOR INSERT WITH CHECK (
        auth.uid() = user_id 
        AND auth.uid() IS NOT NULL
    );

-- Users can update their own membership, admins can update others
CREATE POLICY "Users can update their own membership" ON public.group_members
    FOR UPDATE USING (
        auth.uid() = user_id 
        OR auth.uid() IN (
            SELECT user_id FROM public.group_members 
            WHERE group_id = group_members.group_id 
            AND role IN ('owner', 'admin')
        )
    );

-- Users can leave groups, admins can remove members
CREATE POLICY "Users can leave groups or admins can remove" ON public.group_members
    FOR DELETE USING (
        auth.uid() = user_id 
        OR auth.uid() IN (
            SELECT user_id FROM public.group_members 
            WHERE group_id = group_members.group_id 
            AND role IN ('owner', 'admin')
        )
    );

-- ===================================
-- 7. RLS POLICIES FOR NOTIFICATIONS
-- ===================================

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view their own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can manage their own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Allow insert for authenticated users" ON public.notifications;

-- Users can only view their own notifications
CREATE POLICY "Users can view their own notifications" ON public.notifications
    FOR SELECT USING (user_id = auth.uid());

-- Users can manage (update/delete) their own notifications
CREATE POLICY "Users can manage their own notifications" ON public.notifications
    FOR ALL USING (user_id = auth.uid());
    
-- Allow system to insert notifications for any user
CREATE POLICY "Allow insert notifications for authenticated users" ON public.notifications
    FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- ===================================
-- 8. RLS POLICIES FOR GROUP_INVITATIONS
-- ===================================

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view relevant invitations" ON public.group_invitations;
DROP POLICY IF EXISTS "Group admins can create invitations" ON public.group_invitations;
DROP POLICY IF EXISTS "Users can update invitation status" ON public.group_invitations;
DROP POLICY IF EXISTS "Admins can delete invitations" ON public.group_invitations;

-- Users can view invitations they sent, received, or for groups they admin
CREATE POLICY "Users can view relevant invitations" ON public.group_invitations
    FOR SELECT USING (
        auth.uid() = invited_user_id 
        OR auth.uid() = invited_by_id 
        OR auth.uid() IN (
            SELECT user_id FROM public.group_members 
            WHERE group_id = group_invitations.group_id 
            AND role IN ('owner', 'admin')
        )
    );

-- Group owners and admins can create invitations
CREATE POLICY "Group admins can create invitations" ON public.group_invitations
    FOR INSERT WITH CHECK (
        auth.uid() = invited_by_id 
        AND auth.uid() IN (
            SELECT user_id FROM public.group_members 
            WHERE group_id = group_invitations.group_id 
            AND role IN ('owner', 'admin')
        )
    );

-- Users can update invitation status (accept/decline), admins can update any
CREATE POLICY "Users can update invitation status" ON public.group_invitations
    FOR UPDATE USING (
        auth.uid() = invited_user_id 
        OR auth.uid() IN (
            SELECT user_id FROM public.group_members 
            WHERE group_id = group_invitations.group_id 
            AND role IN ('owner', 'admin')
        )
    );

-- Admins can delete invitations
CREATE POLICY "Admins can delete invitations" ON public.group_invitations
    FOR DELETE USING (
        auth.uid() IN (
            SELECT user_id FROM public.group_members 
            WHERE group_id = group_invitations.group_id 
            AND role IN ('owner', 'admin')
        )
    );

-- ===================================
-- 9. RLS POLICIES FOR GROUP_JOIN_REQUESTS
-- ===================================

-- Users can view their own requests and admins can view requests for their groups
CREATE POLICY "Users can view relevant join requests" ON public.group_join_requests
    FOR SELECT USING (
        auth.uid() = user_id 
        OR auth.uid() IN (
            SELECT user_id FROM public.group_members 
            WHERE group_id = group_join_requests.group_id 
            AND role IN ('owner', 'admin')
        )
    );

-- Users can create join requests for groups
CREATE POLICY "Users can create join requests" ON public.group_join_requests
    FOR INSERT WITH CHECK (auth.uid() = user_id AND auth.uid() IS NOT NULL);

-- Admins can update join requests (approve/reject)
CREATE POLICY "Admins can update join requests" ON public.group_join_requests
    FOR UPDATE USING (
        auth.uid() IN (
            SELECT user_id FROM public.group_members 
            WHERE group_id = group_join_requests.group_id 
            AND role IN ('owner', 'admin')
        )
    );

-- Users can delete their own requests, admins can delete any
CREATE POLICY "Users can delete their join requests" ON public.group_join_requests
    FOR DELETE USING (
        auth.uid() = user_id 
        OR auth.uid() IN (
            SELECT user_id FROM public.group_members 
            WHERE group_id = group_join_requests.group_id 
            AND role IN ('owner', 'admin')
        )
    );

-- ===================================
-- 10. CREATE TRIGGER FUNCTIONS
-- ===================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for updated_at columns
DROP TRIGGER IF EXISTS trigger_update_group_members_updated_at ON public.group_members;
CREATE TRIGGER trigger_update_group_members_updated_at
    BEFORE UPDATE ON public.group_members
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trigger_update_notifications_updated_at ON public.notifications;
CREATE TRIGGER trigger_update_notifications_updated_at
    BEFORE UPDATE ON public.notifications
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trigger_update_group_invitations_updated_at ON public.group_invitations;
CREATE TRIGGER trigger_update_group_invitations_updated_at
    BEFORE UPDATE ON public.group_invitations
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trigger_update_group_join_requests_updated_at ON public.group_join_requests;
CREATE TRIGGER trigger_update_group_join_requests_updated_at
    BEFORE UPDATE ON public.group_join_requests
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- ===================================
-- 11. GRANT PERMISSIONS
-- ===================================

-- Grant all permissions to service_role and authenticated users
GRANT ALL ON public.group_members TO service_role;
GRANT ALL ON public.group_members TO authenticated;

GRANT ALL ON public.notifications TO service_role;
GRANT ALL ON public.notifications TO authenticated;

GRANT ALL ON public.group_invitations TO service_role;
GRANT ALL ON public.group_invitations TO authenticated;

GRANT ALL ON public.group_join_requests TO service_role;
GRANT ALL ON public.group_join_requests TO authenticated;

-- ===================================
-- 12. HELPER FUNCTIONS
-- ===================================

-- Function to add notification to user
CREATE OR REPLACE FUNCTION public.add_user_notification(
    p_user_id UUID,
    p_type TEXT,
    p_title TEXT,
    p_message TEXT,
    p_metadata JSONB DEFAULT '{}'::jsonb
) RETURNS UUID AS $$
DECLARE
    notification_id UUID;
BEGIN
    INSERT INTO public.notifications (user_id, type, title, message, metadata)
    VALUES (p_user_id, p_type, p_title, p_message, p_metadata)
    RETURNING id INTO notification_id;
    
    RETURN notification_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant permissions to execute the function
GRANT EXECUTE ON FUNCTION public.add_user_notification(UUID, TEXT, TEXT, TEXT, JSONB) TO service_role;
GRANT EXECUTE ON FUNCTION public.add_user_notification(UUID, TEXT, TEXT, TEXT, JSONB) TO authenticated;

-- Function to get user's group memberships with role information
CREATE OR REPLACE FUNCTION public.get_user_group_memberships(p_user_id UUID)
RETURNS TABLE (
    group_id UUID,
    group_name TEXT,
    group_description TEXT,
    group_avatar_url TEXT,
    group_cover_url TEXT,
    group_invite_code TEXT,
    group_is_public BOOLEAN,
    group_max_members INTEGER,
    group_created_at TIMESTAMP WITH TIME ZONE,
    member_role TEXT,
    member_joined_at TIMESTAMP WITH TIME ZONE,
    member_count BIGINT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        g.id as group_id,
        g.name as group_name,
        g.description as group_description,
        g.avatar_url as group_avatar_url,
        g.cover_url as group_cover_url,
        g.invite_code as group_invite_code,
        g.is_public as group_is_public,
        g.max_members as group_max_members,
        g.created_at as group_created_at,
        gm.role as member_role,
        gm.joined_at as member_joined_at,
        (SELECT COUNT(*) FROM public.group_members WHERE group_id = g.id) as member_count
    FROM public.groups g
    INNER JOIN public.group_members gm ON g.id = gm.group_id
    WHERE gm.user_id = p_user_id
    AND g.is_active = true
    ORDER BY gm.joined_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant permissions to execute the function
GRANT EXECUTE ON FUNCTION public.get_user_group_memberships(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_user_group_memberships(UUID) TO authenticated;

-- ===================================
-- 13. VERIFICATION AND SUCCESS MESSAGE
-- ===================================

-- Verify tables were created
DO $$
DECLARE
    tables_created INTEGER := 0;
BEGIN
    -- Check group_members
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'group_members') THEN
        RAISE NOTICE '✓ group_members table created successfully!';
        tables_created := tables_created + 1;
    ELSE
        RAISE NOTICE '✗ group_members table creation failed!';
    END IF;
    
    -- Check notifications
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'notifications') THEN
        RAISE NOTICE '✓ notifications table created successfully!';
        tables_created := tables_created + 1;
    ELSE
        RAISE NOTICE '✗ notifications table creation failed!';
    END IF;
    
    -- Check group_invitations
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'group_invitations') THEN
        RAISE NOTICE '✓ group_invitations table created successfully!';
        tables_created := tables_created + 1;
    ELSE
        RAISE NOTICE '✗ group_invitations table creation failed!';
    END IF;
    
    -- Check group_join_requests
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'group_join_requests') THEN
        RAISE NOTICE '✓ group_join_requests table created successfully!';
        tables_created := tables_created + 1;
    ELSE
        RAISE NOTICE '✗ group_join_requests table creation failed!';
    END IF;
    
    RAISE NOTICE '';
    RAISE NOTICE '=== SUMMARY ===';
    RAISE NOTICE 'Tables created: % / 4', tables_created;
    
    IF tables_created = 4 THEN
        RAISE NOTICE '🎉 ALL TABLES CREATED SUCCESSFULLY!';
        RAISE NOTICE 'Console errors should now be resolved.';
        RAISE NOTICE 'Groups and notifications functionality is now ready.';
    ELSE
        RAISE NOTICE '⚠️ Some tables failed to create. Please check the error messages above.';
    END IF;
END $$;

COMMIT;

-- Final success message
SELECT 
    'Complete Groups and Notifications Schema Applied Successfully!' as status,
    'All console errors should now be resolved.' as result;

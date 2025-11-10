-- Groups Single Table with JSONB Structure
-- Denormalized approach - all group data in one table with JSONB columns
-- This follows the optimal schema pattern for better performance

BEGIN;

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ===================================
-- 1. DROP EXISTING TABLES (OPTIONAL)
-- ===================================
-- Uncomment these lines if you want to start fresh
-- WARNING: This will delete all existing data!

-- DROP TABLE IF EXISTS public.group_join_requests CASCADE;
-- DROP TABLE IF EXISTS public.group_invitations CASCADE;
-- DROP TABLE IF EXISTS public.group_members CASCADE;
-- DROP TABLE IF EXISTS public.notifications CASCADE;

-- ===================================
-- 2. CREATE ENHANCED GROUPS TABLE
-- ===================================

-- Check if groups table exists and add missing columns
DO $$ 
BEGIN
    -- Add members column if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'groups' AND column_name = 'members'
    ) THEN
        ALTER TABLE public.groups ADD COLUMN members JSONB DEFAULT '[]'::jsonb;
    END IF;
    
    -- Add invitations column if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'groups' AND column_name = 'invitations'
    ) THEN
        ALTER TABLE public.groups ADD COLUMN invitations JSONB DEFAULT '[]'::jsonb;
    END IF;
    
    -- Add join_requests column if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'groups' AND column_name = 'join_requests'
    ) THEN
        ALTER TABLE public.groups ADD COLUMN join_requests JSONB DEFAULT '[]'::jsonb;
    END IF;
    
    -- Add notifications column if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'groups' AND column_name = 'notifications'
    ) THEN
        ALTER TABLE public.groups ADD COLUMN notifications JSONB DEFAULT '[]'::jsonb;
    END IF;
    
    -- Add activities column if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'groups' AND column_name = 'activities'
    ) THEN
        ALTER TABLE public.groups ADD COLUMN activities JSONB DEFAULT '[]'::jsonb;
    END IF;
    
    -- Update settings column structure if it exists
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'groups' AND column_name = 'settings'
    ) THEN
        -- Update default settings to include all needed fields
        UPDATE public.groups 
        SET settings = COALESCE(settings, '{}'::jsonb) || '{
            "allow_chat": true,
            "chat_moderation": false,
            "auto_accept_quiz": false,
            "max_quiz_per_day": 5,
            "require_approval": true,
            "allow_member_invite": false,
            "notification_settings": {
                "new_member": true,
                "member_left": true,
                "new_quiz": true,
                "quiz_completed": true
            }
        }'::jsonb
        WHERE settings IS NULL OR settings = '{}'::jsonb;
    END IF;
END $$;

-- ===================================
-- 3. CREATE SINGLE NOTIFICATIONS TABLE
-- ===================================

-- Create notifications table with JSONB for efficient querying
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    type TEXT NOT NULL DEFAULT 'system',
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    data JSONB DEFAULT '{}'::jsonb,
    read BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    read_at TIMESTAMP WITH TIME ZONE,
    expires_at TIMESTAMP WITH TIME ZONE,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add constraint for notification types
ALTER TABLE public.notifications 
DROP CONSTRAINT IF EXISTS notifications_type_check;

ALTER TABLE public.notifications 
ADD CONSTRAINT notifications_type_check 
CHECK (type IN (
    'system', 'group_invitation', 'join_request', 'join_approved', 'join_rejected', 
    'member_kicked', 'member_promoted', 'member_demoted', 'member_added', 
    'group_created', 'group_deleted', 'quiz_shared', 'game_invite'
));

-- ===================================
-- 4. CREATE INDEXES FOR PERFORMANCE
-- ===================================

-- Existing group indexes
CREATE INDEX IF NOT EXISTS idx_groups_creator_id ON public.groups(creator_id);
CREATE INDEX IF NOT EXISTS idx_groups_invite_code ON public.groups(invite_code);
CREATE INDEX IF NOT EXISTS idx_groups_is_active ON public.groups(is_active);
CREATE INDEX IF NOT EXISTS idx_groups_is_public ON public.groups(is_public);
CREATE INDEX IF NOT EXISTS idx_groups_created_at ON public.groups(created_at DESC);

-- JSONB indexes for groups
CREATE INDEX IF NOT EXISTS idx_groups_members ON public.groups USING GIN (members);
CREATE INDEX IF NOT EXISTS idx_groups_invitations ON public.groups USING GIN (invitations);
CREATE INDEX IF NOT EXISTS idx_groups_join_requests ON public.groups USING GIN (join_requests);
CREATE INDEX IF NOT EXISTS idx_groups_notifications ON public.groups USING GIN (notifications);
CREATE INDEX IF NOT EXISTS idx_groups_activities ON public.groups USING GIN (activities);
CREATE INDEX IF NOT EXISTS idx_groups_settings ON public.groups USING GIN (settings);

-- Notification indexes
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_type ON public.notifications(type);
CREATE INDEX IF NOT EXISTS idx_notifications_read ON public.notifications(read);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON public.notifications(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_data ON public.notifications USING GIN (data);

-- ===================================
-- 5. ENABLE ROW LEVEL SECURITY
-- ===================================

-- Enable RLS
ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- ===================================
-- 6. RLS POLICIES FOR GROUPS
-- ===================================

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view public groups and their own groups" ON public.groups;
DROP POLICY IF EXISTS "Authenticated users can create groups" ON public.groups;
DROP POLICY IF EXISTS "Group creators can update their groups" ON public.groups;
DROP POLICY IF EXISTS "Group creators can delete their groups" ON public.groups;

-- Create comprehensive policies for groups
CREATE POLICY "Users can view public groups and member groups" ON public.groups
    FOR SELECT USING (
        is_public = true 
        OR id IN (
            SELECT g.id FROM public.groups g
            WHERE g.members @> jsonb_build_array(
                jsonb_build_object('user_id', auth.uid())
            )
        )
        OR creator_id = auth.uid()
    );

-- Only authenticated users can create groups
CREATE POLICY "Authenticated users can create groups" ON public.groups
    FOR INSERT WITH CHECK (auth.uid() = creator_id AND auth.uid() IS NOT NULL);

-- Group creators and admins can update groups
CREATE POLICY "Group creators and admins can update groups" ON public.groups
    FOR UPDATE USING (
        auth.uid() = creator_id 
        OR EXISTS (
            SELECT 1 FROM jsonb_array_elements(members) AS member
            WHERE member->>'user_id' = auth.uid()::text
            AND member->>'role' IN ('owner', 'admin')
        )
    );

-- Only group creators can delete groups
CREATE POLICY "Group creators can delete groups" ON public.groups
    FOR DELETE USING (auth.uid() = creator_id);

-- ===================================
-- 7. RLS POLICIES FOR NOTIFICATIONS
-- ===================================

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view their own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can manage their own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Allow insert notifications for authenticated users" ON public.notifications;

-- Users can only view their own notifications
CREATE POLICY "Users can view their own notifications" ON public.notifications
    FOR SELECT USING (user_id = auth.uid());

-- Users can manage their own notifications
CREATE POLICY "Users can manage their own notifications" ON public.notifications
    FOR ALL USING (user_id = auth.uid());
    
-- Allow system to insert notifications
CREATE POLICY "Allow insert notifications for authenticated users" ON public.notifications
    FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- ===================================
-- 8. HELPER FUNCTIONS FOR JSONB OPERATIONS
-- ===================================

-- Function to add member to group
CREATE OR REPLACE FUNCTION public.add_group_member(
    p_group_id UUID,
    p_user_id UUID,
    p_role TEXT DEFAULT 'member',
    p_username TEXT DEFAULT NULL,
    p_fullname TEXT DEFAULT NULL,
    p_avatar_url TEXT DEFAULT NULL
) RETURNS BOOLEAN AS $$
DECLARE
    member_obj JSONB;
    user_data RECORD;
BEGIN
    -- Get user data if not provided
    IF p_username IS NULL OR p_fullname IS NULL THEN
        SELECT username, fullname, avatar_url INTO user_data
        FROM public.profiles 
        WHERE id = p_user_id;
        
        p_username := COALESCE(p_username, user_data.username);
        p_fullname := COALESCE(p_fullname, user_data.fullname);
        p_avatar_url := COALESCE(p_avatar_url, user_data.avatar_url);
    END IF;
    
    -- Create member object
    member_obj := jsonb_build_object(
        'id', uuid_generate_v4(),
        'user_id', p_user_id,
        'username', p_username,
        'fullname', p_fullname,
        'avatar_url', p_avatar_url,
        'role', p_role,
        'joined_at', NOW()
    );
    
    -- Add member to group
    UPDATE public.groups 
    SET members = members || member_obj
    WHERE id = p_group_id
    AND NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements(members) AS member
        WHERE member->>'user_id' = p_user_id::text
    );
    
    RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to remove member from group
CREATE OR REPLACE FUNCTION public.remove_group_member(
    p_group_id UUID,
    p_user_id UUID
) RETURNS BOOLEAN AS $$
BEGIN
    UPDATE public.groups 
    SET members = (
        SELECT jsonb_agg(member)
        FROM jsonb_array_elements(members) AS member
        WHERE member->>'user_id' != p_user_id::text
    )
    WHERE id = p_group_id;
    
    RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to update member role
CREATE OR REPLACE FUNCTION public.update_member_role(
    p_group_id UUID,
    p_user_id UUID,
    p_new_role TEXT
) RETURNS BOOLEAN AS $$
BEGIN
    UPDATE public.groups 
    SET members = (
        SELECT jsonb_agg(
            CASE 
                WHEN member->>'user_id' = p_user_id::text 
                THEN member || jsonb_build_object('role', p_new_role)
                ELSE member
            END
        )
        FROM jsonb_array_elements(members) AS member
    )
    WHERE id = p_group_id;
    
    RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to add group invitation
CREATE OR REPLACE FUNCTION public.add_group_invitation(
    p_group_id UUID,
    p_invited_user_id UUID,
    p_invited_by_id UUID,
    p_message TEXT DEFAULT NULL
) RETURNS UUID AS $$
DECLARE
    invitation_id UUID;
    invitation_obj JSONB;
    invited_user_data RECORD;
    invited_by_data RECORD;
BEGIN
    -- Generate invitation ID
    invitation_id := uuid_generate_v4();
    
    -- Get user data
    SELECT username, fullname, avatar_url, email INTO invited_user_data
    FROM public.profiles WHERE id = p_invited_user_id;
    
    SELECT username, fullname, avatar_url INTO invited_by_data
    FROM public.profiles WHERE id = p_invited_by_id;
    
    -- Create invitation object
    invitation_obj := jsonb_build_object(
        'id', invitation_id,
        'invited_user_id', p_invited_user_id,
        'invited_user', jsonb_build_object(
            'id', p_invited_user_id,
            'username', invited_user_data.username,
            'fullname', invited_user_data.fullname,
            'avatar_url', invited_user_data.avatar_url,
            'email', invited_user_data.email
        ),
        'invited_by_id', p_invited_by_id,
        'invited_by', jsonb_build_object(
            'id', p_invited_by_id,
            'username', invited_by_data.username,
            'fullname', invited_by_data.fullname,
            'avatar_url', invited_by_data.avatar_url
        ),
        'message', p_message,
        'status', 'pending',
        'created_at', NOW()
    );
    
    -- Add invitation to group
    UPDATE public.groups 
    SET invitations = invitations || invitation_obj
    WHERE id = p_group_id;
    
    RETURN invitation_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to add join request
CREATE OR REPLACE FUNCTION public.add_join_request(
    p_group_id UUID,
    p_user_id UUID,
    p_message TEXT DEFAULT NULL
) RETURNS UUID AS $$
DECLARE
    request_id UUID;
    request_obj JSONB;
    user_data RECORD;
BEGIN
    -- Generate request ID
    request_id := uuid_generate_v4();
    
    -- Get user data
    SELECT username, fullname, avatar_url, email INTO user_data
    FROM public.profiles WHERE id = p_user_id;
    
    -- Create request object
    request_obj := jsonb_build_object(
        'id', request_id,
        'user_id', p_user_id,
        'user', jsonb_build_object(
            'id', p_user_id,
            'username', user_data.username,
            'fullname', user_data.fullname,
            'avatar_url', user_data.avatar_url,
            'email', user_data.email
        ),
        'message', p_message,
        'status', 'pending',
        'created_at', NOW()
    );
    
    -- Add request to group
    UPDATE public.groups 
    SET join_requests = join_requests || request_obj
    WHERE id = p_group_id;
    
    RETURN request_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to add notification
CREATE OR REPLACE FUNCTION public.add_user_notification(
    p_user_id UUID,
    p_type TEXT,
    p_title TEXT,
    p_message TEXT,
    p_data JSONB DEFAULT '{}'::jsonb
) RETURNS UUID AS $$
DECLARE
    notification_id UUID;
BEGIN
    INSERT INTO public.notifications (user_id, type, title, message, data)
    VALUES (p_user_id, p_type, p_title, p_message, p_data)
    RETURNING id INTO notification_id;
    
    RETURN notification_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get user groups with member info
CREATE OR REPLACE FUNCTION public.get_user_groups(p_user_id UUID)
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
        (member->>'role')::TEXT as member_role,
        (member->>'joined_at')::TIMESTAMP WITH TIME ZONE as member_joined_at,
        jsonb_array_length(g.members) as member_count
    FROM public.groups g,
         jsonb_array_elements(g.members) AS member
    WHERE member->>'user_id' = p_user_id::text
    AND g.is_active = true
    ORDER BY (member->>'joined_at')::TIMESTAMP WITH TIME ZONE DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ===================================
-- 9. TRIGGERS FOR AUTO-UPDATING TIMESTAMPS
-- ===================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers
DROP TRIGGER IF EXISTS trigger_update_groups_updated_at ON public.groups;
CREATE TRIGGER trigger_update_groups_updated_at
    BEFORE UPDATE ON public.groups
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trigger_update_notifications_updated_at ON public.notifications;
CREATE TRIGGER trigger_update_notifications_updated_at
    BEFORE UPDATE ON public.notifications
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- ===================================
-- 10. GRANT PERMISSIONS
-- ===================================

-- Grant permissions to roles
GRANT ALL ON public.groups TO service_role;
GRANT ALL ON public.groups TO authenticated;
GRANT ALL ON public.notifications TO service_role;
GRANT ALL ON public.notifications TO authenticated;

-- Grant execute permissions on functions
GRANT EXECUTE ON FUNCTION public.add_group_member(UUID, UUID, TEXT, TEXT, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.add_group_member(UUID, UUID, TEXT, TEXT, TEXT, TEXT) TO authenticated;

GRANT EXECUTE ON FUNCTION public.remove_group_member(UUID, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.remove_group_member(UUID, UUID) TO authenticated;

GRANT EXECUTE ON FUNCTION public.update_member_role(UUID, UUID, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.update_member_role(UUID, UUID, TEXT) TO authenticated;

GRANT EXECUTE ON FUNCTION public.add_group_invitation(UUID, UUID, UUID, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.add_group_invitation(UUID, UUID, UUID, TEXT) TO authenticated;

GRANT EXECUTE ON FUNCTION public.add_join_request(UUID, UUID, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.add_join_request(UUID, UUID, TEXT) TO authenticated;

GRANT EXECUTE ON FUNCTION public.add_user_notification(UUID, TEXT, TEXT, TEXT, JSONB) TO service_role;
GRANT EXECUTE ON FUNCTION public.add_user_notification(UUID, TEXT, TEXT, TEXT, JSONB) TO authenticated;

GRANT EXECUTE ON FUNCTION public.get_user_groups(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_user_groups(UUID) TO authenticated;

-- ===================================
-- 11. VERIFICATION AND SUCCESS MESSAGE
-- ===================================

-- Verify structure
DO $$
DECLARE
    groups_has_members BOOLEAN := FALSE;
    notifications_exists BOOLEAN := FALSE;
BEGIN
    -- Check if groups table has members column
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'groups' 
        AND column_name = 'members'
    ) THEN
        groups_has_members := TRUE;
        RAISE NOTICE '✓ Groups table updated with JSONB columns!';
    ELSE
        RAISE NOTICE '✗ Groups table members column missing!';
    END IF;
    
    -- Check if notifications table exists
    IF EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'notifications'
    ) THEN
        notifications_exists := TRUE;
        RAISE NOTICE '✓ Notifications table created successfully!';
    ELSE
        RAISE NOTICE '✗ Notifications table creation failed!';
    END IF;
    
    RAISE NOTICE '';
    RAISE NOTICE '=== SINGLE TABLE JSONB STRUCTURE SUMMARY ===';
    RAISE NOTICE 'Groups table with JSONB: %', CASE WHEN groups_has_members THEN 'SUCCESS' ELSE 'FAILED' END;
    RAISE NOTICE 'Notifications table: %', CASE WHEN notifications_exists THEN 'SUCCESS' ELSE 'FAILED' END;
    
    IF groups_has_members AND notifications_exists THEN
        RAISE NOTICE '';
        RAISE NOTICE '🎉 DENORMALIZED STRUCTURE CREATED SUCCESSFULLY!';
        RAISE NOTICE 'Structure:';
        RAISE NOTICE '  • groups table with JSONB columns (members, invitations, join_requests, etc.)';
        RAISE NOTICE '  • notifications table for user notifications';
        RAISE NOTICE '  • Helper functions for JSONB operations';
        RAISE NOTICE '  • Proper indexes for performance';
        RAISE NOTICE '  • RLS policies for security';
        RAISE NOTICE '';
        RAISE NOTICE 'Console errors should now be resolved!';
    ELSE
        RAISE NOTICE '⚠️ Some components failed to create. Please check the error messages above.';
    END IF;
END $$;

COMMIT;

-- Final success message
SELECT 
    'Single Table JSONB Structure Applied Successfully!' as status,
    'Groups data stored as JSONB for optimal performance' as structure,
    'All console errors should now be resolved' as result;

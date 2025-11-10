-- Script 35: Add Group Settings Fields
-- This script adds necessary fields for group settings functionality

-- Add new columns to groups table if they don't exist
ALTER TABLE public.groups 
ADD COLUMN IF NOT EXISTS cover_url TEXT,
ADD COLUMN IF NOT EXISTS allow_member_invite BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS require_approval BOOLEAN DEFAULT false;

-- Update group_members table to support owner role
-- First, check if we need to update the constraint
DO $$
BEGIN
    -- Drop the existing constraint if it exists
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE table_name = 'group_members' 
        AND constraint_name = 'group_members_role_check'
    ) THEN
        ALTER TABLE public.group_members DROP CONSTRAINT group_members_role_check;
    END IF;
    
    -- Add the new constraint with owner role
    ALTER TABLE public.group_members 
    ADD CONSTRAINT group_members_role_check 
    CHECK (role IN ('owner', 'admin', 'moderator', 'member'));
END $$;

-- Create group_join_requests table for approval system
CREATE TABLE IF NOT EXISTS public.group_join_requests (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  group_id UUID REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  message TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  requested_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  reviewed_at TIMESTAMP WITH TIME ZONE,
  reviewed_by UUID REFERENCES public.profiles(id),
  UNIQUE(group_id, user_id)
);

-- Create group_settings_permissions table for granular permissions
CREATE TABLE IF NOT EXISTS public.group_settings_permissions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  group_id UUID REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  can_edit_general BOOLEAN DEFAULT false,
  can_edit_appearance BOOLEAN DEFAULT false,
  can_manage_members BOOLEAN DEFAULT false,
  can_manage_permissions BOOLEAN DEFAULT false,
  granted_by UUID REFERENCES public.profiles(id),
  granted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(group_id, user_id)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_group_join_requests_group_id ON public.group_join_requests(group_id);
CREATE INDEX IF NOT EXISTS idx_group_join_requests_user_id ON public.group_join_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_group_join_requests_status ON public.group_join_requests(status);
CREATE INDEX IF NOT EXISTS idx_group_settings_permissions_group_id ON public.group_settings_permissions(group_id);
CREATE INDEX IF NOT EXISTS idx_group_settings_permissions_user_id ON public.group_settings_permissions(user_id);

-- Enable RLS on new tables
ALTER TABLE public.group_join_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_settings_permissions ENABLE ROW LEVEL SECURITY;

-- RLS Policies for group_join_requests
CREATE POLICY "Group members can view join requests" ON public.group_join_requests
  FOR SELECT USING (
    group_id IN (
      SELECT group_id FROM public.group_members 
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
    OR user_id = auth.uid()
  );

CREATE POLICY "Users can create join requests" ON public.group_join_requests
  FOR INSERT WITH CHECK (
    user_id = auth.uid()
    AND NOT EXISTS (
      SELECT 1 FROM public.group_members WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Admins can update join requests" ON public.group_join_requests
  FOR UPDATE USING (
    group_id IN (
      SELECT group_id FROM public.group_members 
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

-- RLS Policies for group_settings_permissions
CREATE POLICY "Group owners can manage permissions" ON public.group_settings_permissions
  FOR ALL USING (
    group_id IN (
      SELECT group_id FROM public.group_members 
      WHERE user_id = auth.uid() AND role = 'owner'
    )
  );

CREATE POLICY "Users can view their own permissions" ON public.group_settings_permissions
  FOR SELECT USING (user_id = auth.uid());

-- Function to update group member role (only owner can change roles)
CREATE OR REPLACE FUNCTION public.update_member_role(
  member_id UUID,
  new_role TEXT
)
RETURNS BOOLEAN AS $$
DECLARE
  current_user_id UUID;
  member_group_id UUID;
  current_user_role TEXT;
BEGIN
  current_user_id := auth.uid();
  
  -- Get the group_id and current user's role
  SELECT gm.group_id, current_gm.role INTO member_group_id, current_user_role
  FROM public.group_members gm
  LEFT JOIN public.group_members current_gm ON current_gm.group_id = gm.group_id AND current_gm.user_id = current_user_id
  WHERE gm.id = member_id;
  
  -- Only owners can change roles
  IF current_user_role != 'owner' THEN
    RAISE EXCEPTION 'Only group owners can change member roles';
  END IF;
  
  -- Can't change owner role
  IF new_role = 'owner' THEN
    RAISE EXCEPTION 'Cannot assign owner role to another member';
  END IF;
  
  -- Update the role
  UPDATE public.group_members
  SET role = new_role
  WHERE id = member_id;
  
  RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to kick member from group
CREATE OR REPLACE FUNCTION public.kick_group_member(
  member_id UUID
)
RETURNS BOOLEAN AS $$
DECLARE
  current_user_id UUID;
  member_group_id UUID;
  current_user_role TEXT;
  target_member_role TEXT;
  target_user_id UUID;
BEGIN
  current_user_id := auth.uid();
  
  -- Get the member info and current user's role
  SELECT gm.group_id, gm.role, gm.user_id, current_gm.role 
  INTO member_group_id, target_member_role, target_user_id, current_user_role
  FROM public.group_members gm
  LEFT JOIN public.group_members current_gm ON current_gm.group_id = gm.group_id AND current_gm.user_id = current_user_id
  WHERE gm.id = member_id;
  
  -- Can't kick yourself
  IF target_user_id = current_user_id THEN
    RAISE EXCEPTION 'You cannot kick yourself from the group';
  END IF;
  
  -- Can't kick the owner
  IF target_member_role = 'owner' THEN
    RAISE EXCEPTION 'Cannot kick the group owner';
  END IF;
  
  -- Only owners can kick admins, admins can kick members
  IF target_member_role = 'admin' AND current_user_role != 'owner' THEN
    RAISE EXCEPTION 'Only group owners can kick admins';
  END IF;
  
  -- Must be admin or owner to kick members
  IF current_user_role NOT IN ('owner', 'admin') THEN
    RAISE EXCEPTION 'Only group owners and admins can kick members';
  END IF;
  
  -- Remove the member
  DELETE FROM public.group_members WHERE id = member_id;
  
  RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to check if user has specific group permission
CREATE OR REPLACE FUNCTION public.has_group_permission(
  group_id_param UUID,
  permission_type TEXT
)
RETURNS BOOLEAN AS $$
DECLARE
  current_user_id UUID;
  user_role TEXT;
  has_permission BOOLEAN := false;
BEGIN
  current_user_id := auth.uid();
  
  -- Get user's role in the group
  SELECT role INTO user_role
  FROM public.group_members
  WHERE group_id = group_id_param AND user_id = current_user_id;
  
  -- Owner has all permissions
  IF user_role = 'owner' THEN
    RETURN true;
  END IF;
  
  -- Check specific permissions for admins
  IF user_role = 'admin' THEN
    SELECT 
      CASE 
        WHEN permission_type = 'edit_general' THEN COALESCE(can_edit_general, false)
        WHEN permission_type = 'edit_appearance' THEN COALESCE(can_edit_appearance, false)
        WHEN permission_type = 'manage_members' THEN COALESCE(can_manage_members, false)
        WHEN permission_type = 'manage_permissions' THEN COALESCE(can_manage_permissions, false)
        ELSE false
      END INTO has_permission
    FROM public.group_settings_permissions
    WHERE group_id = group_id_param AND user_id = current_user_id;
    
    -- If no specific permissions set, default to basic admin permissions
    IF has_permission IS NULL THEN
      has_permission := permission_type IN ('manage_members');
    END IF;
  END IF;
  
  RETURN COALESCE(has_permission, false);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant permissions
GRANT ALL ON public.group_join_requests TO service_role;
GRANT ALL ON public.group_settings_permissions TO service_role;
GRANT ALL ON public.group_join_requests TO authenticated;
GRANT ALL ON public.group_settings_permissions TO authenticated;

GRANT EXECUTE ON FUNCTION public.update_member_role(UUID, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.kick_group_member(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.has_group_permission(UUID, TEXT) TO service_role;

GRANT EXECUTE ON FUNCTION public.update_member_role(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.kick_group_member(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_group_permission(UUID, TEXT) TO authenticated;

-- Update existing group creators to have owner role
UPDATE public.group_members 
SET role = 'owner' 
WHERE user_id IN (
  SELECT creator_id FROM public.groups WHERE groups.id = group_members.group_id
) AND role = 'admin';

COMMIT;

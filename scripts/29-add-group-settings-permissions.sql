-- Script 29: Add Group Settings and Permissions System
-- This adds WhatsApp/Telegram-like group permission controls

-- Add permissions columns to groups table
ALTER TABLE public.groups ADD COLUMN IF NOT EXISTS settings JSONB DEFAULT '{
  "members_can_send_messages": true,
  "members_can_edit_group_info": false,
  "members_can_add_members": false,
  "admins_must_approve_members": false,
  "disappearing_messages": false,
  "disappearing_timer": null
}'::jsonb;

-- Add comment for documentation
COMMENT ON COLUMN public.groups.settings IS 'Group permission settings in JSON format';

-- Create index for better performance on settings queries
CREATE INDEX IF NOT EXISTS idx_groups_settings ON public.groups USING GIN (settings);

-- Add pending_members table for admin approval system
CREATE TABLE IF NOT EXISTS public.group_pending_members (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  group_id UUID REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  invited_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  invite_code_used TEXT,
  requested_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  UNIQUE(group_id, user_id)
);

-- Create indexes for pending_members
CREATE INDEX IF NOT EXISTS idx_group_pending_members_group_id ON public.group_pending_members(group_id);
CREATE INDEX IF NOT EXISTS idx_group_pending_members_user_id ON public.group_pending_members(user_id);
CREATE INDEX IF NOT EXISTS idx_group_pending_members_status ON public.group_pending_members(status);

-- Enable RLS for pending_members
ALTER TABLE public.group_pending_members ENABLE ROW LEVEL SECURITY;

-- RLS Policies for pending_members
CREATE POLICY "Group admins can view pending members" ON public.group_pending_members
  FOR SELECT USING (
    group_id IN (
      SELECT group_id FROM public.group_members 
      WHERE user_id = auth.uid() AND role IN ('admin', 'moderator')
    )
  );

CREATE POLICY "Users can view their own pending requests" ON public.group_pending_members
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Anyone can create pending requests" ON public.group_pending_members
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "Group admins can update pending members" ON public.group_pending_members
  FOR UPDATE USING (
    group_id IN (
      SELECT group_id FROM public.group_members 
      WHERE user_id = auth.uid() AND role IN ('admin', 'moderator')
    )
  );

-- Function to check if user can send messages
CREATE OR REPLACE FUNCTION public.can_user_send_message(
  group_id_param UUID,
  user_id_param UUID DEFAULT auth.uid()
)
RETURNS BOOLEAN AS $$
DECLARE
  group_settings JSONB;
  user_role TEXT;
BEGIN
  -- Get group settings
  SELECT settings INTO group_settings
  FROM public.groups
  WHERE id = group_id_param;
  
  -- Get user role in group
  SELECT role INTO user_role
  FROM public.group_members
  WHERE group_id = group_id_param AND user_id = user_id_param;
  
  -- If user is not a member, return false
  IF user_role IS NULL THEN
    RETURN FALSE;
  END IF;
  
  -- Admins and moderators can always send messages
  IF user_role IN ('admin', 'moderator') THEN
    RETURN TRUE;
  END IF;
  
  -- Check if members can send messages
  RETURN COALESCE((group_settings->>'members_can_send_messages')::boolean, true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to check if user can add members
CREATE OR REPLACE FUNCTION public.can_user_add_members(
  group_id_param UUID,
  user_id_param UUID DEFAULT auth.uid()
)
RETURNS BOOLEAN AS $$
DECLARE
  group_settings JSONB;
  user_role TEXT;
BEGIN
  -- Get group settings
  SELECT settings INTO group_settings
  FROM public.groups
  WHERE id = group_id_param;
  
  -- Get user role in group
  SELECT role INTO user_role
  FROM public.group_members
  WHERE group_id = group_id_param AND user_id = user_id_param;
  
  -- If user is not a member, return false
  IF user_role IS NULL THEN
    RETURN FALSE;
  END IF;
  
  -- Admins can always add members
  IF user_role = 'admin' THEN
    RETURN TRUE;
  END IF;
  
  -- Moderators can add members unless restricted
  IF user_role = 'moderator' THEN
    RETURN COALESCE((group_settings->>'members_can_add_members')::boolean, false);
  END IF;
  
  -- Check if members can add members
  RETURN COALESCE((group_settings->>'members_can_add_members')::boolean, false);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to check if user can edit group info
CREATE OR REPLACE FUNCTION public.can_user_edit_group_info(
  group_id_param UUID,
  user_id_param UUID DEFAULT auth.uid()
)
RETURNS BOOLEAN AS $$
DECLARE
  group_settings JSONB;
  user_role TEXT;
BEGIN
  -- Get group settings
  SELECT settings INTO group_settings
  FROM public.groups
  WHERE id = group_id_param;
  
  -- Get user role in group
  SELECT role INTO user_role
  FROM public.group_members
  WHERE group_id = group_id_param AND user_id = user_id_param;
  
  -- If user is not a member, return false
  IF user_role IS NULL THEN
    RETURN FALSE;
  END IF;
  
  -- Admins can always edit group info
  IF user_role = 'admin' THEN
    RETURN TRUE;
  END IF;
  
  -- Check if members can edit group info
  RETURN COALESCE((group_settings->>'members_can_edit_group_info')::boolean, false);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to update group settings (admin only)
CREATE OR REPLACE FUNCTION public.update_group_settings(
  group_id_param UUID,
  new_settings JSONB,
  user_id_param UUID DEFAULT auth.uid()
)
RETURNS BOOLEAN AS $$
DECLARE
  user_role TEXT;
BEGIN
  -- Check if user is admin
  SELECT role INTO user_role
  FROM public.group_members
  WHERE group_id = group_id_param AND user_id = user_id_param;
  
  IF user_role != 'admin' THEN
    RAISE EXCEPTION 'Only group admins can update settings';
  END IF;
  
  -- Update group settings
  UPDATE public.groups
  SET settings = new_settings, updated_at = NOW()
  WHERE id = group_id_param;
  
  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to update group info (name, description, avatar)
CREATE OR REPLACE FUNCTION public.update_group_info(
  group_id_param UUID,
  new_name TEXT DEFAULT NULL,
  new_description TEXT DEFAULT NULL,
  new_avatar_url TEXT DEFAULT NULL,
  user_id_param UUID DEFAULT auth.uid()
)
RETURNS BOOLEAN AS $$
BEGIN
  -- Check if user can edit group info
  IF NOT public.can_user_edit_group_info(group_id_param, user_id_param) THEN
    RAISE EXCEPTION 'You do not have permission to edit group information';
  END IF;
  
  -- Update group info
  UPDATE public.groups
  SET 
    name = COALESCE(new_name, name),
    description = COALESCE(new_description, description),
    avatar_url = COALESCE(new_avatar_url, avatar_url),
    updated_at = NOW()
  WHERE id = group_id_param;
  
  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to approve/reject pending member
CREATE OR REPLACE FUNCTION public.approve_pending_member(
  pending_id UUID,
  approve BOOLEAN,
  admin_user_id UUID DEFAULT auth.uid()
)
RETURNS BOOLEAN AS $$
DECLARE
  pending_record public.group_pending_members%ROWTYPE;
  admin_role TEXT;
BEGIN
  -- Get pending member record
  SELECT * INTO pending_record
  FROM public.group_pending_members
  WHERE id = pending_id;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pending member request not found';
  END IF;
  
  -- Check if user is admin
  SELECT role INTO admin_role
  FROM public.group_members
  WHERE group_id = pending_record.group_id AND user_id = admin_user_id;
  
  IF admin_role NOT IN ('admin', 'moderator') THEN
    RAISE EXCEPTION 'Only group admins can approve members';
  END IF;
  
  IF approve THEN
    -- Add user to group
    INSERT INTO public.group_members (group_id, user_id, role)
    VALUES (pending_record.group_id, pending_record.user_id, 'member');
    
    -- Update pending status
    UPDATE public.group_pending_members
    SET status = 'approved'
    WHERE id = pending_id;
  ELSE
    -- Update pending status to rejected
    UPDATE public.group_pending_members
    SET status = 'rejected'
    WHERE id = pending_id;
  END IF;
  
  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant permissions
GRANT ALL ON public.group_pending_members TO service_role;
GRANT ALL ON public.group_pending_members TO authenticated;

GRANT EXECUTE ON FUNCTION public.can_user_send_message(UUID, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.can_user_send_message(UUID, UUID) TO authenticated;

GRANT EXECUTE ON FUNCTION public.can_user_add_members(UUID, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.can_user_add_members(UUID, UUID) TO authenticated;

GRANT EXECUTE ON FUNCTION public.can_user_edit_group_info(UUID, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.can_user_edit_group_info(UUID, UUID) TO authenticated;

GRANT EXECUTE ON FUNCTION public.update_group_settings(UUID, JSONB, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.update_group_settings(UUID, JSONB, UUID) TO authenticated;

GRANT EXECUTE ON FUNCTION public.update_group_info(UUID, TEXT, TEXT, TEXT, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.update_group_info(UUID, TEXT, TEXT, TEXT, UUID) TO authenticated;

GRANT EXECUTE ON FUNCTION public.approve_pending_member(UUID, BOOLEAN, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.approve_pending_member(UUID, BOOLEAN, UUID) TO authenticated;

COMMIT;










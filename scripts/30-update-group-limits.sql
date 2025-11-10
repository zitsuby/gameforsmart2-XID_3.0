-- Script 30: Update Group Limits
-- Allow users to create max 2 groups and join max 15 groups

-- Remove unique constraint on user_id in group_members table
-- This allows users to be in multiple groups
ALTER TABLE public.group_members DROP CONSTRAINT IF EXISTS group_members_user_id_key;

-- Add constraint to limit max 2 groups per creator
-- This is enforced at application level but we can add a check function
CREATE OR REPLACE FUNCTION public.check_creator_group_limit()
RETURNS TRIGGER AS $$
DECLARE
  creator_group_count INTEGER;
BEGIN
  -- Check if user already created maximum groups (2)
  SELECT COUNT(*) INTO creator_group_count
  FROM public.groups
  WHERE creator_id = NEW.creator_id AND is_active = true;
  
  IF creator_group_count >= 2 THEN
    RAISE EXCEPTION 'User can only create maximum 2 groups';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Add constraint to limit max 15 group memberships per user
CREATE OR REPLACE FUNCTION public.check_member_group_limit()
RETURNS TRIGGER AS $$
DECLARE
  member_group_count INTEGER;
BEGIN
  -- Check if user already joined maximum groups (15)
  SELECT COUNT(*) INTO member_group_count
  FROM public.group_members
  WHERE user_id = NEW.user_id;
  
  IF member_group_count >= 15 THEN
    RAISE EXCEPTION 'User can only join maximum 15 groups';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers to enforce limits
DROP TRIGGER IF EXISTS trigger_check_creator_group_limit ON public.groups;
CREATE TRIGGER trigger_check_creator_group_limit
  BEFORE INSERT ON public.groups
  FOR EACH ROW
  EXECUTE FUNCTION public.check_creator_group_limit();

DROP TRIGGER IF EXISTS trigger_check_member_group_limit ON public.group_members;
CREATE TRIGGER trigger_check_member_group_limit
  BEFORE INSERT ON public.group_members
  FOR EACH ROW
  EXECUTE FUNCTION public.check_member_group_limit();

-- Update existing RLS policies to support multiple groups
-- Drop old policies that assumed 1 user = 1 group
DROP POLICY IF EXISTS "Users can create groups" ON public.groups;
CREATE POLICY "Users can create groups" ON public.groups
  FOR INSERT WITH CHECK (
    creator_id = auth.uid()
    -- Limit is enforced by trigger, not policy
  );

DROP POLICY IF EXISTS "Users can join groups" ON public.group_members;
CREATE POLICY "Users can join groups" ON public.group_members
  FOR INSERT WITH CHECK (
    user_id = auth.uid()
    -- Limit is enforced by trigger, not policy
  );

-- Update functions that assumed single group membership

-- Update join_group_by_code function to support multiple groups
CREATE OR REPLACE FUNCTION public.join_group_by_code(
  invite_code_param TEXT
)
RETURNS BOOLEAN AS $$
DECLARE
  target_group_id UUID;
  current_user_id UUID;
  member_count INTEGER;
  max_members_count INTEGER;
  user_group_count INTEGER;
  existing_membership UUID;
BEGIN
  current_user_id := auth.uid();
  
  -- Check if user is already in maximum groups (15)
  SELECT COUNT(*) INTO user_group_count
  FROM public.group_members 
  WHERE user_id = current_user_id;
  
  IF user_group_count >= 15 THEN
    RAISE EXCEPTION 'You can only join maximum 15 groups';
  END IF;
  
  -- Find the group
  SELECT id, max_members INTO target_group_id, max_members_count
  FROM public.groups 
  WHERE invite_code = invite_code_param AND is_active = true;
  
  IF target_group_id IS NULL THEN
    RAISE EXCEPTION 'Invalid invite code or group not found';
  END IF;
  
  -- Check if user is already in this specific group
  SELECT id INTO existing_membership
  FROM public.group_members
  WHERE group_id = target_group_id AND user_id = current_user_id;
  
  IF existing_membership IS NOT NULL THEN
    RAISE EXCEPTION 'You are already a member of this group';
  END IF;
  
  -- Check if group is full
  SELECT COUNT(*) INTO member_count
  FROM public.group_members
  WHERE group_id = target_group_id;
  
  IF member_count >= max_members_count THEN
    RAISE EXCEPTION 'Group is full';
  END IF;
  
  -- Join the group
  INSERT INTO public.group_members (
    group_id,
    user_id,
    role
  ) VALUES (
    target_group_id,
    current_user_id,
    'member'
  );
  
  RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Update create_group function to support multiple groups
CREATE OR REPLACE FUNCTION public.create_group(
  group_name TEXT,
  group_description TEXT DEFAULT NULL,
  group_avatar_url TEXT DEFAULT NULL,
  is_public_param BOOLEAN DEFAULT false
)
RETURNS UUID AS $$
DECLARE
  new_group_id UUID;
  current_user_id UUID;
  user_created_count INTEGER;
  user_member_count INTEGER;
BEGIN
  current_user_id := auth.uid();
  
  -- Check if user already created maximum groups (2)
  SELECT COUNT(*) INTO user_created_count
  FROM public.groups 
  WHERE creator_id = current_user_id AND is_active = true;
  
  IF user_created_count >= 2 THEN
    RAISE EXCEPTION 'You can only create maximum 2 groups';
  END IF;
  
  -- Check if user is already in maximum groups (15)
  SELECT COUNT(*) INTO user_member_count
  FROM public.group_members 
  WHERE user_id = current_user_id;
  
  IF user_member_count >= 15 THEN
    RAISE EXCEPTION 'You can only join maximum 15 groups';
  END IF;
  
  -- Create the group
  INSERT INTO public.groups (
    name,
    description,
    avatar_url,
    creator_id,
    invite_code,
    is_public
  ) VALUES (
    group_name,
    group_description,
    group_avatar_url,
    current_user_id,
    public.generate_group_invite_code(),
    is_public_param
  ) RETURNING id INTO new_group_id;
  
  -- Add creator as admin member
  INSERT INTO public.group_members (
    group_id,
    user_id,
    role
  ) VALUES (
    new_group_id,
    current_user_id,
    'admin'
  );
  
  RETURN new_group_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant permissions for new functions
GRANT EXECUTE ON FUNCTION public.check_creator_group_limit() TO service_role;
GRANT EXECUTE ON FUNCTION public.check_creator_group_limit() TO authenticated;

GRANT EXECUTE ON FUNCTION public.check_member_group_limit() TO service_role;
GRANT EXECUTE ON FUNCTION public.check_member_group_limit() TO authenticated;

GRANT EXECUTE ON FUNCTION public.join_group_by_code(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.join_group_by_code(TEXT) TO authenticated;

GRANT EXECUTE ON FUNCTION public.create_group(TEXT, TEXT, TEXT, BOOLEAN) TO service_role;
GRANT EXECUTE ON FUNCTION public.create_group(TEXT, TEXT, TEXT, BOOLEAN) TO authenticated;

-- Add indexes for better performance with multiple groups
CREATE INDEX IF NOT EXISTS idx_groups_creator_active ON public.groups (creator_id, is_active);
CREATE INDEX IF NOT EXISTS idx_group_members_user_id ON public.group_members (user_id);

COMMIT;
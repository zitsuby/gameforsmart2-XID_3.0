-- Script 31: Update Group Limits to 5 Created Groups
-- Allow users to create max 5 groups and join max 15 groups

-- Update creator group limit function to allow 5 groups
CREATE OR REPLACE FUNCTION public.check_creator_group_limit()
RETURNS TRIGGER AS $$
DECLARE
  creator_group_count INTEGER;
BEGIN
  -- Check if user already created maximum groups (5)
  SELECT COUNT(*) INTO creator_group_count
  FROM public.groups
  WHERE creator_id = NEW.creator_id AND is_active = true;
  
  IF creator_group_count >= 5 THEN
    RAISE EXCEPTION 'User can only create maximum 5 groups';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Update create_group function to support 5 groups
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
  
  -- Check if user already created maximum groups (5)
  SELECT COUNT(*) INTO user_created_count
  FROM public.groups 
  WHERE creator_id = current_user_id AND is_active = true;
  
  IF user_created_count >= 5 THEN
    RAISE EXCEPTION 'You can only create maximum 5 groups';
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

-- Grant permissions for updated functions
GRANT EXECUTE ON FUNCTION public.check_creator_group_limit() TO service_role;
GRANT EXECUTE ON FUNCTION public.check_creator_group_limit() TO authenticated;

GRANT EXECUTE ON FUNCTION public.create_group(TEXT, TEXT, TEXT, BOOLEAN) TO service_role;
GRANT EXECUTE ON FUNCTION public.create_group(TEXT, TEXT, TEXT, BOOLEAN) TO authenticated;

COMMIT;

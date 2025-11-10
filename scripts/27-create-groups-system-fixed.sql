-- Script 27: Create Groups System with 1 user = 1 group limitation (FIXED VERSION)
-- This script creates a complete group system where each user can only be in one group
-- and can create only one group

-- Create groups table
CREATE TABLE IF NOT EXISTS public.groups (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  avatar_url TEXT,
  creator_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  invite_code TEXT UNIQUE NOT NULL,
  max_members INTEGER DEFAULT 50,
  is_active BOOLEAN DEFAULT true,
  is_public BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create group_members table
CREATE TABLE IF NOT EXISTS public.group_members (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  group_id UUID REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT DEFAULT 'member' CHECK (role IN ('admin', 'moderator', 'member')),
  joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  -- Ensure one user can only be in one group
  UNIQUE(user_id)
);

-- Create group_messages table for group chat
CREATE TABLE IF NOT EXISTS public.group_messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  group_id UUID REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  message_text TEXT NOT NULL,
  message_type TEXT DEFAULT 'text' CHECK (message_type IN ('text', 'image', 'system')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create group_message_reads table for tracking read status
CREATE TABLE IF NOT EXISTS public.group_message_reads (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  group_id UUID REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  last_read_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(group_id, user_id)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_groups_creator_id ON public.groups(creator_id);
CREATE INDEX IF NOT EXISTS idx_groups_invite_code ON public.groups(invite_code);
CREATE INDEX IF NOT EXISTS idx_groups_is_active ON public.groups(is_active);
CREATE INDEX IF NOT EXISTS idx_group_members_group_id ON public.group_members(group_id);
CREATE INDEX IF NOT EXISTS idx_group_members_user_id ON public.group_members(user_id);
CREATE INDEX IF NOT EXISTS idx_group_messages_group_id ON public.group_messages(group_id);
CREATE INDEX IF NOT EXISTS idx_group_messages_created_at ON public.group_messages(created_at DESC);

-- Enable RLS
ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_message_reads ENABLE ROW LEVEL SECURITY;

-- RLS Policies for groups
CREATE POLICY "Users can view groups they are members of" ON public.groups
  FOR SELECT USING (
    id IN (SELECT group_id FROM public.group_members WHERE user_id = auth.uid())
    OR is_public = true
  );

CREATE POLICY "Users can create groups" ON public.groups
  FOR INSERT WITH CHECK (
    creator_id = auth.uid() 
    AND NOT EXISTS (
      SELECT 1 FROM public.groups WHERE creator_id = auth.uid() AND is_active = true
    )
  );

CREATE POLICY "Group creators can update their groups" ON public.groups
  FOR UPDATE USING (creator_id = auth.uid());

CREATE POLICY "Group creators can delete their groups" ON public.groups
  FOR DELETE USING (creator_id = auth.uid());

-- RLS Policies for group_members
CREATE POLICY "Users can view members of their groups" ON public.group_members
  FOR SELECT USING (
    group_id IN (SELECT group_id FROM public.group_members WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can join groups" ON public.group_members
  FOR INSERT WITH CHECK (
    user_id = auth.uid()
    AND NOT EXISTS (
      SELECT 1 FROM public.group_members WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can leave groups" ON public.group_members
  FOR DELETE USING (user_id = auth.uid());

CREATE POLICY "Group admins can manage members" ON public.group_members
  FOR ALL USING (
    group_id IN (
      SELECT group_id FROM public.group_members 
      WHERE user_id = auth.uid() AND role IN ('admin', 'moderator')
    )
  );

-- RLS Policies for group_messages
CREATE POLICY "Group members can view messages" ON public.group_messages
  FOR SELECT USING (
    group_id IN (SELECT group_id FROM public.group_members WHERE user_id = auth.uid())
  );

CREATE POLICY "Group members can send messages" ON public.group_messages
  FOR INSERT WITH CHECK (
    user_id = auth.uid()
    AND group_id IN (SELECT group_id FROM public.group_members WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can update their own messages" ON public.group_messages
  FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "Users can delete their own messages" ON public.group_messages
  FOR DELETE USING (user_id = auth.uid());

-- RLS Policies for group_message_reads
CREATE POLICY "Users can manage their own read status" ON public.group_message_reads
  FOR ALL USING (user_id = auth.uid());

-- Function to generate unique invite code
CREATE OR REPLACE FUNCTION public.generate_group_invite_code()
RETURNS TEXT AS $$
DECLARE
  code TEXT;
  exists BOOLEAN;
BEGIN
  LOOP
    code := UPPER(SUBSTRING(MD5(RANDOM()::TEXT) FROM 1 FOR 8));
    SELECT EXISTS(SELECT 1 FROM public.groups WHERE invite_code = code) INTO exists;
    IF NOT exists THEN
      EXIT;
    END IF;
  END LOOP;
  RETURN code;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to create a new group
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
BEGIN
  current_user_id := auth.uid();
  
  -- Check if user already has a group
  IF EXISTS (
    SELECT 1 FROM public.groups 
    WHERE creator_id = current_user_id AND is_active = true
  ) THEN
    RAISE EXCEPTION 'You can only create one group';
  END IF;
  
  -- Check if user is already in a group
  IF EXISTS (
    SELECT 1 FROM public.group_members 
    WHERE user_id = current_user_id
  ) THEN
    RAISE EXCEPTION 'You are already in a group. Leave your current group first.';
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

-- Function to join group by invite code
CREATE OR REPLACE FUNCTION public.join_group_by_code(
  invite_code_param TEXT
)
RETURNS BOOLEAN AS $$
DECLARE
  target_group_id UUID;
  current_user_id UUID;
  member_count INTEGER;
  max_members_count INTEGER;
BEGIN
  current_user_id := auth.uid();
  
  -- Check if user is already in a group
  IF EXISTS (
    SELECT 1 FROM public.group_members 
    WHERE user_id = current_user_id
  ) THEN
    RAISE EXCEPTION 'You are already in a group. Leave your current group first.';
  END IF;
  
  -- Find the group
  SELECT id, max_members INTO target_group_id, max_members_count
  FROM public.groups 
  WHERE invite_code = invite_code_param AND is_active = true;
  
  IF target_group_id IS NULL THEN
    RAISE EXCEPTION 'Invalid invite code or group not found';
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

-- Function to leave group
CREATE OR REPLACE FUNCTION public.leave_group()
RETURNS BOOLEAN AS $$
DECLARE
  current_user_id UUID;
  user_group_id UUID;
  user_role TEXT;
  member_count INTEGER;
BEGIN
  current_user_id := auth.uid();
  
  -- Get user's group and role
  SELECT group_id, role INTO user_group_id, user_role
  FROM public.group_members
  WHERE user_id = current_user_id;
  
  IF user_group_id IS NULL THEN
    RAISE EXCEPTION 'You are not in any group';
  END IF;
  
  -- Count remaining members
  SELECT COUNT(*) INTO member_count
  FROM public.group_members
  WHERE group_id = user_group_id;
  
  -- If user is admin and there are other members, transfer admin to another member
  IF user_role = 'admin' AND member_count > 1 THEN
    UPDATE public.group_members
    SET role = 'admin'
    WHERE id = (
      SELECT id FROM public.group_members 
      WHERE group_id = user_group_id 
        AND user_id != current_user_id
        AND role = 'member'
      ORDER BY joined_at ASC
      LIMIT 1
    );
  END IF;
  
  -- Remove user from group
  DELETE FROM public.group_members
  WHERE group_id = user_group_id AND user_id = current_user_id;
  
  -- If user was the last member, deactivate the group
  IF member_count = 1 THEN
    UPDATE public.groups
    SET is_active = false
    WHERE id = user_group_id;
  END IF;
  
  RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant permissions
GRANT ALL ON public.groups TO service_role;
GRANT ALL ON public.group_members TO service_role;
GRANT ALL ON public.group_messages TO service_role;
GRANT ALL ON public.group_message_reads TO service_role;

GRANT EXECUTE ON FUNCTION public.generate_group_invite_code() TO service_role;
GRANT EXECUTE ON FUNCTION public.create_group(TEXT, TEXT, TEXT, BOOLEAN) TO service_role;
GRANT EXECUTE ON FUNCTION public.join_group_by_code(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.leave_group() TO service_role;

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_groups_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_groups_updated_at
  BEFORE UPDATE ON public.groups
  FOR EACH ROW
  EXECUTE FUNCTION public.update_groups_updated_at();

CREATE TRIGGER trigger_update_group_messages_updated_at
  BEFORE UPDATE ON public.group_messages
  FOR EACH ROW
  EXECUTE FUNCTION public.update_groups_updated_at();

COMMIT;










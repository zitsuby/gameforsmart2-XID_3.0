-- Simple Groups System for Testing
-- Run this script first to create basic tables without complex functions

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

-- Simple RLS Policies for groups (allow all for now, can tighten later)
DROP POLICY IF EXISTS "Enable read access for all users" ON public.groups;
CREATE POLICY "Enable read access for all users" ON public.groups FOR SELECT USING (true);

DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON public.groups;
CREATE POLICY "Enable insert for authenticated users only" ON public.groups FOR INSERT WITH CHECK (auth.uid() = creator_id);

DROP POLICY IF EXISTS "Enable update for group creators" ON public.groups;
CREATE POLICY "Enable update for group creators" ON public.groups FOR UPDATE USING (auth.uid() = creator_id);

DROP POLICY IF EXISTS "Enable delete for group creators" ON public.groups;
CREATE POLICY "Enable delete for group creators" ON public.groups FOR DELETE USING (auth.uid() = creator_id);

-- Simple RLS Policies for group_members
DROP POLICY IF EXISTS "Enable read access for all users" ON public.group_members;
CREATE POLICY "Enable read access for all users" ON public.group_members FOR SELECT USING (true);

DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON public.group_members;
CREATE POLICY "Enable insert for authenticated users only" ON public.group_members FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Enable update for authenticated users" ON public.group_members;
CREATE POLICY "Enable update for authenticated users" ON public.group_members FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Enable delete for authenticated users" ON public.group_members;
CREATE POLICY "Enable delete for authenticated users" ON public.group_members FOR DELETE USING (auth.uid() = user_id);

-- Simple RLS Policies for group_messages
DROP POLICY IF EXISTS "Enable read access for group members" ON public.group_messages;
CREATE POLICY "Enable read access for group members" ON public.group_messages FOR SELECT USING (true);

DROP POLICY IF EXISTS "Enable insert for authenticated users" ON public.group_messages;
CREATE POLICY "Enable insert for authenticated users" ON public.group_messages FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Enable update for message owners" ON public.group_messages;
CREATE POLICY "Enable update for message owners" ON public.group_messages FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Enable delete for message owners" ON public.group_messages;
CREATE POLICY "Enable delete for message owners" ON public.group_messages FOR DELETE USING (auth.uid() = user_id);

-- Simple RLS Policies for group_message_reads
DROP POLICY IF EXISTS "Enable all for authenticated users" ON public.group_message_reads;
CREATE POLICY "Enable all for authenticated users" ON public.group_message_reads FOR ALL USING (auth.uid() = user_id);

-- Grant permissions
GRANT ALL ON public.groups TO service_role;
GRANT ALL ON public.group_members TO service_role;
GRANT ALL ON public.group_messages TO service_role;
GRANT ALL ON public.group_message_reads TO service_role;

-- Grant permissions to authenticated users
GRANT ALL ON public.groups TO authenticated;
GRANT ALL ON public.group_members TO authenticated;
GRANT ALL ON public.group_messages TO authenticated;
GRANT ALL ON public.group_message_reads TO authenticated;

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_groups_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_groups_updated_at ON public.groups;
CREATE TRIGGER trigger_update_groups_updated_at
  BEFORE UPDATE ON public.groups
  FOR EACH ROW
  EXECUTE FUNCTION public.update_groups_updated_at();

DROP TRIGGER IF EXISTS trigger_update_group_messages_updated_at ON public.group_messages;
CREATE TRIGGER trigger_update_group_messages_updated_at
  BEFORE UPDATE ON public.group_messages
  FOR EACH ROW
  EXECUTE FUNCTION public.update_groups_updated_at();

COMMIT;










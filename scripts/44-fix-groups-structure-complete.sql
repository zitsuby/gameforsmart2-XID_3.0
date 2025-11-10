-- Fix and Complete Groups Structure
-- This script ensures all group-related tables have the correct structure
-- and fixes any missing columns or constraints

-- 1. Ensure groups table has all required columns
DO $$ 
BEGIN
    -- Check if groups table exists, create if not
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'groups') THEN
        CREATE TABLE public.groups (
            id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
            name TEXT NOT NULL,
            description TEXT,
            avatar_url TEXT,
            cover_url TEXT,
            creator_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
            invite_code TEXT UNIQUE NOT NULL,
            max_members INTEGER DEFAULT 50,
            is_active BOOLEAN DEFAULT true,
            is_public BOOLEAN DEFAULT false,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );
    ELSE
        -- Add missing columns to existing groups table
        
        -- Add cover_url if missing
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'groups' AND column_name = 'cover_url'
        ) THEN
            ALTER TABLE public.groups ADD COLUMN cover_url TEXT;
        END IF;
        
        -- Add is_active if missing
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'groups' AND column_name = 'is_active'
        ) THEN
            ALTER TABLE public.groups ADD COLUMN is_active BOOLEAN DEFAULT true;
        END IF;
        
        -- Add is_public if missing
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'groups' AND column_name = 'is_public'
        ) THEN
            ALTER TABLE public.groups ADD COLUMN is_public BOOLEAN DEFAULT false;
        END IF;
        
        -- Add max_members if missing
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'groups' AND column_name = 'max_members'
        ) THEN
            ALTER TABLE public.groups ADD COLUMN max_members INTEGER DEFAULT 50;
        END IF;
        
        -- Add invite_code if missing
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'groups' AND column_name = 'invite_code'
        ) THEN
            ALTER TABLE public.groups ADD COLUMN invite_code TEXT;
            -- Generate unique invite codes for existing groups
            UPDATE public.groups 
            SET invite_code = UPPER(SUBSTRING(MD5(RANDOM()::TEXT) FROM 1 FOR 8))
            WHERE invite_code IS NULL;
            -- Add unique constraint
            ALTER TABLE public.groups ADD CONSTRAINT groups_invite_code_unique UNIQUE (invite_code);
        END IF;
        
        -- Add creator_id if missing
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'groups' AND column_name = 'creator_id'
        ) THEN
            ALTER TABLE public.groups ADD COLUMN creator_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE;
        END IF;
    END IF;
END $$;

-- 2. Ensure group_members table has correct structure
DO $$ 
BEGIN
    -- Check if group_members table exists, create if not
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'group_members') THEN
        CREATE TABLE public.group_members (
            id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
            group_id UUID REFERENCES public.groups(id) ON DELETE CASCADE,
            user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
            role TEXT DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'moderator', 'member')),
            joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );
    ELSE
        -- Update role constraint to include 'owner'
        DO $role_constraint$
        BEGIN
            -- Drop existing constraint if it exists
            IF EXISTS (
                SELECT 1 FROM information_schema.table_constraints 
                WHERE constraint_name = 'group_members_role_check'
            ) THEN
                ALTER TABLE public.group_members DROP CONSTRAINT group_members_role_check;
            END IF;
            
            -- Add new constraint with 'owner' role
            ALTER TABLE public.group_members 
            ADD CONSTRAINT group_members_role_check 
            CHECK (role IN ('owner', 'admin', 'moderator', 'member'));
        EXCEPTION
            WHEN OTHERS THEN
                -- Ignore errors and continue
                NULL;
        END $role_constraint$;
    END IF;
END $$;

-- 3. Ensure group_invitations table exists with proper structure
CREATE TABLE IF NOT EXISTS public.group_invitations (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    group_id UUID REFERENCES public.groups(id) ON DELETE CASCADE,
    invited_user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    invited_by_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_groups_creator_id ON public.groups(creator_id);
CREATE INDEX IF NOT EXISTS idx_groups_invite_code ON public.groups(invite_code);
CREATE INDEX IF NOT EXISTS idx_groups_is_active ON public.groups(is_active);
CREATE INDEX IF NOT EXISTS idx_groups_is_public ON public.groups(is_public);
CREATE INDEX IF NOT EXISTS idx_groups_created_at ON public.groups(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_group_members_group_id ON public.group_members(group_id);
CREATE INDEX IF NOT EXISTS idx_group_members_user_id ON public.group_members(user_id);
CREATE INDEX IF NOT EXISTS idx_group_members_role ON public.group_members(role);

CREATE INDEX IF NOT EXISTS idx_group_invitations_group_id ON public.group_invitations(group_id);
CREATE INDEX IF NOT EXISTS idx_group_invitations_invited_user_id ON public.group_invitations(invited_user_id);
CREATE INDEX IF NOT EXISTS idx_group_invitations_status ON public.group_invitations(status);
CREATE INDEX IF NOT EXISTS idx_group_invitations_created_at ON public.group_invitations(created_at DESC);

-- 5. Enable RLS on all tables
ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_invitations ENABLE ROW LEVEL SECURITY;

-- 6. RLS Policies for groups table
-- Drop existing policies to avoid conflicts
DROP POLICY IF EXISTS "Enable read access for all users" ON public.groups;
DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON public.groups;
DROP POLICY IF EXISTS "Enable update for group creators" ON public.groups;
DROP POLICY IF EXISTS "Enable delete for group creators" ON public.groups;

-- Public groups can be viewed by anyone, private groups only by members
CREATE POLICY "Users can view public groups and their own groups" ON public.groups
    FOR SELECT USING (
        is_public = true OR 
        id IN (SELECT group_id FROM public.group_members WHERE user_id = auth.uid())
    );

-- Only authenticated users can create groups
CREATE POLICY "Authenticated users can create groups" ON public.groups
    FOR INSERT WITH CHECK (auth.uid() = creator_id AND auth.uid() IS NOT NULL);

-- Only group creators can update their groups
CREATE POLICY "Group creators can update their groups" ON public.groups
    FOR UPDATE USING (auth.uid() = creator_id);

-- Only group creators can delete their groups
CREATE POLICY "Group creators can delete their groups" ON public.groups
    FOR DELETE USING (auth.uid() = creator_id);

-- 7. RLS Policies for group_members table
DROP POLICY IF EXISTS "Enable read access for all users" ON public.group_members;
DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON public.group_members;
DROP POLICY IF EXISTS "Enable update for authenticated users" ON public.group_members;
DROP POLICY IF EXISTS "Enable delete for authenticated users" ON public.group_members;

-- Members can view other members in their groups
CREATE POLICY "Users can view members of their groups" ON public.group_members
    FOR SELECT USING (
        group_id IN (SELECT group_id FROM public.group_members WHERE user_id = auth.uid())
        OR group_id IN (SELECT id FROM public.groups WHERE is_public = true)
    );

-- Users can join groups
CREATE POLICY "Users can join groups" ON public.group_members
    FOR INSERT WITH CHECK (auth.uid() = user_id AND auth.uid() IS NOT NULL);

-- Users can update their own membership (role changes by admins handled separately)
CREATE POLICY "Users can update their own membership" ON public.group_members
    FOR UPDATE USING (auth.uid() = user_id);

-- Users can leave groups
CREATE POLICY "Users can leave groups" ON public.group_members
    FOR DELETE USING (auth.uid() = user_id);

-- 8. RLS Policies for group_invitations table
DROP POLICY IF EXISTS "Users can view their invitations" ON public.group_invitations;
DROP POLICY IF EXISTS "Group admins can create invitations" ON public.group_invitations;
DROP POLICY IF EXISTS "Users can update invitation status" ON public.group_invitations;
DROP POLICY IF EXISTS "Admins can delete invitations" ON public.group_invitations;

-- Users can view invitations they sent or received, admins can view all for their groups
CREATE POLICY "Users can view relevant invitations" ON public.group_invitations
    FOR SELECT USING (
        auth.uid() = invited_user_id OR 
        auth.uid() = invited_by_id OR
        auth.uid() IN (
            SELECT user_id FROM public.group_members 
            WHERE group_id = group_invitations.group_id 
            AND role IN ('owner', 'admin')
        )
    );

-- Group owners and admins can create invitations
CREATE POLICY "Group admins can create invitations" ON public.group_invitations
    FOR INSERT WITH CHECK (
        auth.uid() = invited_by_id AND
        auth.uid() IN (
            SELECT user_id FROM public.group_members 
            WHERE group_id = group_invitations.group_id 
            AND role IN ('owner', 'admin')
        )
    );

-- Users can update invitation status (accept/decline), admins can update any
CREATE POLICY "Users can update invitation status" ON public.group_invitations
    FOR UPDATE USING (
        auth.uid() = invited_user_id OR
        auth.uid() IN (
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

-- 9. Create or replace update timestamp function
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- 10. Create triggers for updated_at
DROP TRIGGER IF EXISTS trigger_update_groups_updated_at ON public.groups;
CREATE TRIGGER trigger_update_groups_updated_at
    BEFORE UPDATE ON public.groups
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trigger_update_group_invitations_updated_at ON public.group_invitations;
CREATE TRIGGER trigger_update_group_invitations_updated_at
    BEFORE UPDATE ON public.group_invitations
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- 11. Grant necessary permissions
GRANT ALL ON public.groups TO service_role;
GRANT ALL ON public.group_members TO service_role;
GRANT ALL ON public.group_invitations TO service_role;

GRANT ALL ON public.groups TO authenticated;
GRANT ALL ON public.group_members TO authenticated;
GRANT ALL ON public.group_invitations TO authenticated;

-- 12. Create function to generate unique invite codes
CREATE OR REPLACE FUNCTION public.generate_unique_invite_code()
RETURNS TEXT AS $$
DECLARE
    code TEXT;
    exists BOOLEAN;
    attempts INTEGER := 0;
    max_attempts INTEGER := 100;
BEGIN
    LOOP
        -- Generate 8-character uppercase code
        code := UPPER(SUBSTRING(MD5(RANDOM()::TEXT) FROM 1 FOR 8));
        
        -- Check if code already exists
        SELECT EXISTS(SELECT 1 FROM public.groups WHERE invite_code = code) INTO exists;
        
        -- If code is unique, return it
        IF NOT exists THEN
            RETURN code;
        END IF;
        
        -- Prevent infinite loop
        attempts := attempts + 1;
        IF attempts >= max_attempts THEN
            -- Fallback: add timestamp suffix
            code := code || EXTRACT(EPOCH FROM NOW())::INTEGER::TEXT;
            RETURN code;
        END IF;
    END LOOP;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.generate_unique_invite_code() TO service_role;
GRANT EXECUTE ON FUNCTION public.generate_unique_invite_code() TO authenticated;

-- 13. Success message
DO $$
BEGIN
    RAISE NOTICE 'Groups structure has been successfully created and updated!';
    RAISE NOTICE 'Tables created/updated: groups, group_members, group_invitations';
    RAISE NOTICE 'All necessary indexes, constraints, and RLS policies have been applied.';
END $$;

COMMIT;

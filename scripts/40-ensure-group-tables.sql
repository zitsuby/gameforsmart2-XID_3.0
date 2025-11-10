-- Ensure all group-related tables exist with proper structure
-- This script creates missing tables and fixes common issues

-- 1. Ensure group_invitations table exists with all required columns
CREATE TABLE IF NOT EXISTS group_invitations (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    group_id UUID,
    invited_user_id UUID,
    invited_by_id UUID,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 1.1. Add missing columns if they don't exist
DO $$ 
BEGIN
    -- Add group_id column if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'group_invitations' AND column_name = 'group_id'
    ) THEN
        ALTER TABLE group_invitations ADD COLUMN group_id UUID;
    END IF;
    
    -- Add invited_user_id column if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'group_invitations' AND column_name = 'invited_user_id'
    ) THEN
        ALTER TABLE group_invitations ADD COLUMN invited_user_id UUID;
    END IF;
    
    -- Add invited_by_id column if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'group_invitations' AND column_name = 'invited_by_id'
    ) THEN
        ALTER TABLE group_invitations ADD COLUMN invited_by_id UUID;
    END IF;
    
    -- Add status column if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'group_invitations' AND column_name = 'status'
    ) THEN
        ALTER TABLE group_invitations ADD COLUMN status TEXT DEFAULT 'pending';
        ALTER TABLE group_invitations ADD CONSTRAINT group_invitations_status_check 
            CHECK (status IN ('pending', 'accepted', 'declined'));
    END IF;
    
    -- Add timestamps if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'group_invitations' AND column_name = 'created_at'
    ) THEN
        ALTER TABLE group_invitations ADD COLUMN created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
    END IF;
    
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'group_invitations' AND column_name = 'updated_at'
    ) THEN
        ALTER TABLE group_invitations ADD COLUMN updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
    END IF;
END $$;

-- 2. Add foreign key constraints if they don't exist (only after ensuring columns exist)
DO $$ 
BEGIN
    -- Only add constraints if the columns exist and tables are available
    
    -- Check if groups table exists
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'groups') AND
       EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'group_invitations' AND column_name = 'group_id') THEN
        
        -- Add foreign key to groups table
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.table_constraints 
            WHERE constraint_name = 'group_invitations_group_id_fkey'
        ) THEN
            ALTER TABLE group_invitations 
            ADD CONSTRAINT group_invitations_group_id_fkey 
            FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE;
        END IF;
    END IF;

    -- Check if profiles table exists  
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'profiles') AND
       EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'group_invitations' AND column_name = 'invited_user_id') THEN
        
        -- Add foreign key to profiles table for invited user
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.table_constraints 
            WHERE constraint_name = 'group_invitations_invited_user_id_fkey'
        ) THEN
            ALTER TABLE group_invitations 
            ADD CONSTRAINT group_invitations_invited_user_id_fkey 
            FOREIGN KEY (invited_user_id) REFERENCES profiles(id) ON DELETE CASCADE;
        END IF;
    END IF;

    -- Check if profiles table exists for inviting user
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'profiles') AND
       EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'group_invitations' AND column_name = 'invited_by_id') THEN
        
        -- Add foreign key to profiles table for inviting user  
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.table_constraints 
            WHERE constraint_name = 'group_invitations_invited_by_id_fkey'
        ) THEN
            ALTER TABLE group_invitations 
            ADD CONSTRAINT group_invitations_invited_by_id_fkey 
            FOREIGN KEY (invited_by_id) REFERENCES profiles(id) ON DELETE CASCADE;
        END IF;
    END IF;
END $$;

-- 3. Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_group_invitations_group_id ON group_invitations(group_id);
CREATE INDEX IF NOT EXISTS idx_group_invitations_invited_user_id ON group_invitations(invited_user_id);
CREATE INDEX IF NOT EXISTS idx_group_invitations_status ON group_invitations(status);
CREATE INDEX IF NOT EXISTS idx_group_invitations_created_at ON group_invitations(created_at);

-- 4. Ensure storage bucket exists (this might need to be run separately)
-- Note: Storage buckets are created via Supabase API, not SQL

-- 5. Add RLS policies for group_invitations
ALTER TABLE group_invitations ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view invitations they sent or received
DROP POLICY IF EXISTS "Users can view their invitations" ON group_invitations;
CREATE POLICY "Users can view their invitations" ON group_invitations
    FOR SELECT USING (
        auth.uid() = invited_user_id OR 
        auth.uid() = invited_by_id OR
        auth.uid() IN (
            SELECT user_id FROM group_members 
            WHERE group_id = group_invitations.group_id 
            AND role IN ('owner', 'admin')
        )
    );

-- Policy: Only group admins/owners can create invitations
DROP POLICY IF EXISTS "Group admins can create invitations" ON group_invitations;
CREATE POLICY "Group admins can create invitations" ON group_invitations
    FOR INSERT WITH CHECK (
        auth.uid() = invited_by_id AND
        auth.uid() IN (
            SELECT user_id FROM group_members 
            WHERE group_id = group_invitations.group_id 
            AND role IN ('owner', 'admin')
        )
    );

-- Policy: Users can update their own invitation status, admins can update any
DROP POLICY IF EXISTS "Users can update invitation status" ON group_invitations;
CREATE POLICY "Users can update invitation status" ON group_invitations
    FOR UPDATE USING (
        auth.uid() = invited_user_id OR
        auth.uid() IN (
            SELECT user_id FROM group_members 
            WHERE group_id = group_invitations.group_id 
            AND role IN ('owner', 'admin')
        )
    );

-- Policy: Only admins can delete invitations
DROP POLICY IF EXISTS "Admins can delete invitations" ON group_invitations;
CREATE POLICY "Admins can delete invitations" ON group_invitations
    FOR DELETE USING (
        auth.uid() IN (
            SELECT user_id FROM group_members 
            WHERE group_id = group_invitations.group_id 
            AND role IN ('owner', 'admin')
        )
    );

-- 6. Create trigger for updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

DROP TRIGGER IF EXISTS update_group_invitations_updated_at ON group_invitations;
CREATE TRIGGER update_group_invitations_updated_at
    BEFORE UPDATE ON group_invitations
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- 7. Add cover_url column to groups table if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'groups' AND column_name = 'cover_url'
    ) THEN
        ALTER TABLE groups ADD COLUMN cover_url TEXT;
    END IF;
END $$;

-- Success message
SELECT 'Group tables and constraints created successfully!' as status;

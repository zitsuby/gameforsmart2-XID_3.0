-- Simple fix for group invitations table
-- Run this if the main script fails

-- Step 1: Drop existing table if it exists with wrong structure
DROP TABLE IF EXISTS group_invitations CASCADE;

-- Step 2: Create fresh table with all columns
CREATE TABLE group_invitations (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    group_id UUID NOT NULL,
    invited_user_id UUID NOT NULL,
    invited_by_id UUID NOT NULL,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Step 3: Add foreign key constraints (only if referenced tables exist)
DO $$ 
BEGIN
    -- Add group_id foreign key if groups table exists
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'groups') THEN
        ALTER TABLE group_invitations 
        ADD CONSTRAINT group_invitations_group_id_fkey 
        FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE;
    END IF;

    -- Add invited_user_id foreign key if profiles table exists
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'profiles') THEN
        ALTER TABLE group_invitations 
        ADD CONSTRAINT group_invitations_invited_user_id_fkey 
        FOREIGN KEY (invited_user_id) REFERENCES profiles(id) ON DELETE CASCADE;
        
        ALTER TABLE group_invitations 
        ADD CONSTRAINT group_invitations_invited_by_id_fkey 
        FOREIGN KEY (invited_by_id) REFERENCES profiles(id) ON DELETE CASCADE;
    END IF;
EXCEPTION
    WHEN OTHERS THEN
        -- If foreign keys fail, continue without them
        RAISE NOTICE 'Foreign key constraints skipped: %', SQLERRM;
END $$;

-- Step 4: Add indexes
CREATE INDEX IF NOT EXISTS idx_group_invitations_group_id ON group_invitations(group_id);
CREATE INDEX IF NOT EXISTS idx_group_invitations_invited_user_id ON group_invitations(invited_user_id);
CREATE INDEX IF NOT EXISTS idx_group_invitations_status ON group_invitations(status);
CREATE INDEX IF NOT EXISTS idx_group_invitations_created_at ON group_invitations(created_at);

-- Step 5: Enable RLS
ALTER TABLE group_invitations ENABLE ROW LEVEL SECURITY;

-- Step 6: Add RLS policies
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

DROP POLICY IF EXISTS "Admins can delete invitations" ON group_invitations;
CREATE POLICY "Admins can delete invitations" ON group_invitations
    FOR DELETE USING (
        auth.uid() IN (
            SELECT user_id FROM group_members 
            WHERE group_id = group_invitations.group_id 
            AND role IN ('owner', 'admin')
        )
    );

-- Step 7: Add trigger for updated_at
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

-- Step 8: Add cover_url to groups table if missing
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'groups') AND
       NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'groups' AND column_name = 'cover_url'
    ) THEN
        ALTER TABLE groups ADD COLUMN cover_url TEXT;
    END IF;
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Could not add cover_url column: %', SQLERRM;
END $$;

-- Success message
SELECT 'Group invitations table created successfully!' as status;

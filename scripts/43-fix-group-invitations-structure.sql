-- Fix group_invitations table structure to be consistent
-- This script ensures the table has the correct column names

-- Check current table structure
SELECT 
    column_name, 
    data_type, 
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name = 'group_invitations' 
ORDER BY ordinal_position;

-- Step 1: Rename columns if they exist with old names
DO $$ 
BEGIN
    -- Rename invitee_id to invited_user_id if needed
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'group_invitations' AND column_name = 'invitee_id'
    ) AND NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'group_invitations' AND column_name = 'invited_user_id'
    ) THEN
        ALTER TABLE group_invitations RENAME COLUMN invitee_id TO invited_user_id;
        RAISE NOTICE 'Renamed invitee_id to invited_user_id';
    END IF;
    
    -- Rename inviter_id to invited_by_id if needed
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'group_invitations' AND column_name = 'inviter_id'
    ) AND NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'group_invitations' AND column_name = 'invited_by_id'
    ) THEN
        ALTER TABLE group_invitations RENAME COLUMN inviter_id TO invited_by_id;
        RAISE NOTICE 'Renamed inviter_id to invited_by_id';
    END IF;
END $$;

-- Step 2: Add missing columns if they don't exist
DO $$ 
BEGIN
    -- Add invited_user_id if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'group_invitations' AND column_name = 'invited_user_id'
    ) THEN
        ALTER TABLE group_invitations ADD COLUMN invited_user_id UUID;
        RAISE NOTICE 'Added invited_user_id column';
    END IF;
    
    -- Add invited_by_id if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'group_invitations' AND column_name = 'invited_by_id'
    ) THEN
        ALTER TABLE group_invitations ADD COLUMN invited_by_id UUID;
        RAISE NOTICE 'Added invited_by_id column';
    END IF;
    
    -- Add group_id if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'group_invitations' AND column_name = 'group_id'
    ) THEN
        ALTER TABLE group_invitations ADD COLUMN group_id UUID;
        RAISE NOTICE 'Added group_id column';
    END IF;
    
    -- Add status if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'group_invitations' AND column_name = 'status'
    ) THEN
        ALTER TABLE group_invitations ADD COLUMN status TEXT DEFAULT 'pending';
        ALTER TABLE group_invitations ADD CONSTRAINT group_invitations_status_check 
            CHECK (status IN ('pending', 'accepted', 'declined'));
        RAISE NOTICE 'Added status column';
    END IF;
    
    -- Add timestamps if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'group_invitations' AND column_name = 'created_at'
    ) THEN
        ALTER TABLE group_invitations ADD COLUMN created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
        RAISE NOTICE 'Added created_at column';
    END IF;
    
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'group_invitations' AND column_name = 'updated_at'
    ) THEN
        ALTER TABLE group_invitations ADD COLUMN updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
        RAISE NOTICE 'Added updated_at column';
    END IF;
END $$;

-- Step 3: Update foreign key constraints with new column names
DO $$ 
BEGIN
    -- Drop old foreign key constraints if they exist
    ALTER TABLE group_invitations DROP CONSTRAINT IF EXISTS group_invitations_group_id_fkey;
    ALTER TABLE group_invitations DROP CONSTRAINT IF EXISTS group_invitations_invitee_id_fkey;
    ALTER TABLE group_invitations DROP CONSTRAINT IF EXISTS group_invitations_inviter_id_fkey;
    
    -- Add new foreign key constraints
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'groups') THEN
        ALTER TABLE group_invitations 
        ADD CONSTRAINT group_invitations_group_id_fkey 
        FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE;
        RAISE NOTICE 'Added group_id foreign key';
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'profiles') THEN
        ALTER TABLE group_invitations 
        ADD CONSTRAINT group_invitations_invited_user_id_fkey 
        FOREIGN KEY (invited_user_id) REFERENCES profiles(id) ON DELETE CASCADE;
        
        ALTER TABLE group_invitations 
        ADD CONSTRAINT group_invitations_invited_by_id_fkey 
        FOREIGN KEY (invited_by_id) REFERENCES profiles(id) ON DELETE CASCADE;
        RAISE NOTICE 'Added user foreign keys';
    END IF;
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Error with foreign keys (continuing): %', SQLERRM;
END $$;

-- Step 4: Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_group_invitations_invited_user_id ON group_invitations(invited_user_id);
CREATE INDEX IF NOT EXISTS idx_group_invitations_invited_by_id ON group_invitations(invited_by_id);
CREATE INDEX IF NOT EXISTS idx_group_invitations_group_id ON group_invitations(group_id);
CREATE INDEX IF NOT EXISTS idx_group_invitations_status ON group_invitations(status);
CREATE INDEX IF NOT EXISTS idx_group_invitations_user_status ON group_invitations(invited_user_id, status);

-- Final check - show the structure
SELECT 
    column_name, 
    data_type, 
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name = 'group_invitations' 
ORDER BY ordinal_position;

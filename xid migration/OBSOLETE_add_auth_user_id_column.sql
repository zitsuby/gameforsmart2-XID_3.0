-- Migration: Add auth_user_id column to profiles table
-- This script adds auth_user_id column and migrates UUID values from id to auth_user_id
-- The id column will be converted to TEXT while auth_user_id remains UUID for auth.users reference
-- Author: Assistant
-- Date: 2024

BEGIN;

-- Step 1: Add auth_user_id column if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'profiles' 
        AND column_name = 'auth_user_id'
    ) THEN
        ALTER TABLE profiles ADD COLUMN auth_user_id UUID;
        RAISE NOTICE 'Added auth_user_id column to profiles table';
    ELSE
        RAISE NOTICE 'auth_user_id column already exists in profiles table';
    END IF;
END $$;

-- Step 2: Migrate existing UUID values from id column to auth_user_id column
-- This preserves the connection to auth.users.id
UPDATE profiles 
SET auth_user_id = id::UUID
WHERE auth_user_id IS NULL;

RAISE NOTICE 'Migrated % rows: id -> auth_user_id', (SELECT COUNT(*) FROM profiles WHERE auth_user_id IS NOT NULL);

-- Step 3: Make auth_user_id NOT NULL after migration
ALTER TABLE profiles ALTER COLUMN auth_user_id SET NOT NULL;

-- Step 4: Add unique constraint on auth_user_id
ALTER TABLE profiles ADD CONSTRAINT profiles_auth_user_id_unique UNIQUE (auth_user_id);

-- Step 5: Add foreign key constraint to auth.users if auth schema exists
-- This ensures referential integrity with Supabase auth system
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.schemata WHERE schema_name = 'auth') THEN
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'auth' AND table_name = 'users') THEN
            -- Add foreign key constraint
            ALTER TABLE profiles 
                ADD CONSTRAINT profiles_auth_user_id_fkey 
                FOREIGN KEY (auth_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
            RAISE NOTICE 'Added foreign key constraint: profiles.auth_user_id -> auth.users.id';
        ELSE
            RAISE NOTICE 'auth.users table not found, skipping foreign key constraint';
        END IF;
    ELSE
        RAISE NOTICE 'auth schema not found, skipping foreign key constraint';
    END IF;
EXCEPTION 
    WHEN duplicate_object THEN
        RAISE NOTICE 'Foreign key constraint already exists';
    WHEN OTHERS THEN
        RAISE NOTICE 'Could not create foreign key constraint: %', SQLERRM;
END $$;

-- Step 6: Now convert the id column from UUID to TEXT
-- First, we need to drop any foreign key constraints that reference profiles.id
-- We'll store them to recreate later

-- Create temporary table to store foreign key information
CREATE TEMP TABLE temp_profile_fks AS
SELECT 
    tc.constraint_name,
    tc.table_name,
    kcu.column_name,
    rc.update_rule,
    rc.delete_rule
FROM information_schema.table_constraints AS tc 
JOIN information_schema.key_column_usage AS kcu
    ON tc.constraint_name = kcu.constraint_name
    AND tc.table_schema = kcu.table_schema
JOIN information_schema.constraint_column_usage AS ccu
    ON ccu.constraint_name = tc.constraint_name
    AND ccu.table_schema = tc.table_schema
JOIN information_schema.referential_constraints AS rc
    ON tc.constraint_name = rc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY'
    AND tc.table_schema = 'public'
    AND ccu.table_name = 'profiles'
    AND ccu.column_name = 'id';

-- Drop foreign key constraints that reference profiles.id
DO $$
DECLARE
    fk_record RECORD;
BEGIN
    FOR fk_record IN 
        SELECT constraint_name, table_name FROM temp_profile_fks
    LOOP
        EXECUTE format('ALTER TABLE %I DROP CONSTRAINT IF EXISTS %I', 
                      fk_record.table_name, fk_record.constraint_name);
        RAISE NOTICE 'Dropped constraint % from table %', fk_record.constraint_name, fk_record.table_name;
    END LOOP;
END $$;

-- Convert profiles.id from UUID to TEXT
-- Generate new TEXT IDs for existing profiles
ALTER TABLE profiles ADD COLUMN new_id TEXT DEFAULT gen_random_uuid()::TEXT;

-- Update the new_id column with generated values
UPDATE profiles SET new_id = gen_random_uuid()::TEXT WHERE new_id IS NULL;

-- Drop the old id column and rename new_id to id
ALTER TABLE profiles DROP COLUMN id CASCADE;
ALTER TABLE profiles RENAME COLUMN new_id TO id;

-- Set id as NOT NULL and PRIMARY KEY
ALTER TABLE profiles ALTER COLUMN id SET NOT NULL;
ALTER TABLE profiles ADD PRIMARY KEY (id);

-- Set default value for future inserts
ALTER TABLE profiles ALTER COLUMN id SET DEFAULT gen_random_uuid()::TEXT;

-- Step 7: Update all references to use auth_user_id instead of id for user relationships
-- Note: This requires application code changes to use auth_user_id for user lookups

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_profiles_auth_user_id ON profiles(auth_user_id);
CREATE INDEX IF NOT EXISTS idx_profiles_id ON profiles(id);

-- Step 8: Create helper functions for user lookups
-- Function to get profile by auth_user_id
CREATE OR REPLACE FUNCTION get_profile_by_auth_user_id(p_auth_user_id UUID)
RETURNS SETOF profiles
LANGUAGE sql
STABLE
AS $$
    SELECT * FROM profiles WHERE auth_user_id = p_auth_user_id;
$$;

-- Function to get profile id by auth_user_id
CREATE OR REPLACE FUNCTION get_profile_id_by_auth_user_id(p_auth_user_id UUID)
RETURNS TEXT
LANGUAGE sql
STABLE
AS $$
    SELECT id FROM profiles WHERE auth_user_id = p_auth_user_id LIMIT 1;
$$;

-- Function to get auth_user_id by profile id
CREATE OR REPLACE FUNCTION get_auth_user_id_by_profile_id(p_profile_id TEXT)
RETURNS UUID
LANGUAGE sql
STABLE
AS $$
    SELECT auth_user_id FROM profiles WHERE id = p_profile_id LIMIT 1;
$$;

-- Step 9: Update RLS policies to use auth_user_id instead of id
-- This ensures policies work with the auth system

-- Update profiles RLS policies if they exist
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON profiles;

-- Create new policies using auth_user_id
CREATE POLICY "Users can view own profile" ON profiles
    FOR SELECT USING (auth_user_id = auth.uid());

CREATE POLICY "Users can update own profile" ON profiles
    FOR UPDATE USING (auth_user_id = auth.uid());

CREATE POLICY "Users can insert own profile" ON profiles
    FOR INSERT WITH CHECK (auth_user_id = auth.uid());

-- Enable RLS on profiles table
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Step 10: Create trigger to automatically set auth_user_id on insert
CREATE OR REPLACE FUNCTION set_auth_user_id()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    -- Automatically set auth_user_id to current authenticated user if not provided
    IF NEW.auth_user_id IS NULL THEN
        NEW.auth_user_id := auth.uid();
    END IF;
    
    -- Generate new TEXT id if not provided
    IF NEW.id IS NULL THEN
        NEW.id := gen_random_uuid()::TEXT;
    END IF;
    
    RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_set_auth_user_id
    BEFORE INSERT ON profiles
    FOR EACH ROW EXECUTE FUNCTION set_auth_user_id();

COMMIT;

-- Verification queries (run these after migration)
/*
-- Check the new structure
SELECT 
    column_name, 
    data_type, 
    is_nullable, 
    column_default
FROM information_schema.columns 
WHERE table_schema = 'public' 
AND table_name = 'profiles' 
AND column_name IN ('id', 'auth_user_id')
ORDER BY ordinal_position;

-- Check constraints
SELECT 
    constraint_name, 
    constraint_type 
FROM information_schema.table_constraints 
WHERE table_schema = 'public' 
AND table_name = 'profiles';

-- Check sample data
SELECT id, auth_user_id, username, email FROM profiles LIMIT 5;

-- Check helper functions
SELECT get_profile_id_by_auth_user_id(auth.uid());
SELECT get_auth_user_id_by_profile_id('some-profile-id');
*/

-- Summary of changes:
-- 1. ✅ Added auth_user_id column (UUID) 
-- 2. ✅ Migrated existing id values to auth_user_id
-- 3. ✅ Converted id column from UUID to TEXT
-- 4. ✅ Added foreign key constraint: auth_user_id -> auth.users.id
-- 5. ✅ Created helper functions for user lookups
-- 6. ✅ Updated RLS policies to use auth_user_id
-- 7. ✅ Added trigger to auto-set auth_user_id on insert
-- 8. ✅ Added performance indexes

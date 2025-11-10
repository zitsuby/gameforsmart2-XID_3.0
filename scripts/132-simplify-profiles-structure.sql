-- ===================================
-- Script: 132-simplify-profiles-structure.sql
-- Purpose: Simplify profiles table by removing legacy moderation columns,
--          renaming school to organization, adding is_blocked flag,
--          and migrating role values from "student" to "user"
-- Author: Assistant
-- Date: 2024
-- ===================================

BEGIN;

-- ===================================
-- STEP 1: DROP DEPENDENT FUNCTIONS
-- ===================================
-- Drop functions that depend on columns being removed

-- Drop all variants of add_admin_action function
DROP FUNCTION IF EXISTS add_admin_action(UUID, UUID, TEXT, TEXT, UUID, TEXT, TEXT, TEXT, JSONB) CASCADE;
DROP FUNCTION IF EXISTS add_admin_action(UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB) CASCADE;
DROP FUNCTION IF EXISTS add_admin_action(UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB) CASCADE;
DROP FUNCTION IF EXISTS add_admin_action CASCADE;

-- Drop all variants of add_user_violation function
DROP FUNCTION IF EXISTS add_user_violation(UUID, UUID, UUID, TEXT, TEXT, TEXT, TEXT, TIMESTAMP WITH TIME ZONE) CASCADE;
DROP FUNCTION IF EXISTS add_user_violation(UUID, TEXT, UUID, TEXT, TEXT, TEXT, TEXT, TIMESTAMP WITH TIME ZONE) CASCADE;
DROP FUNCTION IF EXISTS add_user_violation CASCADE;

RAISE NOTICE 'Dropped dependent functions: add_admin_action, add_user_violation';

-- ===================================
-- STEP 2: DROP INDEXES FOR REMOVED COLUMNS
-- ===================================

DROP INDEX IF EXISTS idx_profiles_violations_gin;
DROP INDEX IF EXISTS idx_profiles_admin_actions_gin;

RAISE NOTICE 'Dropped indexes for violations and admin_actions columns';

-- ===================================
-- STEP 3: ADD NEW is_blocked COLUMN
-- ===================================

-- Add is_blocked column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'profiles' 
        AND column_name = 'is_blocked'
    ) THEN
        ALTER TABLE public.profiles ADD COLUMN is_blocked BOOLEAN DEFAULT false;
        RAISE NOTICE 'Added is_blocked column to profiles table';
    ELSE
        RAISE NOTICE 'is_blocked column already exists in profiles table';
    END IF;
END $$;

-- Create index for is_blocked
CREATE INDEX IF NOT EXISTS idx_profiles_is_blocked ON public.profiles(is_blocked);

-- Add comment
COMMENT ON COLUMN public.profiles.is_blocked IS 'User block status, can be modified by admin role users';

RAISE NOTICE 'Created index and comment for is_blocked column';

-- ===================================
-- STEP 4: ADD blocked_at COLUMN
-- ===================================

-- Add blocked_at column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'profiles' 
        AND column_name = 'blocked_at'
    ) THEN
        ALTER TABLE public.profiles ADD COLUMN blocked_at TIMESTAMP WITH TIME ZONE;
        RAISE NOTICE 'Added blocked_at column to profiles table';
    ELSE
        RAISE NOTICE 'blocked_at column already exists in profiles table';
    END IF;
END $$;

-- Add comment
COMMENT ON COLUMN public.profiles.blocked_at IS 'Timestamp when user was blocked by admin';

RAISE NOTICE 'Added blocked_at column and comment';

-- ===================================
-- STEP 5: RENAME SCHOOL TO ORGANIZATION
-- ===================================

-- Rename school column to organization if it exists
DO $$ 
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'profiles' 
        AND column_name = 'school'
    ) THEN
        ALTER TABLE public.profiles RENAME COLUMN school TO organization;
        RAISE NOTICE 'Renamed school column to organization';
    ELSE
        RAISE NOTICE 'school column does not exist or already renamed';
    END IF;
END $$;

-- Drop old index and create new one
DROP INDEX IF EXISTS idx_profiles_school;
CREATE INDEX IF NOT EXISTS idx_profiles_organization ON public.profiles(organization);

-- Update comment
COMMENT ON COLUMN public.profiles.organization IS 'User organization or institution name (formerly school)';

RAISE NOTICE 'Updated indexes and comment for organization column';

-- ===================================
-- STEP 6: MIGRATE ROLE VALUES
-- ===================================

-- Update all "student" roles to "user"
UPDATE public.profiles 
SET role = 'user' 
WHERE role = 'student';

-- Get count of updated rows
DO $$
DECLARE
    updated_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO updated_count 
    FROM public.profiles 
    WHERE role = 'user';
    
    RAISE NOTICE 'Migrated role values: % profiles now have role = "user"', updated_count;
END $$;

-- ===================================
-- STEP 7: DROP MODERATION COLUMNS
-- ===================================

-- Drop all legacy moderation-related columns
ALTER TABLE public.profiles DROP COLUMN IF EXISTS is_admin CASCADE;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS is_banned CASCADE;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS is_suspended CASCADE;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS warnings_count CASCADE;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS threat_level CASCADE;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS banned_at CASCADE;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS banned_by CASCADE;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS banned_reason CASCADE;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS suspended_at CASCADE;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS suspended_by CASCADE;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS suspended_reason CASCADE;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS violations CASCADE;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS admin_actions CASCADE;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS location CASCADE;

RAISE NOTICE 'Dropped legacy moderation columns from profiles table';

-- ===================================
-- STEP 8: GRANT PERMISSIONS
-- ===================================

-- Grant necessary permissions
GRANT ALL ON public.profiles TO service_role;

RAISE NOTICE 'Granted permissions on profiles table';

-- ===================================
-- MIGRATION COMPLETE
-- ===================================

RAISE NOTICE '===========================================';
RAISE NOTICE 'Migration 132 completed successfully!';
RAISE NOTICE 'Summary of changes:';
RAISE NOTICE '- Dropped functions: add_admin_action, add_user_violation';
RAISE NOTICE '- Added columns: is_blocked, blocked_at';
RAISE NOTICE '- Renamed column: school → organization';
RAISE NOTICE '- Migrated roles: student → user';
RAISE NOTICE '- Dropped 14 legacy moderation columns';
RAISE NOTICE '===========================================';

COMMIT;


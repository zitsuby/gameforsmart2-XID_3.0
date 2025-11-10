-- Migration: Fix auth.users trigger to use correct table name (Alternative approach)
-- Date: 2025-10-24
-- Issue: "Database error saving new user" when registering
-- Cause: Trigger references non-existent 'users_profile' table instead of 'profiles'
-- Note: This version works around permission issues by only modifying public schema

-- ============================================================================
-- OPTION 1: Simply drop the broken trigger and function
-- This is the safest approach - let frontend handle profile creation
-- ============================================================================

-- Drop the broken trigger (requires superuser or auth schema owner)
-- If this fails, use OPTION 2 below instead
DO $$ 
BEGIN
    DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
    RAISE NOTICE 'Successfully dropped trigger on_auth_user_created';
EXCEPTION
    WHEN insufficient_privilege THEN
        RAISE NOTICE 'Cannot drop trigger - insufficient privileges. Use Supabase Dashboard or contact admin.';
    WHEN OTHERS THEN
        RAISE NOTICE 'Error: %', SQLERRM;
END $$;

-- Drop the broken function in public schema
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;

RAISE NOTICE 'Migration completed. If trigger drop failed due to permissions, see OPTION 2 below.';

-- ============================================================================
-- OPTION 2: If you see permission errors above, use Supabase Dashboard
-- ============================================================================
-- 
-- The trigger on auth.users requires superuser privileges.
-- You need to run this through Supabase Dashboard with elevated permissions:
--
-- 1. Go to: https://supabase.com/dashboard/project/YOUR_PROJECT/sql/new
-- 2. Run this exact command:
--
--    DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
--    DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;
--
-- 3. Click "Run" (this will use postgres role with proper permissions)
--
-- ============================================================================

-- ============================================================================
-- OPTIONAL: Create NEW trigger that works correctly (if you want automatic profile creation)
-- ============================================================================

-- Uncomment the code below if you want to recreate the trigger with correct table name:

/*
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- Insert into the CORRECT table name: profiles (not users_profile)
    INSERT INTO public.profiles (
        auth_user_id,
        username,
        email,
        fullname,
        avatar_url,
        created_at
    )
    VALUES (
        NEW.id,
        COALESCE(
            NEW.raw_user_meta_data->>'preferred_username',
            NEW.raw_user_meta_data->>'full_name',
            NEW.raw_user_meta_data->>'name',
            SPLIT_PART(NEW.email, '@', 1)
        ),
        NEW.email,
        COALESCE(
            NEW.raw_user_meta_data->>'full_name',
            NEW.raw_user_meta_data->>'name'
        ),
        NEW.raw_user_meta_data->>'avatar_url',
        NOW()
    )
    ON CONFLICT (auth_user_id) DO NOTHING;
    
    RETURN NEW;
EXCEPTION
    WHEN OTHERS THEN
        RAISE WARNING 'Error in handle_new_user: %', SQLERRM;
        RETURN NEW;
END;
$$;

-- Note: Creating the trigger requires elevated permissions
-- Run this in Supabase Dashboard:
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_user();
*/


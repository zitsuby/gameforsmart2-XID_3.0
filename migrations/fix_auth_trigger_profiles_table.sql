-- Migration: Fix auth.users trigger to use correct table name
-- Date: 2025-10-24
-- Issue: "Database error saving new user" when registering
-- Cause: Trigger references non-existent 'users_profile' table instead of 'profiles'

-- Step 1: Drop the old trigger that's causing failures
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- Step 2: Update the function to use the correct table name 'profiles'
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- Insert into the CORRECT table name: profiles (not users_profile)
    -- Note: Don't specify 'id' - the trigger on profiles will auto-generate XID
    INSERT INTO public.profiles (
        auth_user_id,
        username,
        email,
        fullname,
        avatar_url,
        created_at
    )
    VALUES (
        NEW.id,  -- This is the auth.users.id (UUID)
        -- Generate username from full_name, name, or email
        COALESCE(
            NEW.raw_user_meta_data->>'preferred_username',
            NEW.raw_user_meta_data->>'full_name',
            NEW.raw_user_meta_data->>'name',
            SPLIT_PART(NEW.email, '@', 1)
        ),
        NEW.email,
        -- Full name from metadata
        COALESCE(
            NEW.raw_user_meta_data->>'full_name',
            NEW.raw_user_meta_data->>'name'
        ),
        -- Avatar URL from metadata  
        NEW.raw_user_meta_data->>'avatar_url',
        NOW()
    )
    ON CONFLICT (auth_user_id) DO NOTHING;  -- Prevent errors if profile already exists
    
    RETURN NEW;
END;
$$;

-- Step 3: Re-create the trigger with the fixed function
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION handle_new_user();

-- Add helpful comment
COMMENT ON TRIGGER on_auth_user_created ON auth.users IS 
'Automatically creates a profile in public.profiles when a new user is created in auth.users. Fixed on 2025-10-24 to use correct table name (profiles instead of users_profile).';

COMMENT ON FUNCTION public.handle_new_user() IS
'Creates a profile entry automatically when a new user registers. Uses ON CONFLICT to prevent duplicate errors if frontend also creates profile.';


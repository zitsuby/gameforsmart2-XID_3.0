-- Script to add profile privacy column to profiles table
-- This adds support for public/private profile visibility control

-- Add is_profile_public column to the profiles table
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_profile_public BOOLEAN DEFAULT true;

-- Add comment to the column
COMMENT ON COLUMN public.profiles.is_profile_public IS 'Controls profile visibility: true = public (all info visible), false = private (only username and fullname visible)';

-- Add index for faster queries
CREATE INDEX IF NOT EXISTS idx_profiles_privacy ON public.profiles (is_profile_public);

-- Grant permissions
GRANT ALL ON public.profiles TO service_role;

-- No need to update RLS policies as existing ones already cover the new column
-- The policy "Users can update their own profile" already allows users to update their profiles


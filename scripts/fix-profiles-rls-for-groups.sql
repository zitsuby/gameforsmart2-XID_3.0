-- Fix Profiles RLS Policy untuk Group Members
-- Allow users to view other users' public profile information (username, fullname, avatar)

-- Drop all existing SELECT policies
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
DROP POLICY IF EXISTS "Users can view public profiles" ON profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON profiles;

-- Create single SELECT policy: Allow all authenticated users to view all profiles
-- This is needed for group members to see each other's data
CREATE POLICY "Authenticated users can view all profiles" ON profiles
    FOR SELECT 
    TO authenticated
    USING (true);

-- Keep update policy restricted to own profile only
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
CREATE POLICY "Users can update own profile" ON profiles
    FOR UPDATE 
    TO authenticated
    USING (auth_user_id = auth.uid());

-- Keep insert policy restricted to own profile only  
DROP POLICY IF EXISTS "Users can insert own profile" ON profiles;
CREATE POLICY "Users can insert own profile" ON profiles
    FOR INSERT 
    TO authenticated
    WITH CHECK (auth_user_id = auth.uid());

-- Verify RLS is enabled
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Show current policies
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies
WHERE tablename = 'profiles';


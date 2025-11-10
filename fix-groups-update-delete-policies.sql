-- Fix Groups UPDATE and DELETE Policies
-- Run this SQL in Supabase SQL Editor to fix update and delete functionality

-- 1. Drop existing UPDATE policy that has UUID casting issues
DROP POLICY IF EXISTS "Group owners can update groups" ON groups;

-- 2. Create new UPDATE policy that works with TEXT user IDs
CREATE POLICY "Group owners can update groups" ON groups
    FOR UPDATE USING (
        creator_id IN (
            SELECT profiles.id 
            FROM profiles 
            WHERE profiles.auth_user_id = auth.uid()
        ) OR 
        EXISTS (
            SELECT 1 
            FROM jsonb_array_elements(members) AS member
            WHERE member->>'user_id' IN (
                SELECT profiles.id 
                FROM profiles 
                WHERE profiles.auth_user_id = auth.uid()
            )
            AND member->>'role' IN ('owner', 'admin')
        )
    );

-- 3. Create DELETE policy for group owners only
CREATE POLICY "Group owners can delete groups" ON groups
    FOR DELETE USING (
        creator_id IN (
            SELECT profiles.id 
            FROM profiles 
            WHERE profiles.auth_user_id = auth.uid()
        )
    );

-- Verify policies were created
SELECT schemaname, tablename, policyname, cmd 
FROM pg_policies 
WHERE tablename = 'groups' AND cmd IN ('UPDATE', 'DELETE')
ORDER BY cmd, policyname;


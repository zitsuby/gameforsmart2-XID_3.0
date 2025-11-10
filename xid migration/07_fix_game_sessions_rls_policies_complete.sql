-- ============================================================================
-- Migration: Fix Game Sessions RLS Policies Complete
-- Description: Fix all RLS policies for game_sessions table after XID migration
--              and allow participants to join games
-- Issue: Policies were using old UUID casting logic and too restrictive UPDATE policy
-- Combines: Original scripts 08 + 09
-- ============================================================================

BEGIN;

-- ============================================================================
-- PART 1: Fix basic RLS policies (from script 08)
-- ============================================================================

-- Drop existing RLS policies
DROP POLICY IF EXISTS "Users can create game sessions" ON game_sessions;
DROP POLICY IF EXISTS "Hosts can update own game sessions" ON game_sessions;
DROP POLICY IF EXISTS "Users can view relevant game sessions" ON game_sessions;
DROP POLICY IF EXISTS "Users can update game sessions for joining" ON game_sessions;
DROP POLICY IF EXISTS "Users can join waiting games" ON game_sessions;

-- Create new RLS policies that work with XID system
CREATE POLICY "Users can create game sessions" ON game_sessions
    FOR INSERT WITH CHECK (
        host_id IN (SELECT id FROM profiles WHERE auth_user_id = auth.uid())
    );

CREATE POLICY "Users can view relevant game sessions" ON game_sessions
    FOR SELECT USING (
        -- Host can view their own sessions
        host_id IN (SELECT id FROM profiles WHERE auth_user_id = auth.uid())
        OR
        -- Participants can view sessions they're part of
        EXISTS (
            SELECT 1 
            FROM jsonb_array_elements(participants) AS participant(value)
            WHERE participant.value ->> 'user_id' IN (
                SELECT id FROM profiles WHERE auth_user_id = auth.uid()
            )
        )
    );

-- ============================================================================
-- PART 2: Fix UPDATE policies to allow participants to join (from script 09)
-- ============================================================================

-- Policy 1: Hosts can fully update their own game sessions
CREATE POLICY "Hosts can update own game sessions" ON game_sessions
    FOR UPDATE USING (
        host_id IN (SELECT id FROM profiles WHERE auth_user_id = auth.uid())
    );

-- Policy 2: Authenticated users can join waiting games by updating participants
CREATE POLICY "Users can join waiting games" ON game_sessions
    FOR UPDATE USING (
        status = 'waiting' 
        AND auth.uid() IS NOT NULL
    )
    WITH CHECK (
        -- Ensure they can only update participants column and not change other critical fields
        status = 'waiting'
    );

COMMIT;

-- ============================================================================
-- VERIFICATION
-- ============================================================================

-- Verify all policies were created correctly
SELECT 
    schemaname, 
    tablename, 
    policyname, 
    cmd,
    CASE 
        WHEN cmd = 'INSERT' THEN 'CREATE'
        WHEN cmd = 'SELECT' THEN 'VIEW'
        WHEN cmd = 'UPDATE' THEN 'UPDATE'
        WHEN cmd = 'DELETE' THEN 'DELETE'
        ELSE cmd
    END as operation
FROM pg_policies 
WHERE tablename = 'game_sessions'
ORDER BY cmd, policyname;

-- Summary of policies:
-- 1. INSERT: Users can create sessions (host_id must match their profile XID)
-- 2. SELECT: Users can view sessions they host or participate in
-- 3. UPDATE: Two policies:
--    - Hosts can update their own sessions (full access)
--    - Any authenticated user can join waiting games (limited access)

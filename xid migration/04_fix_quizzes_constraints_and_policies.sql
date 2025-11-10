-- ============================================================================
-- Migration: Fix Quizzes Table Constraints and RLS Policies
-- Description: Fix foreign key constraints and RLS policies for quizzes table
--              after XID migration
-- Issue: creator_id should reference profiles.id (XID), not auth_user_id
--        RLS policies still using UUID casting which fails with TEXT
-- ============================================================================

BEGIN;

-- Step 1: Add foreign key constraint for creator_id referencing profiles.id (XID)
ALTER TABLE public.quizzes 
ADD CONSTRAINT quizzes_creator_id_fkey 
FOREIGN KEY (creator_id) 
REFERENCES public.profiles(id) 
ON DELETE CASCADE;

-- Step 2: Drop existing RLS policies that use UUID casting
DROP POLICY IF EXISTS "Users can create quizzes" ON public.quizzes;
DROP POLICY IF EXISTS "Users can view public quizzes" ON public.quizzes;
DROP POLICY IF EXISTS "Users can update own quizzes" ON public.quizzes;
DROP POLICY IF EXISTS "Users can delete own quizzes" ON public.quizzes;

-- Step 3: Create new RLS policies that work with XID system
-- These policies compare creator_id (XID) with profile.id where profile.auth_user_id = auth.uid()

-- Policy for CREATE (INSERT)
CREATE POLICY "Users can create quizzes" ON public.quizzes
FOR INSERT 
TO public 
WITH CHECK (
  creator_id IN (
    SELECT id FROM profiles WHERE auth_user_id = auth.uid()
  )
);

-- Policy for SELECT (VIEW)
CREATE POLICY "Users can view public quizzes" ON public.quizzes
FOR SELECT 
TO public 
USING (
  is_public = true 
  OR creator_id IN (
    SELECT id FROM profiles WHERE auth_user_id = auth.uid()
  )
);

-- Policy for UPDATE
CREATE POLICY "Users can update own quizzes" ON public.quizzes
FOR UPDATE 
TO public 
USING (
  creator_id IN (
    SELECT id FROM profiles WHERE auth_user_id = auth.uid()
  )
);

-- Policy for DELETE
CREATE POLICY "Users can delete own quizzes" ON public.quizzes
FOR DELETE 
TO public 
USING (
  creator_id IN (
    SELECT id FROM profiles WHERE auth_user_id = auth.uid()
  )
);

-- Step 4: Verify the changes
DO $$
DECLARE
    fk_exists BOOLEAN;
    policy_count INTEGER;
BEGIN
    -- Check foreign key constraint
    SELECT EXISTS (
        SELECT 1 
        FROM information_schema.table_constraints 
        WHERE constraint_name = 'quizzes_creator_id_fkey'
        AND table_name = 'quizzes'
        AND table_schema = 'public'
        AND constraint_type = 'FOREIGN KEY'
    ) INTO fk_exists;
    
    -- Check policies
    SELECT COUNT(*) INTO policy_count
    FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'quizzes';
    
    IF fk_exists AND policy_count = 4 THEN
        RAISE NOTICE 'Quizzes table constraints and policies successfully updated.';
        RAISE NOTICE 'Foreign key: quizzes.creator_id -> profiles.id';
        RAISE NOTICE 'RLS policies: % policies created', policy_count;
    ELSE
        RAISE EXCEPTION 'Verification failed. FK exists: %, Policies: %', fk_exists, policy_count;
    END IF;
END $$;

COMMIT;

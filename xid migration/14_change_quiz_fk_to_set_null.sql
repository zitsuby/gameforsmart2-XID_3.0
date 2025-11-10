-- ============================================================================
-- Migration: Change Quiz Foreign Key Constraints to SET NULL
-- Description: Change ON DELETE CASCADE to ON DELETE SET NULL for quiz_id
--              in game_sessions and learn_sessions tables to preserve history
--              even after quiz deletion
-- ============================================================================

BEGIN;

-- ============================================================================
-- Step 1: Drop existing foreign key constraints
-- ============================================================================

-- Drop game_sessions foreign key
ALTER TABLE game_sessions 
DROP CONSTRAINT IF EXISTS game_sessions_quiz_id_fkey;

-- Drop learn_sessions foreign key  
ALTER TABLE learn_sessions
DROP CONSTRAINT IF EXISTS learn_sessions_quiz_id_fkey;

-- ============================================================================
-- Step 2: Make quiz_id columns nullable (if not already)
-- ============================================================================

-- Make game_sessions.quiz_id nullable
ALTER TABLE game_sessions 
ALTER COLUMN quiz_id DROP NOT NULL;

-- Make learn_sessions.quiz_id nullable
ALTER TABLE learn_sessions
ALTER COLUMN quiz_id DROP NOT NULL;

-- ============================================================================
-- Step 3: Create new foreign key constraints with ON DELETE SET NULL
-- ============================================================================

-- Add game_sessions foreign key with SET NULL
ALTER TABLE game_sessions 
ADD CONSTRAINT game_sessions_quiz_id_fkey 
FOREIGN KEY (quiz_id) 
REFERENCES quizzes(id) 
ON DELETE SET NULL;

-- Add learn_sessions foreign key with SET NULL
ALTER TABLE learn_sessions 
ADD CONSTRAINT learn_sessions_quiz_id_fkey 
FOREIGN KEY (quiz_id) 
REFERENCES quizzes(id) 
ON DELETE SET NULL;

-- ============================================================================
-- Step 4: Verification
-- ============================================================================

DO $$
DECLARE
    game_fk_action TEXT;
    learn_fk_action TEXT;
BEGIN
    -- Check game_sessions foreign key delete action
    SELECT confdeltype INTO game_fk_action
    FROM pg_constraint
    WHERE conname = 'game_sessions_quiz_id_fkey'
    AND conrelid = 'game_sessions'::regclass;
    
    -- Check learn_sessions foreign key delete action
    SELECT confdeltype INTO learn_fk_action
    FROM pg_constraint
    WHERE conname = 'learn_sessions_quiz_id_fkey'
    AND conrelid = 'learn_sessions'::regclass;
    
    -- 'n' = SET NULL, 'c' = CASCADE, 'r' = RESTRICT
    IF game_fk_action = 'n' AND learn_fk_action = 'n' THEN
        RAISE NOTICE '✅ Migration completed successfully!';
        RAISE NOTICE '✅ game_sessions.quiz_id: ON DELETE SET NULL';
        RAISE NOTICE '✅ learn_sessions.quiz_id: ON DELETE SET NULL';
        RAISE NOTICE '📝 History will be preserved when quizzes are deleted';
    ELSE
        RAISE WARNING '⚠️ Foreign key actions may not be set correctly';
        RAISE WARNING 'game_sessions FK action: %', game_fk_action;
        RAISE WARNING 'learn_sessions FK action: %', learn_fk_action;
    END IF;
END $$;

-- ============================================================================
-- Step 5: Create indexes for better query performance
-- ============================================================================

-- Index for finding sessions with deleted quizzes
CREATE INDEX IF NOT EXISTS idx_game_sessions_null_quiz 
ON game_sessions(quiz_id) 
WHERE quiz_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_learn_sessions_null_quiz 
ON learn_sessions(quiz_id) 
WHERE quiz_id IS NULL;

RAISE NOTICE '✅ Created indexes for NULL quiz_id lookups';

COMMIT;

-- ============================================================================
-- Usage Notes:
-- ============================================================================
-- After this migration:
-- 1. Deleting a quiz will set quiz_id to NULL in game_sessions and learn_sessions
-- 2. History records are preserved with all scores, timestamps, and participants
-- 3. Application code should handle NULL quiz_id gracefully (show "Deleted Quiz")
-- 4. Consider adding a deleted_quiz_title column to preserve quiz name
-- ============================================================================



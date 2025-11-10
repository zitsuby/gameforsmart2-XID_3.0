-- ============================================================================
-- FIX: Quiz Delete Foreign Key Constraint
-- Description: Change foreign key constraints to allow quiz deletion while
--              preserving game_sessions and learn_sessions history
-- ============================================================================

BEGIN;

-- ============================================================================
-- Step 1: Check current constraints
-- ============================================================================
DO $$
BEGIN
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Current Foreign Key Constraints:';
    RAISE NOTICE '========================================';
END $$;

SELECT 
    conname AS constraint_name,
    conrelid::regclass AS table_name,
    confrelid::regclass AS referenced_table,
    CASE confdeltype
        WHEN 'a' THEN 'NO ACTION'
        WHEN 'r' THEN 'RESTRICT'
        WHEN 'c' THEN 'CASCADE'
        WHEN 'n' THEN 'SET NULL'
        WHEN 'd' THEN 'SET DEFAULT'
    END AS on_delete_action
FROM pg_constraint
WHERE conname IN ('game_sessions_quiz_id_fkey', 'learn_sessions_quiz_id_fkey')
ORDER BY conrelid::regclass::text;

-- ============================================================================
-- Step 2: Drop existing foreign key constraints
-- ============================================================================
DO $$
BEGIN
    -- Drop game_sessions foreign key if exists
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'game_sessions_quiz_id_fkey'
        AND table_name = 'game_sessions'
    ) THEN
        ALTER TABLE game_sessions DROP CONSTRAINT game_sessions_quiz_id_fkey;
        RAISE NOTICE '✅ Dropped game_sessions_quiz_id_fkey';
    ELSE
        RAISE NOTICE '⚠️ game_sessions_quiz_id_fkey not found';
    END IF;

    -- Drop learn_sessions foreign key if exists
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'learn_sessions_quiz_id_fkey'
        AND table_name = 'learn_sessions'
    ) THEN
        ALTER TABLE learn_sessions DROP CONSTRAINT learn_sessions_quiz_id_fkey;
        RAISE NOTICE '✅ Dropped learn_sessions_quiz_id_fkey';
    ELSE
        RAISE NOTICE '⚠️ learn_sessions_quiz_id_fkey not found';
    END IF;
END $$;

-- ============================================================================
-- Step 3: Make quiz_id columns nullable
-- ============================================================================
DO $$
BEGIN
    -- Make game_sessions.quiz_id nullable
    BEGIN
        ALTER TABLE game_sessions ALTER COLUMN quiz_id DROP NOT NULL;
        RAISE NOTICE '✅ game_sessions.quiz_id is now nullable';
    EXCEPTION
        WHEN OTHERS THEN
            RAISE NOTICE '⚠️ game_sessions.quiz_id already nullable or error: %', SQLERRM;
    END;

    -- Make learn_sessions.quiz_id nullable
    BEGIN
        ALTER TABLE learn_sessions ALTER COLUMN quiz_id DROP NOT NULL;
        RAISE NOTICE '✅ learn_sessions.quiz_id is now nullable';
    EXCEPTION
        WHEN OTHERS THEN
            RAISE NOTICE '⚠️ learn_sessions.quiz_id already nullable or error: %', SQLERRM;
    END;
END $$;

-- ============================================================================
-- Step 4: Create new foreign key constraints with ON DELETE SET NULL
-- ============================================================================

-- Add game_sessions foreign key with SET NULL
ALTER TABLE game_sessions 
ADD CONSTRAINT game_sessions_quiz_id_fkey 
FOREIGN KEY (quiz_id) 
REFERENCES quizzes(id) 
ON DELETE SET NULL
ON UPDATE CASCADE;

-- Add learn_sessions foreign key with SET NULL
ALTER TABLE learn_sessions 
ADD CONSTRAINT learn_sessions_quiz_id_fkey 
FOREIGN KEY (quiz_id) 
REFERENCES quizzes(id) 
ON DELETE SET NULL
ON UPDATE CASCADE;

DO $$
BEGIN
    RAISE NOTICE '✅ Created game_sessions_quiz_id_fkey with ON DELETE SET NULL';
    RAISE NOTICE '✅ Created learn_sessions_quiz_id_fkey with ON DELETE SET NULL';
END $$;

-- ============================================================================
-- Step 5: Create indexes for better performance
-- ============================================================================

-- Index for finding sessions with deleted quizzes (NULL quiz_id)
CREATE INDEX IF NOT EXISTS idx_game_sessions_null_quiz 
ON game_sessions(id) WHERE quiz_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_learn_sessions_null_quiz 
ON learn_sessions(id) WHERE quiz_id IS NULL;

-- Regular indexes for quiz_id lookups
CREATE INDEX IF NOT EXISTS idx_game_sessions_quiz_id ON game_sessions(quiz_id);
CREATE INDEX IF NOT EXISTS idx_learn_sessions_quiz_id ON learn_sessions(quiz_id);

DO $$
BEGIN
    RAISE NOTICE '✅ Created performance indexes';
END $$;

-- ============================================================================
-- Step 6: Verification
-- ============================================================================
DO $$
DECLARE
    game_fk_action TEXT;
    learn_fk_action TEXT;
    game_nullable BOOLEAN;
    learn_nullable BOOLEAN;
BEGIN
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Verification Results:';
    RAISE NOTICE '========================================';

    -- Check game_sessions foreign key delete action
    SELECT 
        CASE confdeltype
            WHEN 'n' THEN 'SET NULL'
            WHEN 'c' THEN 'CASCADE'
            WHEN 'r' THEN 'RESTRICT'
            ELSE 'OTHER'
        END INTO game_fk_action
    FROM pg_constraint
    WHERE conname = 'game_sessions_quiz_id_fkey'
    AND conrelid = 'game_sessions'::regclass;
    
    -- Check learn_sessions foreign key delete action
    SELECT 
        CASE confdeltype
            WHEN 'n' THEN 'SET NULL'
            WHEN 'c' THEN 'CASCADE'
            WHEN 'r' THEN 'RESTRICT'
            ELSE 'OTHER'
        END INTO learn_fk_action
    FROM pg_constraint
    WHERE conname = 'learn_sessions_quiz_id_fkey'
    AND conrelid = 'learn_sessions'::regclass;
    
    -- Check if columns are nullable
    SELECT is_nullable = 'YES' INTO game_nullable
    FROM information_schema.columns
    WHERE table_name = 'game_sessions' AND column_name = 'quiz_id';
    
    SELECT is_nullable = 'YES' INTO learn_nullable
    FROM information_schema.columns
    WHERE table_name = 'learn_sessions' AND column_name = 'quiz_id';
    
    -- Report results
    RAISE NOTICE 'game_sessions.quiz_id:';
    RAISE NOTICE '  - Foreign Key Action: %', COALESCE(game_fk_action, 'NOT FOUND');
    RAISE NOTICE '  - Nullable: %', CASE WHEN game_nullable THEN 'YES' ELSE 'NO' END;
    
    RAISE NOTICE 'learn_sessions.quiz_id:';
    RAISE NOTICE '  - Foreign Key Action: %', COALESCE(learn_fk_action, 'NOT FOUND');
    RAISE NOTICE '  - Nullable: %', CASE WHEN learn_nullable THEN 'YES' ELSE 'NO' END;
    
    -- Final check
    IF game_fk_action = 'SET NULL' AND learn_fk_action = 'SET NULL' 
       AND game_nullable AND learn_nullable THEN
        RAISE NOTICE '========================================';
        RAISE NOTICE '✅✅✅ MIGRATION SUCCESSFUL! ✅✅✅';
        RAISE NOTICE '========================================';
        RAISE NOTICE 'Quiz deletion will now preserve history!';
        RAISE NOTICE 'Deleted quiz will show as "Unknown Quiz"';
    ELSE
        RAISE WARNING '========================================';
        RAISE WARNING '⚠️ MIGRATION MAY HAVE ISSUES';
        RAISE WARNING '========================================';
        RAISE WARNING 'Please check the constraints above';
    END IF;
END $$;

-- ============================================================================
-- Step 7: Show final constraint details
-- ============================================================================
SELECT 
    conname AS constraint_name,
    conrelid::regclass AS table_name,
    confrelid::regclass AS referenced_table,
    CASE confdeltype
        WHEN 'a' THEN 'NO ACTION'
        WHEN 'r' THEN 'RESTRICT'
        WHEN 'c' THEN 'CASCADE'
        WHEN 'n' THEN 'SET NULL ✅'
        WHEN 'd' THEN 'SET DEFAULT'
    END AS on_delete_action
FROM pg_constraint
WHERE conname IN ('game_sessions_quiz_id_fkey', 'learn_sessions_quiz_id_fkey')
ORDER BY conrelid::regclass::text;

COMMIT;

-- ============================================================================
-- DONE! Now you can delete quizzes and history will be preserved.
-- ============================================================================

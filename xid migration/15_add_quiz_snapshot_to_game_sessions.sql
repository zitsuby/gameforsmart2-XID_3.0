-- ============================================================================
-- Migration: Add Quiz Detail to Game Sessions
-- Description: Add quiz information detail to game_sessions so quiz details
--              are preserved even after the quiz is deleted
-- ============================================================================

BEGIN;

-- ============================================================================
-- Step 1: Add new JSONB column for quiz detail
-- ============================================================================

-- Add quiz_detail column to store quiz information
ALTER TABLE game_sessions 
ADD COLUMN IF NOT EXISTS quiz_detail JSONB DEFAULT '{}'::jsonb;

-- Add comment to explain the column
COMMENT ON COLUMN game_sessions.quiz_detail IS 
'Detail of quiz information at session creation time. Contains: title, description, category, language, image, creator info. Preserved even if quiz is deleted.';

-- ============================================================================
-- Step 2: Create index for better query performance
-- ============================================================================

-- Index for searching by quiz title (useful for history search)
CREATE INDEX IF NOT EXISTS idx_game_sessions_quiz_detail_title 
ON game_sessions USING gin ((quiz_detail->'title'));

-- Index for searching by category
CREATE INDEX IF NOT EXISTS idx_game_sessions_quiz_detail_category 
ON game_sessions USING gin ((quiz_detail->'category'));

-- ============================================================================
-- Step 3: Backfill existing sessions with quiz data (optional)
-- ============================================================================

DO $$
DECLARE
    updated_count INTEGER := 0;
BEGIN
    -- Update existing sessions that still have valid quiz references
    UPDATE game_sessions gs
    SET quiz_detail = jsonb_build_object(
        'title', q.title,
        'description', q.description,
        'category', q.category,
        'language', q.language,
        'image', q.image_url,
        'creator_username', p.username,
        'creator_avatar', p.avatar_url
    )
    FROM quizzes q
    LEFT JOIN profiles p ON p.id = q.creator_id
    WHERE gs.quiz_id = q.id
    AND (gs.quiz_detail IS NULL OR gs.quiz_detail = '{}'::jsonb);
    
    GET DIAGNOSTICS updated_count = ROW_COUNT;
    
    RAISE NOTICE '========================================';
    RAISE NOTICE '✅ Backfilled % existing sessions with quiz data', updated_count;
    RAISE NOTICE '========================================';
END $$;

-- ============================================================================
-- Step 4: Create function to automatically populate quiz_detail
-- ============================================================================

CREATE OR REPLACE FUNCTION set_quiz_detail()
RETURNS TRIGGER AS $$
BEGIN
    -- Only set quiz_detail if it's empty and quiz_id is provided
    IF (NEW.quiz_detail IS NULL OR NEW.quiz_detail = '{}'::jsonb) AND NEW.quiz_id IS NOT NULL THEN
        SELECT jsonb_build_object(
            'title', q.title,
            'description', q.description,
            'category', q.category,
            'language', q.language,
            'image', q.image_url,
            'creator_username', p.username,
            'creator_avatar', p.avatar_url
        )
        INTO NEW.quiz_detail
        FROM quizzes q
        LEFT JOIN profiles p ON p.id = q.creator_id
        WHERE q.id = NEW.quiz_id;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- Step 5: Create trigger to auto-populate quiz_detail on INSERT
-- ============================================================================

DROP TRIGGER IF EXISTS trigger_set_quiz_detail ON game_sessions;

CREATE TRIGGER trigger_set_quiz_detail
    BEFORE INSERT ON game_sessions
    FOR EACH ROW
    EXECUTE FUNCTION set_quiz_detail();

-- ============================================================================
-- Step 6: Verification
-- ============================================================================

DO $$
DECLARE
    column_exists BOOLEAN;
    trigger_exists BOOLEAN;
    sessions_with_detail INTEGER;
    total_sessions INTEGER;
BEGIN
    -- Check if column exists
    SELECT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'game_sessions' 
        AND column_name = 'quiz_detail'
    ) INTO column_exists;
    
    -- Check if trigger exists
    SELECT EXISTS (
        SELECT 1 
        FROM pg_trigger 
        WHERE tgname = 'trigger_set_quiz_detail'
    ) INTO trigger_exists;
    
    -- Count sessions with detail
    SELECT COUNT(*) INTO sessions_with_detail
    FROM game_sessions
    WHERE quiz_detail IS NOT NULL AND quiz_detail != '{}'::jsonb;
    
    -- Count total sessions
    SELECT COUNT(*) INTO total_sessions
    FROM game_sessions;
    
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Migration Verification:';
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Column quiz_detail exists: %', column_exists;
    RAISE NOTICE 'Trigger exists: %', trigger_exists;
    RAISE NOTICE 'Sessions with detail: % / %', sessions_with_detail, total_sessions;
    
    IF column_exists AND trigger_exists THEN
        RAISE NOTICE '========================================';
        RAISE NOTICE '✅✅✅ MIGRATION SUCCESSFUL! ✅✅✅';
        RAISE NOTICE '========================================';
        RAISE NOTICE 'Quiz details will be automatically saved!';
        RAISE NOTICE 'Quiz info preserved even after deletion!';
    ELSE
        RAISE WARNING '⚠️ Migration may have issues';
    END IF;
END $$;

-- ============================================================================
-- Step 7: Show sample data structure
-- ============================================================================

DO $$
BEGIN
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Quiz Detail Structure:';
    RAISE NOTICE '========================================';
    RAISE NOTICE '{';
    RAISE NOTICE '  "title": "Quiz Title",';
    RAISE NOTICE '  "description": "Quiz Description",';
    RAISE NOTICE '  "category": "math",';
    RAISE NOTICE '  "language": "id",';
    RAISE NOTICE '  "image": "https://...",';
    RAISE NOTICE '  "creator_username": "username",';
    RAISE NOTICE '  "creator_avatar": "https://..."';
    RAISE NOTICE '}';
    RAISE NOTICE '========================================';
END $$;

COMMIT;

-- ============================================================================
-- Usage Notes:
-- ============================================================================
-- After this migration:
-- 1. New sessions automatically get quiz_detail populated via trigger
-- 2. Existing sessions with valid quiz_id are backfilled
-- 3. Application can manually set quiz_detail for more control
-- 4. Quiz info is preserved even if original quiz is deleted
-- 5. Search history by quiz title/category is possible
-- ============================================================================


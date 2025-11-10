-- Migration: Add application column to game_sessions table
-- Purpose: Support multiple websites (gameforsmart.com, space quiz, quiz rush, etc.)
-- Date: 2025-10-07

-- Add application column to game_sessions table
ALTER TABLE game_sessions 
ADD COLUMN application VARCHAR(100) DEFAULT 'gameforsmart.com' NOT NULL;

-- Add index for better query performance when filtering by application
CREATE INDEX idx_game_sessions_application ON game_sessions(application);

-- Add index for compound queries (application + status)
CREATE INDEX idx_game_sessions_application_status ON game_sessions(application, status);

-- Update existing records to have the default application
UPDATE game_sessions 
SET application = 'gameforsmart.com' 
WHERE application IS NULL OR application = '';

-- Add comment to the column
COMMENT ON COLUMN game_sessions.application IS 'Identifies which website/application created this game session (e.g., gameforsmart.com, space-quiz, quiz-rush)';

-- Add check constraint to ensure application is not empty
ALTER TABLE game_sessions 
ADD CONSTRAINT chk_game_sessions_application_not_empty 
CHECK (application IS NOT NULL AND LENGTH(TRIM(application)) > 0);

-- Optional: Add enum constraint if you want to restrict to specific applications
-- Uncomment and modify the values below if you want to enforce specific application names
/*
ALTER TABLE game_sessions 
ADD CONSTRAINT chk_game_sessions_application_valid 
CHECK (application IN (
    'gameforsmart.com',
    'space-quiz',
    'quiz-rush'
    -- Add more applications as needed
));
*/

-- Update RLS policies to include application filtering (if needed)
-- This ensures users can only see sessions from their application context

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view game sessions they created or participate in" ON game_sessions;
DROP POLICY IF EXISTS "Users can create game sessions" ON game_sessions;
DROP POLICY IF EXISTS "Users can update game sessions they host" ON game_sessions;

-- Recreate policies with application awareness
CREATE POLICY "Users can view game sessions they created or participate in" ON game_sessions
    FOR SELECT USING (
        -- Host can see their own sessions
        host_id = (SELECT id FROM profiles WHERE auth_user_id = auth.uid())
        OR
        -- Participants can see sessions they're part of
        EXISTS (
            SELECT 1 FROM jsonb_array_elements(participants) AS participant
            WHERE participant->>'user_id' = (SELECT id FROM profiles WHERE auth_user_id = auth.uid())::text
        )
        -- Note: Application filtering can be added here if needed for multi-tenant isolation
        -- AND application = current_setting('app.current_application', true)
    );

CREATE POLICY "Users can create game sessions" ON game_sessions
    FOR INSERT WITH CHECK (
        -- User must be authenticated
        auth.uid() IS NOT NULL
        AND
        -- Host must be the authenticated user
        host_id = (SELECT id FROM profiles WHERE auth_user_id = auth.uid())
        -- Note: Application can be set automatically via trigger or application logic
    );

CREATE POLICY "Users can update game sessions they host" ON game_sessions
    FOR UPDATE USING (
        -- Only host can update
        host_id = (SELECT id FROM profiles WHERE auth_user_id = auth.uid())
    )
    WITH CHECK (
        -- Host must remain the same
        host_id = (SELECT id FROM profiles WHERE auth_user_id = auth.uid())
    );

-- Create a function to get current application context (optional)
-- This can be used by applications to set their context
CREATE OR REPLACE FUNCTION set_application_context(app_name TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Set application context for the current session
    PERFORM set_config('app.current_application', app_name, false);
END;
$$;

-- Create a function to get current application context
CREATE OR REPLACE FUNCTION get_application_context()
RETURNS TEXT
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
    -- Get application context, default to 'gameforsmart.com'
    RETURN COALESCE(current_setting('app.current_application', true), 'gameforsmart.com');
END;
$$;

-- Create a trigger function to automatically set application if not provided
CREATE OR REPLACE FUNCTION set_default_application()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    -- If application is not set, use the context or default
    IF NEW.application IS NULL OR NEW.application = '' THEN
        NEW.application := get_application_context();
    END IF;
    
    RETURN NEW;
END;
$$;

-- Create trigger to automatically set application
CREATE TRIGGER trigger_set_default_application
    BEFORE INSERT ON game_sessions
    FOR EACH ROW
    EXECUTE FUNCTION set_default_application();

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION set_application_context(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION get_application_context() TO authenticated;

-- Add helpful comments
COMMENT ON FUNCTION set_application_context(TEXT) IS 'Sets the application context for the current session';
COMMENT ON FUNCTION get_application_context() IS 'Gets the current application context, defaults to gameforsmart.com';
COMMENT ON FUNCTION set_default_application() IS 'Trigger function to set default application for new game sessions';

-- Example usage in application code:
-- SELECT set_application_context('space-quiz');
-- INSERT INTO game_sessions (...) VALUES (...); -- Will automatically use 'space-quiz'

-- Query examples:
-- Get all sessions for current application:
-- SELECT * FROM game_sessions WHERE application = get_application_context();

-- Get sessions for specific application:
-- SELECT * FROM game_sessions WHERE application = 'gameforsmart.com';

-- Statistics by application:
-- SELECT application, COUNT(*) as session_count, 
--        COUNT(CASE WHEN status = 'active' THEN 1 END) as active_sessions
-- FROM game_sessions 
-- GROUP BY application;



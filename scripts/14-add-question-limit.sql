-- 14-add-question-limit.sql
-- Adds question_limit column to game_sessions table to support limiting the number of questions in a game

-- Add the question_limit column to game_sessions table
ALTER TABLE public.game_sessions 
ADD COLUMN question_limit text DEFAULT 'all';

-- Add comment to the column
COMMENT ON COLUMN public.game_sessions.question_limit IS 'Limits the number of questions shown in a game session (e.g. "10", "20", "all")';

-- Update RLS policies to include the new column
DO $$
BEGIN
  -- Check if the policy exists and drop it if it does
  IF EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'game_sessions' 
    AND policyname = 'Enable read access for all users'
  ) THEN
    DROP POLICY "Enable read access for all users" ON public.game_sessions;
  END IF;

  -- Recreate the policy with the updated column list
  CREATE POLICY "Enable read access for all users" ON public.game_sessions
    FOR SELECT
    USING (true);

  -- Check if the policy exists and drop it if it does
  IF EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'game_sessions' 
    AND policyname = 'Enable insert for authenticated users only'
  ) THEN
    DROP POLICY "Enable insert for authenticated users only" ON public.game_sessions;
  END IF;

  -- Recreate the policy with the updated column list
  CREATE POLICY "Enable insert for authenticated users only" ON public.game_sessions
    FOR INSERT
    WITH CHECK (auth.uid() = host_id);

  -- Check if the policy exists and drop it if it does
  IF EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'game_sessions' 
    AND policyname = 'Enable update for authenticated users based on host_id'
  ) THEN
    DROP POLICY "Enable update for authenticated users based on host_id" ON public.game_sessions;
  END IF;

  -- Recreate the policy with the updated column list
  CREATE POLICY "Enable update for authenticated users based on host_id" ON public.game_sessions
    FOR UPDATE
    USING (auth.uid() = host_id)
    WITH CHECK (auth.uid() = host_id);
END
$$;

-- Add a function to get questions based on question_limit
CREATE OR REPLACE FUNCTION get_limited_questions(
  session_id_input UUID
)
RETURNS SETOF questions
LANGUAGE plpgsql
AS $$
DECLARE
  session_record RECORD;
  question_limit_value INT;
  quiz_id_value UUID;
BEGIN
  -- Get the session and its question_limit
  SELECT question_limit, quiz_id INTO session_record
  FROM game_sessions
  WHERE id = session_id_input;
  
  -- If question_limit is 'all' or NULL, return all questions
  IF session_record.question_limit IS NULL OR session_record.question_limit = 'all' THEN
    RETURN QUERY
      SELECT q.*
      FROM questions q
      WHERE q.quiz_id = session_record.quiz_id
      ORDER BY q.order_index;
  ELSE
    -- Try to convert question_limit to integer
    BEGIN
      question_limit_value := session_record.question_limit::INT;
    EXCEPTION WHEN OTHERS THEN
      -- If conversion fails, return all questions
      RETURN QUERY
        SELECT q.*
        FROM questions q
        WHERE q.quiz_id = session_record.quiz_id
        ORDER BY q.order_index;
    END;
    
    -- Return a random subset of questions limited by question_limit_value
    RETURN QUERY
      SELECT q.*
      FROM questions q
      WHERE q.quiz_id = session_record.quiz_id
      ORDER BY RANDOM()
      LIMIT question_limit_value;
  END IF;
END;
$$;

-- Grant permissions for the new function
GRANT EXECUTE ON FUNCTION get_limited_questions(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_limited_questions(UUID) TO anon;
GRANT EXECUTE ON FUNCTION get_limited_questions(UUID) TO service_role;
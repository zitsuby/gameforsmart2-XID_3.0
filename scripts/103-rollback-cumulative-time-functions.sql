-- Rollback cumulative_time functions to old game_responses table structure
-- File: scripts/103-rollback-cumulative-time-functions.sql
-- Purpose: Restore old functions that use game_responses table instead of JSONB

-- Drop new JSONB-based functions
DROP FUNCTION IF EXISTS average_response_time(TEXT, TEXT);
DROP FUNCTION IF EXISTS get_participant_cumulative_times(TEXT, TEXT);
DROP FUNCTION IF EXISTS get_question_average_time(TEXT, TEXT);
DROP FUNCTION IF EXISTS get_session_timing_analytics(TEXT);

-- Restore old average_response_time function using game_responses table
CREATE OR REPLACE FUNCTION average_response_time(
  session_id_input uuid,
  participant_id_input uuid
)
RETURNS FLOAT AS $$
DECLARE
  avg_time FLOAT;
BEGIN
  -- Prioritize cumulative_time (stored in milliseconds) and convert to seconds
  -- Fallback to old started_at/ended_at calculation if cumulative_time is not available
  SELECT AVG(
    CASE 
      WHEN r.cumulative_time IS NOT NULL AND r.cumulative_time > 0 THEN 
        r.cumulative_time / 1000.0  -- Convert milliseconds to seconds
      WHEN r.started_at IS NOT NULL AND r.ended_at IS NOT NULL THEN 
        EXTRACT(EPOCH FROM (r.ended_at - r.started_at))  -- Fallback to last visit time
      ELSE 
        NULL
    END
  )
  INTO avg_time
  FROM game_responses r
  WHERE r.session_id = session_id_input
    AND r.participant_id = participant_id_input
    AND (
      (r.cumulative_time IS NOT NULL AND r.cumulative_time > 0) OR
      (r.started_at IS NOT NULL AND r.ended_at IS NOT NULL)
    );
  
  RETURN COALESCE(avg_time, 0);
END;
$$ LANGUAGE plpgsql;

-- Restore old get_participant_cumulative_times function
CREATE OR REPLACE FUNCTION get_participant_cumulative_times(
  session_id_input uuid,
  participant_id_input uuid
)
RETURNS TABLE(
  question_id uuid,
  cumulative_time_ms INTEGER,
  cumulative_time_seconds FLOAT,
  last_visit_seconds FLOAT,
  answer_id uuid,
  has_answer BOOLEAN
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    r.question_id,
    COALESCE(r.cumulative_time, 0) as cumulative_time_ms,
    COALESCE(r.cumulative_time, 0) / 1000.0 as cumulative_time_seconds,
    CASE 
      WHEN r.started_at IS NOT NULL AND r.ended_at IS NOT NULL THEN
        EXTRACT(EPOCH FROM (r.ended_at - r.started_at))
      ELSE 0
    END as last_visit_seconds,
    r.answer_id,
    r.answer_id IS NOT NULL as has_answer
  FROM game_responses r
  WHERE r.session_id = session_id_input
    AND r.participant_id = participant_id_input
  ORDER BY r.created_at;
END;
$$ LANGUAGE plpgsql;

-- Restore old get_question_average_time function
CREATE OR REPLACE FUNCTION get_question_average_time(
  session_id_input uuid,
  question_id_input uuid
)
RETURNS FLOAT AS $$
DECLARE
  avg_time FLOAT;
BEGIN
  SELECT AVG(
    CASE 
      WHEN r.cumulative_time IS NOT NULL AND r.cumulative_time > 0 THEN 
        r.cumulative_time / 1000.0  -- Convert milliseconds to seconds
      WHEN r.started_at IS NOT NULL AND r.ended_at IS NOT NULL THEN 
        EXTRACT(EPOCH FROM (r.ended_at - r.started_at))  -- Fallback to last visit time
      ELSE 
        NULL
    END
  )
  INTO avg_time
  FROM game_responses r
  WHERE r.session_id = session_id_input
    AND r.question_id = question_id_input
    AND (
      (r.cumulative_time IS NOT NULL AND r.cumulative_time > 0) OR
      (r.started_at IS NOT NULL AND r.ended_at IS NOT NULL)
    );
  
  RETURN COALESCE(avg_time, 0);
END;
$$ LANGUAGE plpgsql;

-- Grant permissions for restored functions
GRANT EXECUTE ON FUNCTION average_response_time(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION average_response_time(uuid, uuid) TO anon;
GRANT EXECUTE ON FUNCTION get_participant_cumulative_times(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION get_participant_cumulative_times(uuid, uuid) TO anon;
GRANT EXECUTE ON FUNCTION get_question_average_time(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION get_question_average_time(uuid, uuid) TO anon;

-- Add helpful comments for restored functions
COMMENT ON FUNCTION average_response_time(uuid, uuid) IS 
'Calculates average response time prioritizing cumulative_time (milliseconds) over started_at/ended_at calculation (RESTORED OLD VERSION)';

COMMENT ON FUNCTION get_participant_cumulative_times(uuid, uuid) IS 
'Returns detailed timing information for all questions answered by a participant from game_responses table (RESTORED OLD VERSION)';

COMMENT ON FUNCTION get_question_average_time(uuid, uuid) IS 
'Calculates average response time for a specific question across all participants from game_responses table (RESTORED OLD VERSION)';

RAISE NOTICE '=== Cumulative time functions rolled back to game_responses table structure ===';
RAISE NOTICE 'Functions now use game_responses table instead of game_sessions.responses JSONB';
RAISE NOTICE 'Parameter types changed back to uuid instead of TEXT';

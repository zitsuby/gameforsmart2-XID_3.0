-- Update average_response_time function to use cumulative_time (millisecond precision)
-- This replaces the old function that used started_at/ended_at calculation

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

-- Add comment to document the change
COMMENT ON FUNCTION average_response_time(uuid, uuid) IS 'Calculates average response time prioritizing cumulative_time (milliseconds) over started_at/ended_at calculation';

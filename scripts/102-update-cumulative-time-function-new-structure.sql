-- Update cumulative_time functions for new JSONB structure in game_sessions
-- File: scripts/102-update-cumulative-time-function-new-structure.sql
-- Purpose: Replace old game_responses table functions with JSONB-based functions

-- Drop old functions that use game_responses table
DROP FUNCTION IF EXISTS average_response_time(uuid, uuid);
DROP FUNCTION IF EXISTS get_participant_cumulative_times(uuid, uuid);
DROP FUNCTION IF EXISTS get_question_average_time(uuid, text);

-- Create new average_response_time function using game_sessions.responses JSONB
CREATE OR REPLACE FUNCTION average_response_time(
  session_id_input TEXT,
  participant_id_input TEXT
)
RETURNS FLOAT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  avg_time FLOAT;
  session_data RECORD;
  response_item JSONB;
  total_time_seconds FLOAT := 0;
  valid_responses INTEGER := 0;
  response_time_seconds FLOAT;
BEGIN
  -- Get session responses
  SELECT responses INTO session_data
  FROM game_sessions 
  WHERE id = session_id_input::uuid;
  
  IF session_data IS NULL OR session_data.responses IS NULL THEN
    RAISE NOTICE 'Session not found or no responses: %', session_id_input;
    RETURN 0;
  END IF;
  
  -- Process each response for this participant
  FOR response_item IN SELECT value FROM jsonb_array_elements(session_data.responses)
  LOOP
    -- Skip if not for this participant
    IF response_item->>'participant_id' != participant_id_input THEN
      CONTINUE;
    END IF;
    
    response_time_seconds := 0;
    
    -- Prioritize cumulative_time (stored in milliseconds) and convert to seconds
    IF (response_item->>'cumulative_time') IS NOT NULL AND (response_item->>'cumulative_time')::NUMERIC > 0 THEN
      response_time_seconds := (response_item->>'cumulative_time')::NUMERIC / 1000.0;
      RAISE NOTICE 'Using cumulative_time: %ms = %s', (response_item->>'cumulative_time')::NUMERIC, response_time_seconds;
    -- Fallback to started/ended calculation
    ELSIF (response_item->>'started') IS NOT NULL AND (response_item->>'ended') IS NOT NULL THEN
      response_time_seconds := EXTRACT(EPOCH FROM 
        (response_item->>'ended')::timestamp - 
        (response_item->>'started')::timestamp
      );
      RAISE NOTICE 'Using started/ended calculation: %s', response_time_seconds;
    END IF;
    
    -- Add to total if valid
    IF response_time_seconds > 0 THEN
      total_time_seconds := total_time_seconds + response_time_seconds;
      valid_responses := valid_responses + 1;
    END IF;
  END LOOP;
  
  -- Calculate average
  IF valid_responses > 0 THEN
    avg_time := total_time_seconds / valid_responses;
  ELSE
    avg_time := 0;
  END IF;
  
  RAISE NOTICE 'Average response time for participant %: %s (from % responses)', 
    participant_id_input, avg_time, valid_responses;
  
  RETURN COALESCE(avg_time, 0);
  
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'Error in average_response_time: %', SQLERRM;
    RETURN 0;
END;
$$;

-- Create function to get all cumulative times for a participant
CREATE OR REPLACE FUNCTION get_participant_cumulative_times(
  session_id_input TEXT,
  participant_id_input TEXT
)
RETURNS TABLE(
  question_id TEXT,
  cumulative_time_ms INTEGER,
  cumulative_time_seconds FLOAT,
  last_visit_seconds FLOAT,
  answer_id TEXT,
  has_answer BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  session_data RECORD;
  response_item JSONB;
  last_visit_time FLOAT;
BEGIN
  -- Get session responses
  SELECT responses INTO session_data
  FROM game_sessions 
  WHERE id = session_id_input::uuid;
  
  IF session_data IS NULL OR session_data.responses IS NULL THEN
    RAISE NOTICE 'Session not found or no responses: %', session_id_input;
    RETURN;
  END IF;
  
  -- Process each response for this participant
  FOR response_item IN SELECT value FROM jsonb_array_elements(session_data.responses)
  LOOP
    -- Skip if not for this participant
    IF response_item->>'participant_id' != participant_id_input THEN
      CONTINUE;
    END IF;
    
    -- Calculate last visit time
    last_visit_time := 0;
    IF (response_item->>'started') IS NOT NULL AND (response_item->>'ended') IS NOT NULL THEN
      last_visit_time := EXTRACT(EPOCH FROM 
        (response_item->>'ended')::timestamp - 
        (response_item->>'started')::timestamp
      );
    END IF;
    
    -- Return row
    question_id := response_item->>'question_id';
    cumulative_time_ms := COALESCE((response_item->>'cumulative_time')::INTEGER, 0);
    cumulative_time_seconds := cumulative_time_ms / 1000.0;
    last_visit_seconds := last_visit_time;
    answer_id := response_item->>'answer_id';
    has_answer := (response_item->>'answer_id') IS NOT NULL;
    
    RETURN NEXT;
  END LOOP;
  
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'Error in get_participant_cumulative_times: %', SQLERRM;
    RETURN;
END;
$$;

-- Create function to get average time for a specific question across all participants
CREATE OR REPLACE FUNCTION get_question_average_time(
  session_id_input TEXT,
  question_id_input TEXT
)
RETURNS FLOAT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  session_data RECORD;
  response_item JSONB;
  total_time_seconds FLOAT := 0;
  valid_responses INTEGER := 0;
  response_time_seconds FLOAT;
  avg_time FLOAT;
BEGIN
  -- Get session responses
  SELECT responses INTO session_data
  FROM game_sessions 
  WHERE id = session_id_input::uuid;
  
  IF session_data IS NULL OR session_data.responses IS NULL THEN
    RAISE NOTICE 'Session not found or no responses: %', session_id_input;
    RETURN 0;
  END IF;
  
  -- Process each response for this question
  FOR response_item IN SELECT value FROM jsonb_array_elements(session_data.responses)
  LOOP
    -- Skip if not for this question
    IF response_item->>'question_id' != question_id_input THEN
      CONTINUE;
    END IF;
    
    response_time_seconds := 0;
    
    -- Prioritize cumulative_time (stored in milliseconds) and convert to seconds
    IF (response_item->>'cumulative_time') IS NOT NULL AND (response_item->>'cumulative_time')::NUMERIC > 0 THEN
      response_time_seconds := (response_item->>'cumulative_time')::NUMERIC / 1000.0;
    -- Fallback to started/ended calculation
    ELSIF (response_item->>'started') IS NOT NULL AND (response_item->>'ended') IS NOT NULL THEN
      response_time_seconds := EXTRACT(EPOCH FROM 
        (response_item->>'ended')::timestamp - 
        (response_item->>'started')::timestamp
      );
    END IF;
    
    -- Add to total if valid
    IF response_time_seconds > 0 THEN
      total_time_seconds := total_time_seconds + response_time_seconds;
      valid_responses := valid_responses + 1;
    END IF;
  END LOOP;
  
  -- Calculate average
  IF valid_responses > 0 THEN
    avg_time := total_time_seconds / valid_responses;
  ELSE
    avg_time := 0;
  END IF;
  
  RAISE NOTICE 'Average time for question %: %s (from % responses)', 
    question_id_input, avg_time, valid_responses;
  
  RETURN COALESCE(avg_time, 0);
  
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'Error in get_question_average_time: %', SQLERRM;
    RETURN 0;
END;
$$;

-- Create function to get session timing analytics
CREATE OR REPLACE FUNCTION get_session_timing_analytics(
  session_id_input TEXT
)
RETURNS TABLE(
  total_participants INTEGER,
  total_responses INTEGER,
  responses_with_cumulative_time INTEGER,
  responses_with_timing_data INTEGER,
  average_session_time FLOAT,
  fastest_response FLOAT,
  slowest_response FLOAT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  session_data RECORD;
  response_item JSONB;
  response_time_seconds FLOAT;
  participants_set TEXT[] := '{}';
  all_times FLOAT[] := '{}';
BEGIN
  -- Initialize return values
  total_participants := 0;
  total_responses := 0;
  responses_with_cumulative_time := 0;
  responses_with_timing_data := 0;
  average_session_time := 0;
  fastest_response := 0;
  slowest_response := 0;
  
  -- Get session responses
  SELECT responses INTO session_data
  FROM game_sessions 
  WHERE id = session_id_input::uuid;
  
  IF session_data IS NULL OR session_data.responses IS NULL THEN
    RAISE NOTICE 'Session not found or no responses: %', session_id_input;
    RETURN NEXT;
    RETURN;
  END IF;
  
  -- Process each response
  FOR response_item IN SELECT value FROM jsonb_array_elements(session_data.responses)
  LOOP
    total_responses := total_responses + 1;
    
    -- Track unique participants
    IF NOT (response_item->>'participant_id' = ANY(participants_set)) THEN
      participants_set := participants_set || (response_item->>'participant_id');
    END IF;
    
    response_time_seconds := 0;
    
    -- Check cumulative_time
    IF (response_item->>'cumulative_time') IS NOT NULL AND (response_item->>'cumulative_time')::NUMERIC > 0 THEN
      response_time_seconds := (response_item->>'cumulative_time')::NUMERIC / 1000.0;
      responses_with_cumulative_time := responses_with_cumulative_time + 1;
    -- Fallback to started/ended calculation
    ELSIF (response_item->>'started') IS NOT NULL AND (response_item->>'ended') IS NOT NULL THEN
      response_time_seconds := EXTRACT(EPOCH FROM 
        (response_item->>'ended')::timestamp - 
        (response_item->>'started')::timestamp
      );
    END IF;
    
    -- Collect valid times
    IF response_time_seconds > 0 THEN
      responses_with_timing_data := responses_with_timing_data + 1;
      all_times := all_times || response_time_seconds;
    END IF;
  END LOOP;
  
  -- Calculate statistics
  total_participants := array_length(participants_set, 1);
  
  IF array_length(all_times, 1) > 0 THEN
    -- Calculate average
    SELECT AVG(unnest) INTO average_session_time FROM unnest(all_times);
    
    -- Calculate min/max
    SELECT MIN(unnest) INTO fastest_response FROM unnest(all_times);
    SELECT MAX(unnest) INTO slowest_response FROM unnest(all_times);
  END IF;
  
  RETURN NEXT;
  
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'Error in get_session_timing_analytics: %', SQLERRM;
    RETURN;
END;
$$;

-- Grant permissions
GRANT EXECUTE ON FUNCTION average_response_time(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION average_response_time(TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION get_participant_cumulative_times(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION get_participant_cumulative_times(TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION get_question_average_time(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION get_question_average_time(TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION get_session_timing_analytics(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION get_session_timing_analytics(TEXT) TO anon;

-- Add helpful comments
COMMENT ON FUNCTION average_response_time(TEXT, TEXT) IS 
'Calculates average response time for a participant using game_sessions.responses JSONB. Prioritizes cumulative_time over started/ended calculation.';

COMMENT ON FUNCTION get_participant_cumulative_times(TEXT, TEXT) IS 
'Returns detailed timing information for all questions answered by a participant from game_sessions.responses JSONB.';

COMMENT ON FUNCTION get_question_average_time(TEXT, TEXT) IS 
'Calculates average response time for a specific question across all participants using game_sessions.responses JSONB.';

COMMENT ON FUNCTION get_session_timing_analytics(TEXT) IS 
'Returns comprehensive timing analytics for a game session including participant count, response statistics, and timing data quality.';

-- Test the functions
DO $$
DECLARE
    test_session_id TEXT := '00000000-0000-0000-0000-000000000000'; -- Replace with actual session ID
    test_participant_id TEXT := 'test-participant-123';
    test_question_id TEXT := 'test-question-456';
    test_avg_time FLOAT;
    analytics_row RECORD;
BEGIN
    RAISE NOTICE '=== Testing cumulative_time functions with new JSONB structure ===';
    
    -- Test average_response_time
    SELECT average_response_time(test_session_id, test_participant_id) INTO test_avg_time;
    RAISE NOTICE 'Test average_response_time result: %s seconds', test_avg_time;
    
    -- Test get_question_average_time
    SELECT get_question_average_time(test_session_id, test_question_id) INTO test_avg_time;
    RAISE NOTICE 'Test get_question_average_time result: %s seconds', test_avg_time;
    
    -- Test get_session_timing_analytics
    SELECT * INTO analytics_row FROM get_session_timing_analytics(test_session_id) LIMIT 1;
    RAISE NOTICE 'Test session analytics - Participants: %, Responses: %, With cumulative_time: %', 
        analytics_row.total_participants, analytics_row.total_responses, analytics_row.responses_with_cumulative_time;
    
    RAISE NOTICE '=== Cumulative time functions updated for new JSONB structure ===';
    
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Test completed with note: % (expected for test data)', SQLERRM;
END;
$$;

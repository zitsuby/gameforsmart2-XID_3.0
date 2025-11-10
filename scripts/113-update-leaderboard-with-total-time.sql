-- Update get_game_leaderboard function to include total completion time and better sorting
-- This function calculates total time from participants.started to participants.ended
-- and sorts by score first, then by total completion time (faster completion wins)

DROP FUNCTION IF EXISTS get_game_leaderboard(TEXT);

CREATE OR REPLACE FUNCTION get_game_leaderboard(p_session_id TEXT)
RETURNS TABLE (
    participant_id TEXT,
    nickname TEXT,
    score INTEGER,
    rank INTEGER,
    user_id TEXT,
    avatar_url TEXT,
    total_completion_time INTEGER -- in seconds, null if not completed
) 
LANGUAGE plpgsql
AS $$
DECLARE
    session_record RECORD;
    participant_record RECORD;
    current_rank INTEGER := 1;
    previous_score INTEGER := -1;
    previous_time INTEGER := -1;
    rank_counter INTEGER := 0;
BEGIN
    -- Get session data
    SELECT gs.participants 
    INTO session_record
    FROM game_sessions gs 
    WHERE gs.id = p_session_id;
    
    IF session_record IS NULL THEN
        RAISE EXCEPTION 'Session not found: %', p_session_id;
    END IF;

    -- Create temporary table to store participants with calculated total time
    CREATE TEMP TABLE temp_participants AS
    SELECT 
        p.value->>'id' as participant_id,
        p.value->>'nickname' as nickname,
        COALESCE((p.value->>'score')::INTEGER, 0) as score,
        p.value->>'user_id' as user_id,
        p.value->>'started' as started_time,
        p.value->>'ended' as ended_time,
        CASE 
            WHEN p.value->>'started' IS NOT NULL 
                 AND p.value->>'ended' IS NOT NULL 
                 AND p.value->>'started' != 'null' 
                 AND p.value->>'ended' != 'null'
            THEN EXTRACT(EPOCH FROM (
                (p.value->>'ended')::TIMESTAMP - (p.value->>'started')::TIMESTAMP
            ))::INTEGER
            ELSE NULL
        END as total_completion_time
    FROM jsonb_array_elements(session_record.participants) as p;

    -- Return results with proper ranking
    -- Sort by score DESC, then by total_completion_time ASC (faster wins), then by nickname
    FOR participant_record IN 
        SELECT 
            tp.participant_id,
            tp.nickname,
            tp.score,
            tp.user_id,
            tp.total_completion_time,
            -- Get avatar from profiles table if user_id exists
            COALESCE(prof.avatar_url, null) as avatar_url
        FROM temp_participants tp
        LEFT JOIN profiles prof ON tp.user_id = prof.id
        ORDER BY 
            tp.score DESC,
            CASE 
                WHEN tp.total_completion_time IS NULL THEN 1 
                ELSE 0 
            END,
            tp.total_completion_time ASC,
            tp.nickname ASC
    LOOP
        rank_counter := rank_counter + 1;
        
        -- Update rank only if score or time is different from previous participant
        IF participant_record.score != previous_score OR 
           COALESCE(participant_record.total_completion_time, -1) != previous_time THEN
            current_rank := rank_counter;
        END IF;
        
        -- Return the participant data
        participant_id := participant_record.participant_id;
        nickname := participant_record.nickname;
        score := participant_record.score;
        rank := current_rank;
        user_id := participant_record.user_id;
        avatar_url := participant_record.avatar_url;
        total_completion_time := participant_record.total_completion_time;
        
        RETURN NEXT;
        
        -- Update previous values for next iteration
        previous_score := participant_record.score;
        previous_time := COALESCE(participant_record.total_completion_time, -1);
    END LOOP;

    -- Clean up temp table
    DROP TABLE temp_participants;
    
    RETURN;
END;
$$;

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION get_game_leaderboard(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION get_game_leaderboard(TEXT) TO anon;

-- Test the function (optional - comment out in production)
-- SELECT * FROM get_game_leaderboard('your-test-session-id');

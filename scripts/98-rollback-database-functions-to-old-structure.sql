-- Rollback script for database functions
-- File: scripts/98-rollback-database-functions-to-old-structure.sql
-- Purpose: Rollback database functions to work with old structure only

-- Drop new functions
DROP FUNCTION IF EXISTS calculate_score(TEXT, TEXT);
DROP FUNCTION IF EXISTS get_game_leaderboard(TEXT);
DROP FUNCTION IF EXISTS validate_question_structure(JSONB);
DROP FUNCTION IF EXISTS get_question_correct_answer_id(JSONB);

-- Restore original calculate_score function (old structure only)
CREATE OR REPLACE FUNCTION calculate_score(
    session_id_input TEXT,
    participant_id_input TEXT
) RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    total_score INTEGER := 0;
    response_record RECORD;
    question_data JSONB;
    correct_answer_id TEXT;
    response_time_seconds NUMERIC;
    time_bonus INTEGER;
    base_points INTEGER;
BEGIN
    -- Get responses from game_sessions JSONB
    FOR response_record IN
        SELECT 
            jsonb_array_elements(gs.responses) as response,
            gs.current_questions
        FROM game_sessions gs
        WHERE gs.id = session_id_input::uuid
    LOOP
        -- Extract response data
        IF (response_record.response->>'participant_id') = participant_id_input THEN
            -- Find question data from current_questions
            SELECT jsonb_array_elements(response_record.current_questions)
            INTO question_data
            WHERE (jsonb_array_elements(response_record.current_questions)->>'id') = 
                  (response_record.response->>'question_id');
            
            IF question_data IS NOT NULL THEN
                -- Old structure only
                SELECT answer->>'id' INTO correct_answer_id
                FROM jsonb_array_elements(question_data->'answers') as answer
                WHERE (answer->>'is_correct')::boolean = true;
                
                base_points := COALESCE((question_data->>'points')::INTEGER, 10);
                
                -- Check if answer is correct
                IF (response_record.response->>'answer_id') = correct_answer_id THEN
                    -- Calculate time bonus based on response time
                    response_time_seconds := 0;
                    
                    IF (response_record.response->>'started_at') IS NOT NULL AND 
                       (response_record.response->>'ended_at') IS NOT NULL THEN
                        response_time_seconds := EXTRACT(EPOCH FROM 
                            (response_record.response->>'ended_at')::timestamp - 
                            (response_record.response->>'started_at')::timestamp
                        );
                    END IF;
                    
                    -- Calculate time bonus (faster = more bonus)
                    time_bonus := 0;
                    IF response_time_seconds > 0 AND response_time_seconds <= 30 THEN
                        time_bonus := ROUND(base_points * (30 - response_time_seconds) / 60.0);
                        time_bonus := GREATEST(0, LEAST(time_bonus, base_points / 2));
                    END IF;
                    
                    total_score := total_score + base_points + time_bonus;
                END IF;
            END IF;
        END IF;
    END LOOP;
    
    -- Update participant score
    UPDATE game_sessions 
    SET participants = (
        SELECT jsonb_agg(
            CASE 
                WHEN participant->>'id' = participant_id_input 
                THEN jsonb_set(participant, '{score}', to_jsonb(total_score))
                ELSE participant
            END
        )
        FROM jsonb_array_elements(participants) as participant
    )
    WHERE id = session_id_input::uuid;
    
    RETURN total_score;
    
EXCEPTION
    WHEN OTHERS THEN
        RETURN 0;
END;
$$;

-- Restore original get_game_leaderboard function
CREATE OR REPLACE FUNCTION get_game_leaderboard(p_session_id TEXT)
RETURNS TABLE(
    participant_id TEXT,
    nickname TEXT,
    score INTEGER,
    rank BIGINT,
    user_id TEXT,
    avatar_url TEXT
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    WITH participant_data AS (
        SELECT 
            p->>'id' as p_id,
            p->>'nickname' as p_nickname,
            COALESCE((p->>'score')::INTEGER, 0) as p_score,
            p->>'user_id' as p_user_id
        FROM game_sessions gs,
             jsonb_array_elements(gs.participants) as p
        WHERE gs.id = p_session_id::uuid
    ),
    ranked_participants AS (
        SELECT 
            pd.*,
            RANK() OVER (ORDER BY pd.p_score DESC, pd.p_nickname ASC) as p_rank
        FROM participant_data pd
    ),
    participants_with_avatars AS (
        SELECT 
            rp.*,
            COALESCE(prof.avatar_url, '') as p_avatar_url
        FROM ranked_participants rp
        LEFT JOIN profiles prof ON rp.p_user_id::uuid = prof.id
    )
    SELECT 
        pwa.p_id::TEXT,
        pwa.p_nickname::TEXT,
        pwa.p_score::INTEGER,
        pwa.p_rank::BIGINT,
        COALESCE(pwa.p_user_id, '')::TEXT,
        COALESCE(pwa.p_avatar_url, '')::TEXT
    FROM participants_with_avatars pwa
    ORDER BY pwa.p_rank ASC, pwa.p_nickname ASC;
    
EXCEPTION
    WHEN OTHERS THEN
        RETURN;
END;
$$;

-- Grant permissions
GRANT EXECUTE ON FUNCTION calculate_score(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION calculate_score(TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION get_game_leaderboard(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION get_game_leaderboard(TEXT) TO anon;

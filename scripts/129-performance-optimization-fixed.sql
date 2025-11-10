-- ===================================
-- Script: 129-performance-optimization-fixed.sql
-- Purpose: FIXED Performance optimization based on actual database structure
-- Date: 2025-01-15
-- Author: Performance Optimization Team
-- ===================================
-- This is the CORRECTED version based on your actual database structure
-- Tested against real table columns and data types
-- ===================================

BEGIN;

-- ===================================
-- 1. FIXED: OPTIMIZED FRIENDS COUNT FUNCTION
-- ===================================
-- Verified columns: requester_id, addressee_id, status (all TEXT/XID format)

DROP FUNCTION IF EXISTS get_mutual_friends_count(UUID);

CREATE OR REPLACE FUNCTION get_mutual_friends_count(user_uuid UUID)
RETURNS TABLE(
  friends_count INTEGER,
  followers_count INTEGER,
  following_count INTEGER,
  pending_requests_received INTEGER,
  pending_requests_sent INTEGER
) AS $$
DECLARE
  user_xid TEXT;
BEGIN
  -- Get user's XID from UUID (auth_user_id)
  SELECT id INTO user_xid 
  FROM profiles 
  WHERE auth_user_id = user_uuid;
  
  -- Return zeros if user not found
  IF user_xid IS NULL THEN
    RETURN QUERY SELECT 0, 0, 0, 0, 0;
    RETURN;
  END IF;
  
  RETURN QUERY
  SELECT 
    -- Mutual friends count (both follow each other)
    (SELECT COUNT(*)::INTEGER
     FROM friendships f1
     WHERE f1.requester_id = user_xid
     AND f1.status = 'accepted'
     AND EXISTS (
       SELECT 1 FROM friendships f2
       WHERE f2.requester_id = f1.addressee_id
       AND f2.addressee_id = user_xid
       AND f2.status = 'accepted'
     )) as friends_count,
    
    -- Followers count (people following this user)
    (SELECT COUNT(*)::INTEGER
     FROM friendships
     WHERE addressee_id = user_xid
     AND status = 'accepted') as followers_count,
    
    -- Following count (people this user follows)
    (SELECT COUNT(*)::INTEGER
     FROM friendships
     WHERE requester_id = user_xid
     AND status = 'accepted') as following_count,
    
    -- Pending requests received
    (SELECT COUNT(*)::INTEGER
     FROM friendships
     WHERE addressee_id = user_xid
     AND status = 'pending') as pending_requests_received,
    
    -- Pending requests sent
    (SELECT COUNT(*)::INTEGER
     FROM friendships
     WHERE requester_id = user_xid
     AND status = 'pending') as pending_requests_sent;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION get_mutual_friends_count IS 'Optimized function to get all friendship counts in a single query - FIXED version';

-- ===================================
-- 2. FIXED: USER STATISTICS FUNCTION
-- ===================================
-- Verified columns: creator_id, host_id, user_id (all TEXT/XID format)

DROP FUNCTION IF EXISTS get_user_stats(TEXT);

CREATE OR REPLACE FUNCTION get_user_stats(user_xid TEXT)
RETURNS TABLE(
  total_quizzes BIGINT,
  total_questions BIGINT,
  total_game_sessions BIGINT,
  total_participants BIGINT,
  total_groups BIGINT,
  unread_notifications BIGINT,
  total_learn_sessions BIGINT,
  average_quiz_score NUMERIC
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    -- Total quizzes created (creator_id column)
    (SELECT COUNT(*) FROM quizzes WHERE creator_id = user_xid),
    
    -- Total questions across all quizzes (questions is JSONB array)
    COALESCE((SELECT SUM(jsonb_array_length(questions)) 
              FROM quizzes WHERE creator_id = user_xid), 0),
    
    -- Total game sessions hosted (host_id column)
    (SELECT COUNT(*) FROM game_sessions WHERE host_id = user_xid),
    
    -- Total participants across all sessions (participants is JSONB array)
    COALESCE((SELECT SUM(jsonb_array_length(participants)) 
              FROM game_sessions WHERE host_id = user_xid), 0),
    
    -- Total groups (creator_id column, members is JSONB array)
    (SELECT COUNT(*) FROM groups 
     WHERE creator_id = user_xid 
     OR members @> jsonb_build_array(jsonb_build_object('user', user_xid))),
    
    -- Unread notifications count (notifications is JSONB array)
    COALESCE((SELECT COUNT(*) 
              FROM jsonb_array_elements(
                (SELECT notifications FROM profiles WHERE id = user_xid)
              ) n 
              WHERE (n->>'read')::boolean = false), 0),
    
    -- Total learn sessions (user_id column)
    (SELECT COUNT(*) FROM learn_sessions WHERE user_id = user_xid),
    
    -- Average score from learn sessions (responses is JSONB array)
    COALESCE((SELECT AVG(
                (SELECT COUNT(*) FILTER (WHERE (r->>'is_correct')::boolean)::NUMERIC * 100 / 
                 NULLIF(jsonb_array_length(responses), 0)
                )
              )
              FROM learn_sessions 
              WHERE user_id = user_xid 
              AND status = 'completed'
              AND responses IS NOT NULL), 0)::NUMERIC(10,2);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

COMMENT ON FUNCTION get_user_stats IS 'Get comprehensive user statistics - FIXED for actual table structure';

-- ===================================
-- 3. FIXED: DASHBOARD DATA FUNCTION
-- ===================================
-- Returns all dashboard data in proper JSON format

DROP FUNCTION IF EXISTS get_dashboard_data_optimized(UUID);

CREATE OR REPLACE FUNCTION get_dashboard_data_optimized(user_uuid UUID)
RETURNS JSON AS $$
DECLARE
  user_xid TEXT;
  result JSON;
BEGIN
  -- Get user XID from auth_user_id
  SELECT id INTO user_xid FROM profiles WHERE auth_user_id = user_uuid;
  
  IF user_xid IS NULL THEN
    RETURN '{}'::JSON;
  END IF;
  
  -- Build complete dashboard data
  SELECT json_build_object(
    'profile', (
      SELECT row_to_json(p.*) 
      FROM (
        SELECT id, username, fullname, email, avatar_url, country, language,
               last_active, created_at, is_profile_public,
               COALESCE(jsonb_array_length(notifications), 0) as total_notifications,
               COALESCE((SELECT COUNT(*) FILTER (WHERE NOT (n->>'read')::boolean) 
                FROM jsonb_array_elements(notifications) n), 0) as unread_notifications
        FROM profiles WHERE auth_user_id = user_uuid
      ) p
    ),
    'quizzes', (
      SELECT COALESCE(json_agg(q.* ORDER BY q.created_at DESC), '[]'::json)
      FROM (
        SELECT id, title, description, category, language, is_public,
               COALESCE(jsonb_array_length(questions), 0) as question_count, 
               created_at, updated_at
        FROM quizzes 
        WHERE creator_id = user_xid 
        LIMIT 10
      ) q
    ),
    'recentSessions', (
      SELECT COALESCE(json_agg(s.* ORDER BY s.created_at DESC), '[]'::json)
      FROM (
        SELECT id, game_pin, status, application,
               COALESCE(jsonb_array_length(participants), 0) as participant_count,
               created_at, started_at, ended_at,
               CASE 
                 WHEN ended_at IS NOT NULL AND started_at IS NOT NULL 
                 THEN EXTRACT(EPOCH FROM (ended_at - started_at))::INTEGER
                 ELSE NULL
               END as duration_seconds
        FROM game_sessions 
        WHERE host_id = user_xid 
        LIMIT 5
      ) s
    ),
    'groups', (
      SELECT COALESCE(json_agg(g.* ORDER BY g.created_at DESC), '[]'::json)
      FROM (
        SELECT id, name, description, avatar_url, invite_code,
               COALESCE(jsonb_array_length(members), 0) as member_count,
               (creator_id = user_xid) as is_owner,
               created_at
        FROM groups 
        WHERE creator_id = user_xid 
           OR members @> jsonb_build_array(jsonb_build_object('user', user_xid))
        LIMIT 5
      ) g
    ),
    'learnSessions', (
      SELECT COALESCE(json_agg(l.* ORDER BY l.created_at DESC), '[]'::json)
      FROM (
        SELECT id, quiz_id, status,
               COALESCE(jsonb_array_length(responses), 0) as responses_count,
               created_at, started_at, ended_at
        FROM learn_sessions
        WHERE user_id = user_xid
        LIMIT 5
      ) l
    )
  ) INTO result;
  
  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

COMMENT ON FUNCTION get_dashboard_data_optimized IS 'Load all dashboard data in single optimized query - FIXED version';

-- ===================================
-- 4. LEADERBOARD FUNCTION (NEW)
-- ===================================
-- Optimized leaderboard calculation

DROP FUNCTION IF EXISTS get_quiz_leaderboard(TEXT, INTEGER);

CREATE OR REPLACE FUNCTION get_quiz_leaderboard(
  quiz_xid TEXT,
  limit_count INTEGER DEFAULT 10
)
RETURNS TABLE(
  rank BIGINT,
  participant_data JSONB,
  score INTEGER,
  total_time_ms BIGINT
) AS $$
BEGIN
  RETURN QUERY
  WITH participant_scores AS (
    SELECT 
      p->>'user' as user_id,
      p->>'nick' as nickname,
      (p->>'score')::INTEGER as score,
      COALESCE((
        SELECT SUM((r->>'response_time')::INTEGER)
        FROM jsonb_array_elements(gs.responses) r
        WHERE r->>'user' = p->>'user'
      ), 0) as total_time_ms
    FROM game_sessions gs
    CROSS JOIN LATERAL jsonb_array_elements(gs.participants) p
    WHERE gs.quiz_id = quiz_xid
      AND gs.status = 'finished'
  ),
  ranked_scores AS (
    SELECT 
      ps.user_id,
      ps.nickname,
      ps.score,
      ps.total_time_ms,
      pr.username,
      pr.avatar_url,
      ROW_NUMBER() OVER (ORDER BY ps.score DESC, ps.total_time_ms ASC) as rank
    FROM participant_scores ps
    LEFT JOIN profiles pr ON pr.id = ps.user_id
  )
  SELECT 
    rank,
    jsonb_build_object(
      'user_id', user_id,
      'nickname', nickname,
      'username', username,
      'avatar_url', avatar_url
    ) as participant_data,
    score,
    total_time_ms
  FROM ranked_scores
  ORDER BY rank
  LIMIT limit_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

COMMENT ON FUNCTION get_quiz_leaderboard IS 'Get quiz leaderboard with time-based tiebreaker';

-- ===================================
-- 5. SEARCH USERS FUNCTION
-- ===================================

DROP FUNCTION IF EXISTS search_users(TEXT, INTEGER, INTEGER);

CREATE OR REPLACE FUNCTION search_users(
  search_query TEXT,
  limit_count INTEGER DEFAULT 20,
  offset_count INTEGER DEFAULT 0
)
RETURNS TABLE(
  id TEXT,
  username TEXT,
  fullname TEXT,
  avatar_url TEXT,
  is_online BOOLEAN,
  last_active TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    p.id,
    p.username,
    p.fullname,
    p.avatar_url,
    (p.last_active > NOW() - INTERVAL '15 minutes') as is_online,
    p.last_active
  FROM profiles p
  WHERE (
    p.username ILIKE '%' || search_query || '%' 
    OR p.fullname ILIKE '%' || search_query || '%'
  )
  AND p.is_profile_public = true
  ORDER BY 
    CASE 
      WHEN p.username ILIKE search_query || '%' THEN 1
      WHEN p.fullname ILIKE search_query || '%' THEN 2
      ELSE 3
    END,
    p.last_active DESC NULLS LAST
  LIMIT limit_count
  OFFSET offset_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

COMMENT ON FUNCTION search_users IS 'Optimized user search with relevance ranking';

-- ===================================
-- 6. GROUP ACTIVITY SUMMARY
-- ===================================

DROP FUNCTION IF EXISTS get_group_activity_summary(TEXT, INTEGER);

CREATE OR REPLACE FUNCTION get_group_activity_summary(
  group_xid TEXT,
  days_back INTEGER DEFAULT 7
)
RETURNS TABLE(
  activity_type TEXT,
  activity_count BIGINT,
  unique_users BIGINT,
  last_activity TIMESTAMP
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    (a->>'type')::TEXT as activity_type,
    COUNT(*) as activity_count,
    COUNT(DISTINCT (a->>'user')::TEXT) as unique_users,
    MAX((a->>'created')::TIMESTAMP) as last_activity
  FROM groups g
  CROSS JOIN LATERAL jsonb_array_elements(g.activities) a
  WHERE g.id = group_xid
    AND (a->>'created')::TIMESTAMP > NOW() - (days_back || ' days')::INTERVAL
  GROUP BY (a->>'type')::TEXT
  ORDER BY activity_count DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

COMMENT ON FUNCTION get_group_activity_summary IS 'Get summarized group activities';

-- ===================================
-- 7. CRITICAL PERFORMANCE INDEXES
-- ===================================
-- These indexes are essential for the functions above

-- Friendships indexes (most important for friends page)
CREATE INDEX IF NOT EXISTS idx_friendships_requester_status 
  ON friendships(requester_id, status);
  
CREATE INDEX IF NOT EXISTS idx_friendships_addressee_status 
  ON friendships(addressee_id, status);

CREATE INDEX IF NOT EXISTS idx_friendships_status 
  ON friendships(status);

-- Profiles indexes
CREATE INDEX IF NOT EXISTS idx_profiles_auth_user_id 
  ON profiles(auth_user_id);

CREATE INDEX IF NOT EXISTS idx_profiles_username_lower 
  ON profiles(LOWER(username));

CREATE INDEX IF NOT EXISTS idx_profiles_last_active 
  ON profiles(last_active DESC NULLS LAST);

CREATE INDEX IF NOT EXISTS idx_profiles_public 
  ON profiles(is_profile_public);

-- Quizzes indexes
CREATE INDEX IF NOT EXISTS idx_quizzes_creator_id 
  ON quizzes(creator_id);

CREATE INDEX IF NOT EXISTS idx_quizzes_public_created 
  ON quizzes(is_public, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_quizzes_questions_gin 
  ON quizzes USING GIN (questions);

-- Game sessions indexes
CREATE INDEX IF NOT EXISTS idx_game_sessions_host_id 
  ON game_sessions(host_id);

CREATE INDEX IF NOT EXISTS idx_game_sessions_quiz_id 
  ON game_sessions(quiz_id);

CREATE INDEX IF NOT EXISTS idx_game_sessions_status 
  ON game_sessions(status);

CREATE INDEX IF NOT EXISTS idx_game_sessions_participants_gin 
  ON game_sessions USING GIN (participants);

-- Learn sessions indexes
CREATE INDEX IF NOT EXISTS idx_learn_sessions_user_id 
  ON learn_sessions(user_id);

CREATE INDEX IF NOT EXISTS idx_learn_sessions_quiz_id 
  ON learn_sessions(quiz_id);

CREATE INDEX IF NOT EXISTS idx_learn_sessions_status 
  ON learn_sessions(status);

-- Groups indexes
CREATE INDEX IF NOT EXISTS idx_groups_creator_id 
  ON groups(creator_id);

CREATE INDEX IF NOT EXISTS idx_groups_members_gin 
  ON groups USING GIN (members);

CREATE INDEX IF NOT EXISTS idx_groups_activities_gin 
  ON groups USING GIN (activities);

-- Notifications index
CREATE INDEX IF NOT EXISTS idx_profiles_notifications_gin 
  ON profiles USING GIN (notifications);

-- ===================================
-- 8. ANALYZE TABLES FOR OPTIMIZATION
-- ===================================
ANALYZE profiles;
ANALYZE friendships;
ANALYZE quizzes;
ANALYZE game_sessions;
ANALYZE learn_sessions;
ANALYZE groups;

COMMIT;

-- ===================================
-- TESTING QUERIES - Run these to verify
-- ===================================

-- Test 1: Check if functions exist
-- SELECT proname FROM pg_proc WHERE proname IN ('get_mutual_friends_count', 'get_user_stats', 'get_dashboard_data_optimized');

-- Test 2: Get a sample user UUID for testing
-- SELECT auth_user_id FROM profiles LIMIT 1;

-- Test 3: Test the functions (replace with actual UUID)
-- SELECT * FROM get_mutual_friends_count('92d5de27-9696-4d43-99f3-fe2884c0fe43'::UUID);
-- SELECT * FROM get_dashboard_data_optimized('92d5de27-9696-4d43-99f3-fe2884c0fe43'::UUID);

-- Test 4: Check indexes
-- SELECT indexname FROM pg_indexes WHERE tablename IN ('friendships', 'profiles', 'quizzes', 'game_sessions', 'groups', 'learn_sessions');

-- ===================================
-- HOW TO USE IN YOUR APPLICATION
-- ===================================

/*
// 1. Friends Count (JavaScript/TypeScript)
const { data, error } = await supabase.rpc('get_mutual_friends_count', { 
  user_uuid: user.id 
});
console.log(data);
// Result: { friends_count: 10, followers_count: 25, following_count: 30, ... }

// 2. Dashboard Data
const { data, error } = await supabase.rpc('get_dashboard_data_optimized', { 
  user_uuid: user.id 
});
// Result: Complete dashboard data in JSON

// 3. User Stats
const { data, error } = await supabase.rpc('get_user_stats', { 
  user_xid: profileId 
});

// 4. Search Users
const { data, error } = await supabase.rpc('search_users', { 
  search_query: 'john',
  limit_count: 20,
  offset_count: 0
});

// 5. Quiz Leaderboard
const { data, error } = await supabase.rpc('get_quiz_leaderboard', { 
  quiz_xid: quizId,
  limit_count: 10
});
*/

-- ===================================
-- ROLLBACK IF NEEDED
-- ===================================
/*
DROP FUNCTION IF EXISTS get_mutual_friends_count(UUID);
DROP FUNCTION IF EXISTS get_user_stats(TEXT);
DROP FUNCTION IF EXISTS get_dashboard_data_optimized(UUID);
DROP FUNCTION IF EXISTS get_quiz_leaderboard(TEXT, INTEGER);
DROP FUNCTION IF EXISTS search_users(TEXT, INTEGER, INTEGER);
DROP FUNCTION IF EXISTS get_group_activity_summary(TEXT, INTEGER);
*/

-- ===================================
-- END OF FIXED OPTIMIZATION SCRIPT
-- ===================================

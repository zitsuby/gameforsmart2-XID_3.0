-- ===================================
-- Script: 131-quick-essential-fixed.sql
-- Purpose: QUICK START - Only essential optimizations (FIXED VERSION)
-- Date: 2025-01-15
-- ===================================
-- This is the CORRECTED quick start version
-- Contains only 3 most critical functions for immediate impact
-- Run time: ~15 seconds
-- ===================================

BEGIN;

-- ===================================
-- ESSENTIAL #1: FRIENDS COUNT (FIXED)
-- ===================================
DROP FUNCTION IF EXISTS get_mutual_friends_count(UUID);

CREATE OR REPLACE FUNCTION get_mutual_friends_count(user_uuid UUID)
RETURNS TABLE(
  friends_count INTEGER,
  followers_count INTEGER,
  following_count INTEGER
) AS $$
DECLARE
  user_xid TEXT;
BEGIN
  -- Get XID from UUID
  SELECT id INTO user_xid FROM profiles WHERE auth_user_id = user_uuid;
  
  IF user_xid IS NULL THEN
    RETURN QUERY SELECT 0, 0, 0;
    RETURN;
  END IF;
  
  RETURN QUERY
  SELECT 
    -- Mutual friends
    (SELECT COUNT(*)::INTEGER FROM friendships f1
     WHERE f1.requester_id = user_xid AND f1.status = 'accepted'
     AND EXISTS (SELECT 1 FROM friendships f2
                 WHERE f2.requester_id = f1.addressee_id
                 AND f2.addressee_id = user_xid AND f2.status = 'accepted')),
    -- Followers
    (SELECT COUNT(*)::INTEGER FROM friendships
     WHERE addressee_id = user_xid AND status = 'accepted'),
    -- Following
    (SELECT COUNT(*)::INTEGER FROM friendships
     WHERE requester_id = user_xid AND status = 'accepted');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ===================================
-- ESSENTIAL #2: DASHBOARD DATA (FIXED)
-- ===================================
DROP FUNCTION IF EXISTS get_dashboard_data_optimized(UUID);

CREATE OR REPLACE FUNCTION get_dashboard_data_optimized(user_uuid UUID)
RETURNS JSON AS $$
DECLARE
  user_xid TEXT;
  result JSON;
BEGIN
  SELECT id INTO user_xid FROM profiles WHERE auth_user_id = user_uuid;
  
  IF user_xid IS NULL THEN
    RETURN '{}'::JSON;
  END IF;
  
  SELECT json_build_object(
    'profile', (
      SELECT row_to_json(p.*) 
      FROM (
        SELECT id, username, fullname, email, avatar_url,
               COALESCE((SELECT COUNT(*) FILTER (WHERE NOT (n->>'read')::boolean) 
                FROM jsonb_array_elements(notifications) n), 0) as unread_count
        FROM profiles WHERE auth_user_id = user_uuid
      ) p
    ),
    'quizzes', (
      SELECT COALESCE(json_agg(q.* ORDER BY q.created_at DESC), '[]'::json)
      FROM (
        SELECT id, title, description, category,
               COALESCE(jsonb_array_length(questions), 0) as question_count,
               created_at
        FROM quizzes WHERE creator_id = user_xid LIMIT 10
      ) q
    ),
    'recentSessions', (
      SELECT COALESCE(json_agg(s.* ORDER BY s.created_at DESC), '[]'::json)
      FROM (
        SELECT id, game_pin, status,
               COALESCE(jsonb_array_length(participants), 0) as participant_count,
               created_at
        FROM game_sessions WHERE host_id = user_xid LIMIT 5
      ) s
    ),
    'groups', (
      SELECT COALESCE(json_agg(g.* ORDER BY g.created_at DESC), '[]'::json)
      FROM (
        SELECT id, name, avatar_url,
               COALESCE(jsonb_array_length(members), 0) as member_count,
               (creator_id = user_xid) as is_owner
        FROM groups 
        WHERE creator_id = user_xid 
           OR members @> jsonb_build_array(jsonb_build_object('user', user_xid))
        LIMIT 5
      ) g
    )
  ) INTO result;
  
  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- ===================================
-- ESSENTIAL #3: USER STATS (FIXED)
-- ===================================
DROP FUNCTION IF EXISTS get_user_stats_simple(TEXT);

CREATE OR REPLACE FUNCTION get_user_stats_simple(user_xid TEXT)
RETURNS TABLE(
  total_quizzes BIGINT,
  total_game_sessions BIGINT,
  total_groups BIGINT,
  unread_notifications BIGINT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    (SELECT COUNT(*) FROM quizzes WHERE creator_id = user_xid),
    (SELECT COUNT(*) FROM game_sessions WHERE host_id = user_xid),
    (SELECT COUNT(*) FROM groups 
     WHERE creator_id = user_xid 
     OR members @> jsonb_build_array(jsonb_build_object('user', user_xid))),
    COALESCE((SELECT COUNT(*) 
              FROM jsonb_array_elements((SELECT notifications FROM profiles WHERE id = user_xid)) n 
              WHERE (n->>'read')::boolean = false), 0);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- ===================================
-- CRITICAL INDEXES ONLY
-- ===================================

-- Friendships (most important)
CREATE INDEX IF NOT EXISTS idx_friendships_requester_status 
  ON friendships(requester_id, status);
CREATE INDEX IF NOT EXISTS idx_friendships_addressee_status 
  ON friendships(addressee_id, status);

-- Profiles  
CREATE INDEX IF NOT EXISTS idx_profiles_auth_user_id 
  ON profiles(auth_user_id);

-- Quizzes
CREATE INDEX IF NOT EXISTS idx_quizzes_creator_id 
  ON quizzes(creator_id);

-- Game Sessions
CREATE INDEX IF NOT EXISTS idx_game_sessions_host_id 
  ON game_sessions(host_id);

-- Groups
CREATE INDEX IF NOT EXISTS idx_groups_creator_id 
  ON groups(creator_id);
CREATE INDEX IF NOT EXISTS idx_groups_members_gin 
  ON groups USING GIN (members);

-- Learn Sessions
CREATE INDEX IF NOT EXISTS idx_learn_sessions_user_id 
  ON learn_sessions(user_id);

-- Analyze for optimization
ANALYZE profiles;
ANALYZE friendships;
ANALYZE quizzes;
ANALYZE game_sessions;
ANALYZE groups;

COMMIT;

-- ===================================
-- QUICK TEST
-- ===================================
-- Get a test user and run:
-- SELECT auth_user_id FROM profiles LIMIT 1;
-- Then test with that UUID:
-- SELECT * FROM get_mutual_friends_count('YOUR-UUID'::UUID);
-- SELECT * FROM get_dashboard_data_optimized('YOUR-UUID'::UUID);

-- ===================================
-- USAGE IN APP
-- ===================================
/*
// JavaScript/TypeScript:
const { data } = await supabase.rpc('get_mutual_friends_count', { 
  user_uuid: user.id 
});

const { data } = await supabase.rpc('get_dashboard_data_optimized', { 
  user_uuid: user.id 
});

const { data } = await supabase.rpc('get_user_stats_simple', { 
  user_xid: profileId 
});
*/

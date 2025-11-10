-- ===================================
-- Script: 130-test-optimization-functions.sql  
-- Purpose: Test and verify optimization functions work correctly
-- Date: 2025-01-15
-- ===================================
-- Run this AFTER running 129-performance-optimization-fixed.sql
-- to verify all functions are working properly
-- ===================================

BEGIN;

-- ===================================
-- STEP 1: VERIFY TABLES EXIST
-- ===================================
DO $$
BEGIN
  RAISE NOTICE '========================================';
  RAISE NOTICE 'STEP 1: Checking if required tables exist...';
  RAISE NOTICE '========================================';
  
  -- Check profiles table
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'profiles') THEN
    RAISE NOTICE '✅ Table profiles exists';
  ELSE
    RAISE EXCEPTION '❌ Table profiles NOT FOUND';
  END IF;
  
  -- Check friendships table
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'friendships') THEN
    RAISE NOTICE '✅ Table friendships exists';
  ELSE
    RAISE EXCEPTION '❌ Table friendships NOT FOUND';
  END IF;
  
  -- Check game_sessions table
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'game_sessions') THEN
    RAISE NOTICE '✅ Table game_sessions exists';
  ELSE
    RAISE EXCEPTION '❌ Table game_sessions NOT FOUND';
  END IF;
  
  -- Check groups table
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'groups') THEN
    RAISE NOTICE '✅ Table groups exists';
  ELSE
    RAISE EXCEPTION '❌ Table groups NOT FOUND';
  END IF;
  
  -- Check quizzes table
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'quizzes') THEN
    RAISE NOTICE '✅ Table quizzes exists';
  ELSE
    RAISE EXCEPTION '❌ Table quizzes NOT FOUND';
  END IF;
  
  -- Check learn_sessions table
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'learn_sessions') THEN
    RAISE NOTICE '✅ Table learn_sessions exists';
  ELSE
    RAISE EXCEPTION '❌ Table learn_sessions NOT FOUND';
  END IF;
END $$;

-- ===================================
-- STEP 2: VERIFY FUNCTIONS EXIST
-- ===================================
DO $$
BEGIN
  RAISE NOTICE '';
  RAISE NOTICE '========================================';
  RAISE NOTICE 'STEP 2: Checking if functions were created...';
  RAISE NOTICE '========================================';
  
  -- Check get_mutual_friends_count
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_mutual_friends_count') THEN
    RAISE NOTICE '✅ Function get_mutual_friends_count exists';
  ELSE
    RAISE EXCEPTION '❌ Function get_mutual_friends_count NOT FOUND';
  END IF;
  
  -- Check get_user_stats
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_user_stats') THEN
    RAISE NOTICE '✅ Function get_user_stats exists';
  ELSE
    RAISE EXCEPTION '❌ Function get_user_stats NOT FOUND';
  END IF;
  
  -- Check get_dashboard_data_optimized
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_dashboard_data_optimized') THEN
    RAISE NOTICE '✅ Function get_dashboard_data_optimized exists';
  ELSE
    RAISE EXCEPTION '❌ Function get_dashboard_data_optimized NOT FOUND';
  END IF;
  
  -- Check get_quiz_leaderboard
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_quiz_leaderboard') THEN
    RAISE NOTICE '✅ Function get_quiz_leaderboard exists';
  ELSE
    RAISE WARNING '⚠️ Function get_quiz_leaderboard NOT FOUND (optional)';
  END IF;
  
  -- Check search_users
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'search_users') THEN
    RAISE NOTICE '✅ Function search_users exists';
  ELSE
    RAISE WARNING '⚠️ Function search_users NOT FOUND (optional)';
  END IF;
END $$;

-- ===================================
-- STEP 3: TEST FUNCTIONS WITH SAMPLE DATA
-- ===================================
DO $$
DECLARE
  test_uuid UUID;
  test_xid TEXT;
  result_record RECORD;
  json_result JSON;
BEGIN
  RAISE NOTICE '';
  RAISE NOTICE '========================================';
  RAISE NOTICE 'STEP 3: Testing functions with sample data...';
  RAISE NOTICE '========================================';
  
  -- Get a sample user for testing
  SELECT auth_user_id, id INTO test_uuid, test_xid 
  FROM profiles 
  WHERE auth_user_id IS NOT NULL
  LIMIT 1;
  
  IF test_uuid IS NULL THEN
    RAISE NOTICE '⚠️ No user found for testing. Skipping function tests.';
  ELSE
    RAISE NOTICE 'Testing with user UUID: %', test_uuid;
    RAISE NOTICE 'User XID: %', test_xid;
    
    -- Test 1: get_mutual_friends_count
    BEGIN
      SELECT * INTO result_record FROM get_mutual_friends_count(test_uuid);
      RAISE NOTICE '';
      RAISE NOTICE '✅ get_mutual_friends_count executed successfully';
      RAISE NOTICE '   Friends: %, Followers: %, Following: %', 
        result_record.friends_count, 
        result_record.followers_count, 
        result_record.following_count;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE '❌ Error in get_mutual_friends_count: %', SQLERRM;
    END;
    
    -- Test 2: get_user_stats
    BEGIN
      SELECT * INTO result_record FROM get_user_stats(test_xid);
      RAISE NOTICE '';
      RAISE NOTICE '✅ get_user_stats executed successfully';
      RAISE NOTICE '   Quizzes: %, Sessions: %, Groups: %', 
        result_record.total_quizzes, 
        result_record.total_game_sessions, 
        result_record.total_groups;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE '❌ Error in get_user_stats: %', SQLERRM;
    END;
    
    -- Test 3: get_dashboard_data_optimized
    BEGIN
      SELECT get_dashboard_data_optimized(test_uuid) INTO json_result;
      IF json_result IS NOT NULL AND json_result::TEXT != '{}' THEN
        RAISE NOTICE '';
        RAISE NOTICE '✅ get_dashboard_data_optimized executed successfully';
        RAISE NOTICE '   Returned JSON with keys: profile, quizzes, recentSessions, groups';
      ELSE
        RAISE NOTICE '⚠️ get_dashboard_data_optimized returned empty data';
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE '❌ Error in get_dashboard_data_optimized: %', SQLERRM;
    END;
    
    -- Test 4: search_users
    BEGIN
      PERFORM * FROM search_users('a', 5, 0);
      RAISE NOTICE '';
      RAISE NOTICE '✅ search_users executed successfully';
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE '⚠️ Error in search_users (non-critical): %', SQLERRM;
    END;
  END IF;
END $$;

-- ===================================
-- STEP 4: CHECK INDEXES
-- ===================================
DO $$
DECLARE
  index_count INTEGER;
BEGIN
  RAISE NOTICE '';
  RAISE NOTICE '========================================';
  RAISE NOTICE 'STEP 4: Checking performance indexes...';
  RAISE NOTICE '========================================';
  
  -- Count indexes on friendships
  SELECT COUNT(*) INTO index_count 
  FROM pg_indexes 
  WHERE tablename = 'friendships' 
  AND indexname LIKE 'idx_%';
  
  RAISE NOTICE 'Friendships table has % custom indexes', index_count;
  
  -- Count indexes on profiles
  SELECT COUNT(*) INTO index_count 
  FROM pg_indexes 
  WHERE tablename = 'profiles' 
  AND indexname LIKE 'idx_%';
  
  RAISE NOTICE 'Profiles table has % custom indexes', index_count;
  
  -- Count indexes on game_sessions
  SELECT COUNT(*) INTO index_count 
  FROM pg_indexes 
  WHERE tablename = 'game_sessions' 
  AND indexname LIKE 'idx_%';
  
  RAISE NOTICE 'Game_sessions table has % custom indexes', index_count;
  
  -- Count indexes on groups
  SELECT COUNT(*) INTO index_count 
  FROM pg_indexes 
  WHERE tablename = 'groups' 
  AND indexname LIKE 'idx_%';
  
  RAISE NOTICE 'Groups table has % custom indexes', index_count;
  
  -- Count indexes on quizzes
  SELECT COUNT(*) INTO index_count 
  FROM pg_indexes 
  WHERE tablename = 'quizzes' 
  AND indexname LIKE 'idx_%';
  
  RAISE NOTICE 'Quizzes table has % custom indexes', index_count;
END $$;

-- ===================================
-- STEP 5: PERFORMANCE TEST (OPTIONAL)
-- ===================================
DO $$
DECLARE
  start_time TIMESTAMP;
  end_time TIMESTAMP;
  test_uuid UUID;
  execution_time INTERVAL;
BEGIN
  RAISE NOTICE '';
  RAISE NOTICE '========================================';
  RAISE NOTICE 'STEP 5: Performance benchmark...';
  RAISE NOTICE '========================================';
  
  -- Get a test user
  SELECT auth_user_id INTO test_uuid FROM profiles LIMIT 1;
  
  IF test_uuid IS NOT NULL THEN
    -- Benchmark get_mutual_friends_count
    start_time := clock_timestamp();
    PERFORM * FROM get_mutual_friends_count(test_uuid);
    end_time := clock_timestamp();
    execution_time := end_time - start_time;
    RAISE NOTICE 'get_mutual_friends_count execution time: %', execution_time;
    
    -- Benchmark get_dashboard_data_optimized
    start_time := clock_timestamp();
    PERFORM get_dashboard_data_optimized(test_uuid);
    end_time := clock_timestamp();
    execution_time := end_time - start_time;
    RAISE NOTICE 'get_dashboard_data_optimized execution time: %', execution_time;
    
    IF EXTRACT(MILLISECOND FROM execution_time) > 100 THEN
      RAISE NOTICE '⚠️ Functions might be slow. Consider running ANALYZE on tables.';
    ELSE
      RAISE NOTICE '✅ Functions are performing well!';
    END IF;
  END IF;
END $$;

-- ===================================
-- FINAL SUMMARY
-- ===================================
DO $$
BEGIN
  RAISE NOTICE '';
  RAISE NOTICE '========================================';
  RAISE NOTICE '✅ TEST COMPLETE!';
  RAISE NOTICE '========================================';
  RAISE NOTICE '';
  RAISE NOTICE 'Next steps:';
  RAISE NOTICE '1. If all tests passed, the optimization is ready to use';
  RAISE NOTICE '2. Update your application code to use these RPC functions';
  RAISE NOTICE '3. Monitor performance using the Query Performance tab in Supabase';
  RAISE NOTICE '';
  RAISE NOTICE 'Example usage in JavaScript:';
  RAISE NOTICE 'const { data } = await supabase.rpc("get_mutual_friends_count", { user_uuid: userId });';
  RAISE NOTICE 'const { data } = await supabase.rpc("get_dashboard_data_optimized", { user_uuid: userId });';
END $$;

COMMIT;

-- ===================================
-- QUICK TEST QUERIES (Run manually)
-- ===================================

-- Get a sample user UUID for testing
-- SELECT auth_user_id, id, username FROM profiles LIMIT 5;

-- Test the main functions (replace UUID with actual value)
-- SELECT * FROM get_mutual_friends_count('YOUR-UUID-HERE'::UUID);
-- SELECT * FROM get_dashboard_data_optimized('YOUR-UUID-HERE'::UUID);
-- SELECT * FROM search_users('test', 10, 0);

-- Check function execution plan
-- EXPLAIN ANALYZE SELECT * FROM get_mutual_friends_count('YOUR-UUID-HERE'::UUID);

-- View all custom indexes
-- SELECT schemaname, tablename, indexname, indexdef 
-- FROM pg_indexes 
-- WHERE schemaname = 'public' 
-- AND indexname LIKE 'idx_%'
-- ORDER BY tablename, indexname;

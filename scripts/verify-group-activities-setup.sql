-- ===================================================
-- SCRIPT VERIFIKASI GROUP ACTIVITIES SETUP
-- ===================================================
-- Script ini memverifikasi apakah semua komponen
-- sistem group activities sudah disetup dengan benar
-- ===================================================

-- 1. Check if table exists
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_name = 'group_activities'
    ) THEN
        RAISE NOTICE '✅ Table group_activities EXISTS';
    ELSE
        RAISE NOTICE '❌ Table group_activities NOT FOUND - Run migration script first!';
    END IF;
END $$;

-- 2. Check table structure
SELECT 
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name = 'group_activities'
ORDER BY ordinal_position;

-- 3. Check if function exists
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_proc 
        WHERE proname = 'log_group_activity'
    ) THEN
        RAISE NOTICE '✅ Function log_group_activity EXISTS';
    ELSE
        RAISE NOTICE '❌ Function log_group_activity NOT FOUND';
    END IF;
END $$;

-- 4. Check indexes
SELECT 
    indexname,
    indexdef
FROM pg_indexes
WHERE tablename = 'group_activities'
ORDER BY indexname;

-- 5. Check RLS policies
SELECT 
    policyname,
    permissive,
    roles,
    cmd,
    qual,
    with_check
FROM pg_policies
WHERE tablename = 'group_activities'
ORDER BY policyname;

-- 6. Check if RLS is enabled
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_tables 
        WHERE tablename = 'group_activities' 
        AND rowsecurity = true
    ) THEN
        RAISE NOTICE '✅ RLS is ENABLED on group_activities';
    ELSE
        RAISE NOTICE '⚠️ RLS is DISABLED on group_activities';
    END IF;
END $$;

-- 7. Count existing activities
SELECT 
    COUNT(*) as total_activities,
    COUNT(DISTINCT group_id) as groups_with_activities,
    MIN(created_at) as oldest_activity,
    MAX(created_at) as newest_activity
FROM group_activities;

-- 8. Count activities by type
SELECT 
    activity_type,
    COUNT(*) as count,
    MAX(created_at) as last_occurrence
FROM group_activities
GROUP BY activity_type
ORDER BY count DESC;

-- 9. Sample activities (last 5)
SELECT 
    id,
    activity_type,
    description,
    created_at,
    group_id,
    user_id,
    action_by_id
FROM group_activities
ORDER BY created_at DESC
LIMIT 5;

-- ===================================================
-- EXPECTED RESULTS:
-- ===================================================
-- ✅ Table exists with 8 columns
-- ✅ Function log_group_activity exists
-- ✅ 5 indexes created
-- ✅ 2 RLS policies created
-- ✅ RLS is enabled
-- ===================================================

-- ===================================================
-- IF ANY CHECK FAILS:
-- ===================================================
-- Run the migration script: 
--   scripts/47-create_group_activities_table.sql
-- ===================================================


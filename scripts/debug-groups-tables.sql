-- Debug script to check groups tables structure and data
-- Run this to diagnose issues with groups system

-- 1. Check if tables exist
SELECT 
    schemaname,
    tablename,
    tableowner
FROM pg_tables 
WHERE tablename IN ('groups', 'group_members', 'group_invitations', 'profiles')
ORDER BY tablename;

-- 2. Check table structures
SELECT 
    table_name,
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name IN ('groups', 'group_members', 'group_invitations')
ORDER BY table_name, ordinal_position;

-- 3. Check foreign key constraints
SELECT 
    tc.table_name, 
    kcu.column_name, 
    ccu.table_name AS foreign_table_name,
    ccu.column_name AS foreign_column_name,
    tc.constraint_name
FROM information_schema.table_constraints AS tc 
JOIN information_schema.key_column_usage AS kcu
    ON tc.constraint_name = kcu.constraint_name
    AND tc.table_schema = kcu.table_schema
JOIN information_schema.constraint_column_usage AS ccu
    ON ccu.constraint_name = tc.constraint_name
    AND ccu.table_schema = tc.table_schema
WHERE tc.constraint_type = 'FOREIGN KEY' 
    AND tc.table_name IN ('groups', 'group_members', 'group_invitations');

-- 4. Check RLS status
SELECT 
    schemaname,
    tablename,
    rowsecurity
FROM pg_tables 
WHERE tablename IN ('groups', 'group_members', 'group_invitations')
ORDER BY tablename;

-- 5. Check RLS policies
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual,
    with_check
FROM pg_policies 
WHERE tablename IN ('groups', 'group_members', 'group_invitations')
ORDER BY tablename, policyname;

-- 6. Check current data counts
SELECT 
    'profiles' as table_name,
    COUNT(*) as row_count
FROM public.profiles
UNION ALL
SELECT 
    'groups' as table_name,
    COUNT(*) as row_count
FROM public.groups
UNION ALL
SELECT 
    'group_members' as table_name,
    COUNT(*) as row_count
FROM public.group_members
UNION ALL
SELECT 
    'group_invitations' as table_name,
    COUNT(*) as row_count
FROM public.group_invitations
ORDER BY table_name;

-- 7. Check sample data from each table
SELECT 'GROUPS TABLE:' as info;
SELECT 
    id,
    name,
    is_public,
    is_active,
    creator_id,
    created_at
FROM public.groups 
LIMIT 5;

SELECT 'GROUP_MEMBERS TABLE:' as info;
SELECT 
    id,
    group_id,
    user_id,
    role,
    joined_at
FROM public.group_members 
LIMIT 5;

SELECT 'PROFILES TABLE:' as info;
SELECT 
    id,
    username,
    email,
    created_at
FROM public.profiles 
LIMIT 5;

-- 8. Check for any groups without proper member records
SELECT 
    g.id as group_id,
    g.name as group_name,
    g.creator_id,
    COUNT(gm.id) as member_count
FROM public.groups g
LEFT JOIN public.group_members gm ON g.id = gm.group_id
WHERE g.is_active = true
GROUP BY g.id, g.name, g.creator_id
HAVING COUNT(gm.id) = 0;

-- 9. Test current user session (if any)
SELECT 
    'Current auth.uid():' as info,
    auth.uid() as current_user_id;

-- 10. Check if current user has any group memberships
SELECT 
    gm.group_id,
    gm.role,
    g.name as group_name
FROM public.group_members gm
JOIN public.groups g ON gm.group_id = g.id
WHERE gm.user_id = auth.uid()
LIMIT 5;

-- Insert sample groups data for testing
-- Run this script to create test data after migration

-- Check if we have any users first
DO $$
DECLARE
    user_count INTEGER;
    sample_user_id UUID;
BEGIN
    -- Check if there are any users in profiles
    SELECT COUNT(*) INTO user_count FROM public.profiles;
    
    IF user_count = 0 THEN
        RAISE NOTICE 'No users found in profiles table. Please create a user account first.';
        RETURN;
    END IF;
    
    -- Get a sample user ID (first user)
    SELECT id INTO sample_user_id FROM public.profiles LIMIT 1;
    
    RAISE NOTICE 'Found % users in profiles table. Using user ID: %', user_count, sample_user_id;
    
    -- Insert sample public groups if they don't exist
    INSERT INTO public.groups (
        name, 
        description, 
        is_public, 
        is_active,
        invite_code,
        creator_id,
        max_members
    )
    SELECT 
        'Test Public Group 1',
        'This is a test public group for development',
        true,
        true,
        'TESTPUB1',
        sample_user_id,
        50
    WHERE NOT EXISTS (
        SELECT 1 FROM public.groups WHERE name = 'Test Public Group 1'
    );
    
    INSERT INTO public.groups (
        name, 
        description, 
        is_public, 
        is_active,
        invite_code,
        creator_id,
        max_members
    )
    SELECT 
        'Gaming Community',
        'A community for game enthusiasts',
        true,
        true,
        'GAMING01',
        sample_user_id,
        100
    WHERE NOT EXISTS (
        SELECT 1 FROM public.groups WHERE name = 'Gaming Community'
    );
    
    INSERT INTO public.groups (
        name, 
        description, 
        is_public, 
        is_active,
        invite_code,
        creator_id,
        max_members
    )
    SELECT 
        'Study Group',
        'Academic discussion and collaboration',
        true,
        true,
        'STUDY123',
        sample_user_id,
        30
    WHERE NOT EXISTS (
        SELECT 1 FROM public.groups WHERE name = 'Study Group'
    );
    
    -- Add the creator as a member of these groups
    INSERT INTO public.group_members (group_id, user_id, role)
    SELECT g.id, sample_user_id, 'admin'
    FROM public.groups g
    WHERE g.name IN ('Test Public Group 1', 'Gaming Community', 'Study Group')
    AND NOT EXISTS (
        SELECT 1 FROM public.group_members gm 
        WHERE gm.group_id = g.id AND gm.user_id = sample_user_id
    );
    
    RAISE NOTICE 'Sample groups data inserted successfully!';
    
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Error inserting sample data: %', SQLERRM;
        RAISE NOTICE 'This is usually okay if groups already exist or if there are permission issues.';
END $$;

-- Show current groups
SELECT 
    g.id,
    g.name,
    g.description,
    g.is_public,
    g.is_active,
    g.invite_code,
    g.creator_id,
    g.created_at,
    COUNT(gm.id) as member_count
FROM public.groups g
LEFT JOIN public.group_members gm ON g.id = gm.group_id
WHERE g.is_active = true
GROUP BY g.id, g.name, g.description, g.is_public, g.is_active, g.invite_code, g.creator_id, g.created_at
ORDER BY g.created_at DESC;

-- ===================================================
-- SCRIPT: ADD SAMPLE GROUP ACTIVITIES
-- ===================================================
-- Script ini menambahkan sample data aktivitas grup
-- untuk keperluan testing dan development
-- ===================================================

-- IMPORTANT: Replace these UUIDs with actual values from your database
-- Get actual IDs by running:
-- SELECT id, name FROM groups LIMIT 1;
-- SELECT id, username FROM profiles LIMIT 3;

-- ===================================================
-- STEP 1: Get actual IDs from your database
-- ===================================================

-- Get a sample group ID
DO $$
DECLARE
    sample_group_id UUID;
    sample_user1_id UUID;
    sample_user2_id UUID;
    sample_admin_id UUID;
BEGIN
    -- Get first group
    SELECT id INTO sample_group_id 
    FROM groups 
    LIMIT 1;
    
    IF sample_group_id IS NULL THEN
        RAISE NOTICE '❌ No groups found. Create a group first.';
        RETURN;
    END IF;
    
    RAISE NOTICE 'Found group ID: %', sample_group_id;
    
    -- Get sample users
    SELECT id INTO sample_user1_id 
    FROM profiles 
    ORDER BY created_at DESC 
    LIMIT 1 OFFSET 0;
    
    SELECT id INTO sample_user2_id 
    FROM profiles 
    ORDER BY created_at DESC 
    LIMIT 1 OFFSET 1;
    
    SELECT id INTO sample_admin_id 
    FROM profiles 
    ORDER BY created_at DESC 
    LIMIT 1 OFFSET 2;
    
    IF sample_user1_id IS NULL OR sample_user2_id IS NULL THEN
        RAISE NOTICE '❌ Not enough users found. Need at least 3 users.';
        RETURN;
    END IF;
    
    RAISE NOTICE 'Found user IDs: %, %, %', sample_user1_id, sample_user2_id, sample_admin_id;
    
    -- Insert sample activities
    RAISE NOTICE 'Inserting sample activities...';
    
    -- Activity 1: Member Joined
    INSERT INTO group_activities (
        group_id, 
        user_id, 
        action_by_id, 
        activity_type, 
        description, 
        metadata,
        created_at
    ) VALUES (
        sample_group_id,
        sample_user1_id,
        sample_admin_id,
        'member_joined',
        'john_doe bergabung ke grup',
        '{"method": "approval"}'::jsonb,
        NOW() - INTERVAL '2 hours'
    );
    
    -- Activity 2: Member Promoted
    INSERT INTO group_activities (
        group_id, 
        user_id, 
        action_by_id, 
        activity_type, 
        description, 
        metadata,
        created_at
    ) VALUES (
        sample_group_id,
        sample_user1_id,
        sample_admin_id,
        'member_promoted',
        'john_doe dipromosikan menjadi admin',
        '{"old_role": "member", "new_role": "admin"}'::jsonb,
        NOW() - INTERVAL '1 hour'
    );
    
    -- Activity 3: Another Member Joined
    INSERT INTO group_activities (
        group_id, 
        user_id, 
        action_by_id, 
        activity_type, 
        description, 
        metadata,
        created_at
    ) VALUES (
        sample_group_id,
        sample_user2_id,
        sample_admin_id,
        'member_joined',
        'jane_smith diundang ke grup',
        '{"method": "invitation"}'::jsonb,
        NOW() - INTERVAL '30 minutes'
    );
    
    -- Activity 4: Member Demoted
    INSERT INTO group_activities (
        group_id, 
        user_id, 
        action_by_id, 
        activity_type, 
        description, 
        metadata,
        created_at
    ) VALUES (
        sample_group_id,
        sample_user1_id,
        sample_admin_id,
        'member_demoted',
        'john_doe diturunkan menjadi member',
        '{"old_role": "admin", "new_role": "member"}'::jsonb,
        NOW() - INTERVAL '15 minutes'
    );
    
    -- Activity 5: Member Kicked
    INSERT INTO group_activities (
        group_id, 
        user_id, 
        action_by_id, 
        activity_type, 
        description, 
        metadata,
        created_at
    ) VALUES (
        sample_group_id,
        sample_user2_id,
        sample_admin_id,
        'member_kicked',
        'jane_smith dikeluarkan dari grup',
        '{"reason": "violation"}'::jsonb,
        NOW() - INTERVAL '5 minutes'
    );
    
    RAISE NOTICE '✅ Successfully inserted 5 sample activities!';
    
END $$;

-- ===================================================
-- STEP 2: Verify inserted data
-- ===================================================

SELECT 
    activity_type,
    description,
    created_at,
    metadata
FROM group_activities
ORDER BY created_at DESC
LIMIT 10;

-- ===================================================
-- CLEANUP (if you want to remove sample data later)
-- ===================================================

-- Uncomment to delete all sample activities:
-- DELETE FROM group_activities 
-- WHERE metadata->>'method' IN ('approval', 'invitation')
-- OR metadata->>'reason' = 'violation';


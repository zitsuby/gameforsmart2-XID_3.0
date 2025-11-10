-- Fix group creator roles from 'admin' to 'owner'
-- This script updates existing group creators to have 'owner' role instead of 'admin'

-- First, let's see the current state
SELECT 
    g.id as group_id,
    g.name as group_name,
    g.creator_id,
    gm.user_id,
    gm.role,
    p.username
FROM groups g
LEFT JOIN group_members gm ON g.id = gm.group_id AND g.creator_id = gm.user_id
LEFT JOIN profiles p ON g.creator_id = p.id
WHERE g.is_active = true
ORDER BY g.created_at DESC;

-- Update creators to have 'owner' role
UPDATE group_members 
SET role = 'owner', updated_at = NOW()
WHERE user_id IN (
    SELECT g.creator_id
    FROM groups g
    WHERE g.creator_id = group_members.user_id 
    AND g.id = group_members.group_id
    AND g.is_active = true
)
AND role = 'admin';

-- Verify the changes
SELECT 
    g.id as group_id,
    g.name as group_name,
    g.creator_id,
    gm.user_id,
    gm.role,
    p.username
FROM groups g
LEFT JOIN group_members gm ON g.id = gm.group_id AND g.creator_id = gm.user_id
LEFT JOIN profiles p ON g.creator_id = p.id
WHERE g.is_active = true
ORDER BY g.created_at DESC;

-- Show summary of changes
SELECT 
    'Groups with owner role' as description,
    COUNT(*) as count
FROM groups g
JOIN group_members gm ON g.id = gm.group_id AND g.creator_id = gm.user_id
WHERE g.is_active = true AND gm.role = 'owner'

UNION ALL

SELECT 
    'Groups with admin role (should be 0)' as description,
    COUNT(*) as count
FROM groups g
JOIN group_members gm ON g.id = gm.group_id AND g.creator_id = gm.user_id
WHERE g.is_active = true AND gm.role = 'admin';

-- ============================================================================
-- FIX GROUP MEMBERS STRUCTURE - SIMPLE VERSION
-- ============================================================================
-- This script:
-- 1. Converts auth UUIDs to profile XIDs in members.user_id
-- 2. Normalizes members structure to only store user_id and role
-- ============================================================================

-- Fix group "Game For Smart" (01mdsvvq001000000a8e)
UPDATE groups
SET members = (
  SELECT jsonb_agg(
    CASE 
      WHEN member->>'user_id' = 'f54dedfc-4a33-4fd7-835c-663062e2a75a' 
      THEN jsonb_build_object('user_id', '01mdsvf3001000000axm', 'role', member->>'role')
      ELSE jsonb_build_object('user_id', member->>'user_id', 'role', member->>'role')
    END
  )
  FROM jsonb_array_elements(members) as member
)
WHERE id = '01mdsvvq001000000a8e';

-- Fix group "Belajar bersama" (01me8vd7001000000v5n)
UPDATE groups
SET members = (
  SELECT jsonb_agg(
    CASE 
      WHEN member->>'user_id' = '5c874efe-b0fe-4553-911a-264095ce94b7' 
      THEN jsonb_build_object('user_id', '01mdpvgg001000000gnn', 'role', member->>'role')
      ELSE jsonb_build_object('user_id', member->>'user_id', 'role', member->>'role')
    END
  )
  FROM jsonb_array_elements(members) as member
)
WHERE id = '01me8vd7001000000v5n';

-- Normalize ALL groups to only have user_id and role
UPDATE groups
SET members = (
  SELECT jsonb_agg(
    jsonb_build_object(
      'user_id', member->>'user_id',
      'role', COALESCE(member->>'role', 'member')
    )
  )
  FROM jsonb_array_elements(members) as member
)
WHERE members IS NOT NULL AND jsonb_array_length(members) > 0;

-- Verify results
SELECT 
  id,
  name,
  jsonb_array_length(members) as member_count,
  members
FROM groups
WHERE members IS NOT NULL AND jsonb_array_length(members) > 0
ORDER BY created_at DESC;


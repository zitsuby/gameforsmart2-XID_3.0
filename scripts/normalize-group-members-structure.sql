-- Migration: Normalize group members JSONB structure
-- Remove username, fullname, avatar_url, joined_at from members array
-- Keep ONLY user_id and role
-- 
-- Usage: Run this SQL in your Supabase SQL Editor

-- Update existing groups to normalize members structure
UPDATE groups
SET members = (
  SELECT jsonb_agg(
    jsonb_build_object(
      'user_id', (member->>'user_id'),
      'role', (member->>'role')
    )
  )
  FROM jsonb_array_elements(COALESCE(members, '[]'::jsonb)) AS member
)
WHERE members IS NOT NULL AND members != '[]'::jsonb;

-- Add comment to document the new structure
COMMENT ON COLUMN groups.members IS 'JSONB array of group members with ONLY user_id and role. Username, fullname, and avatar_url should be fetched from profiles table via JOIN.';

-- Verify the changes
SELECT 
  id,
  name,
  members
FROM groups
LIMIT 5;


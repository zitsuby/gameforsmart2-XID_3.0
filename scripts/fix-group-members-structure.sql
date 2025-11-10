-- ============================================================================
-- FIX GROUP MEMBERS STRUCTURE
-- ============================================================================
-- This script does 2 things:
-- 1. Convert auth UUIDs to profile XIDs in members.user_id
-- 2. Normalize members structure to only store user_id and role
--    (removing username, fullname, avatar_url, joined_at)
-- ============================================================================

DO $$ 
DECLARE
  group_record RECORD;
  member_record RECORD;
  updated_members JSONB;
  profile_xid TEXT;
  member_user_id TEXT;
BEGIN
  RAISE NOTICE '========================================';
  RAISE NOTICE 'Starting Group Members Structure Fix';
  RAISE NOTICE '========================================';
  RAISE NOTICE '';

  -- Loop through all groups
  FOR group_record IN 
    SELECT id, name, members 
    FROM groups 
    WHERE members IS NOT NULL 
    AND jsonb_array_length(members) > 0
  LOOP
    RAISE NOTICE 'Processing group: % (ID: %)', group_record.name, group_record.id;
    
    updated_members := '[]'::jsonb;
    
    -- Loop through each member in the group
    FOR member_record IN 
      SELECT * FROM jsonb_array_elements(group_record.members)
    LOOP
      member_user_id := member_record.value->>'user_id';
      
      -- Check if user_id is a UUID (contains dashes) or XID (no dashes)
      IF member_user_id LIKE '%-%' THEN
        -- It's a UUID, need to convert to XID
        RAISE NOTICE '  - Converting UUID to XID: %', member_user_id;
        
        SELECT p.id INTO profile_xid
        FROM profiles p
        WHERE p.auth_user_id = member_user_id::uuid;
        
        IF profile_xid IS NOT NULL THEN
          RAISE NOTICE '    ✓ Found profile XID: %', profile_xid;
          
          -- Add normalized member with XID
          updated_members := updated_members || jsonb_build_object(
            'user_id', profile_xid,
            'role', COALESCE(member_record.value->>'role', 'member')
          );
        ELSE
          RAISE WARNING '    ✗ Profile not found for UUID: %', member_user_id;
          -- Keep the original if profile not found (shouldn't happen)
          updated_members := updated_members || jsonb_build_object(
            'user_id', member_user_id,
            'role', COALESCE(member_record.value->>'role', 'member')
          );
        END IF;
      ELSE
        -- It's already an XID, just normalize the structure
        RAISE NOTICE '  - Normalizing XID: %', member_user_id;
        
        updated_members := updated_members || jsonb_build_object(
          'user_id', member_user_id,
          'role', COALESCE(member_record.value->>'role', 'member')
        );
      END IF;
    END LOOP;
    
    -- Update the group with normalized members
    UPDATE groups
    SET members = updated_members
    WHERE id = group_record.id;
    
    RAISE NOTICE '  ✓ Updated group with % members', jsonb_array_length(updated_members);
    RAISE NOTICE '';
  END LOOP;

  RAISE NOTICE '========================================';
  RAISE NOTICE 'Group Members Structure Fix Complete!';
  RAISE NOTICE '========================================';
END $$;

-- Verify the results
SELECT 
  g.id,
  g.name,
  jsonb_array_length(g.members) as member_count,
  g.members
FROM groups g
WHERE members IS NOT NULL 
AND jsonb_array_length(members) > 0
ORDER BY g.created_at DESC;


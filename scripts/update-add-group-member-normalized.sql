-- ============================================================================
-- UPDATE add_group_member FUNCTION - NORMALIZED VERSION
-- ============================================================================
-- This script updates the add_group_member RPC function to only store
-- user_id (profile XID) and role in the members JSONB array.
-- Username, fullname, and avatar_url will be fetched from profiles table.
-- ============================================================================

-- Drop old function if exists
DROP FUNCTION IF EXISTS add_group_member(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS add_group_member(TEXT, UUID, TEXT, TEXT, TEXT, TEXT);

-- Create new normalized version
CREATE OR REPLACE FUNCTION add_group_member(
    p_group_id TEXT,     -- Group XID
    p_user_id TEXT,      -- Profile XID (not auth UUID!)
    p_role TEXT DEFAULT 'member'
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    current_members JSONB;
    member_exists BOOLEAN;
BEGIN
    -- Validate inputs
    IF p_group_id IS NULL OR p_user_id IS NULL THEN
        RAISE EXCEPTION 'group_id and user_id cannot be null';
    END IF;

    -- Get current members
    SELECT members INTO current_members
    FROM groups
    WHERE id = p_group_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Group not found: %', p_group_id;
    END IF;

    -- Check if user already exists in members
    SELECT EXISTS (
        SELECT 1
        FROM jsonb_array_elements(current_members) AS member
        WHERE member->>'user_id' = p_user_id
    ) INTO member_exists;

    IF member_exists THEN
        RAISE NOTICE 'User % is already a member of group %', p_user_id, p_group_id;
        RETURN FALSE;
    END IF;

    -- Add new member with normalized structure (only user_id and role)
    UPDATE groups
    SET 
        members = COALESCE(members, '[]'::jsonb) || 
                  jsonb_build_object(
                      'user_id', p_user_id,
                      'role', p_role
                  ),
        updated_at = NOW()
    WHERE id = p_group_id;

    RETURN TRUE;
END;
$$;

-- Add comment
COMMENT ON FUNCTION add_group_member(TEXT, TEXT, TEXT) IS 
'Add a member to a group with normalized structure. Only stores user_id (profile XID) and role. Profile data (username, fullname, avatar_url) should be fetched from profiles table via JOIN.';

-- Grant execute permission
GRANT EXECUTE ON FUNCTION add_group_member(TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION add_group_member(TEXT, TEXT, TEXT) TO anon;

-- Test the function
SELECT add_group_member(
    '01mdsvvq001000000a8e',  -- Sample group XID
    '01mdsvf3001000000axm',  -- Sample profile XID
    'member'
);

-- Verify the result
SELECT 
    id,
    name,
    members
FROM groups
WHERE id = '01mdsvvq001000000a8e';


-- Update add_group_activity function to include avatar_url
CREATE OR REPLACE FUNCTION add_group_activity(
    p_group_id TEXT,
    p_user_id TEXT,
    p_username TEXT,
    p_activity_type TEXT,
    p_description TEXT,
    p_avatar_url TEXT DEFAULT NULL,  -- NEW: Add avatar_url parameter
    p_metadata JSONB DEFAULT '{}'::jsonb
) RETURNS TEXT AS $$
DECLARE
    activity_id TEXT;
    activity_obj JSONB;
BEGIN
    -- Generate XID
    activity_id := generate_xid();
    
    -- Build activity object with avatar_url included
    activity_obj := jsonb_build_object(
        'id', activity_id,
        'user', p_user_id,
        'username', p_username,         -- Keep both for compatibility
        'nama', p_username,
        'type', p_activity_type,
        'desc', p_description,
        'avatar_url', p_avatar_url,     -- NEW: Store avatar_url
        'meta', p_metadata,
        'created', NOW()
    );
    
    UPDATE groups 
    SET activities = activities || activity_obj,
        updated_at = NOW()
    WHERE id = p_group_id;
    
    RETURN activity_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION add_group_activity IS 'Add group activity with fields: user, nama, type, desc, avatar_url, meta, created';


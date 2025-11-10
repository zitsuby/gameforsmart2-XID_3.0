-- ===================================================
-- SCRIPT: Add Support for "Member Left" Activity
-- ===================================================
-- Script ini menambahkan dukungan untuk aktivitas
-- "member keluar sendiri dari grup"
-- ===================================================

-- IMPORTANT: This script is OPTIONAL
-- The activity type 'member_left' is already supported
-- in the database schema and UI

-- This script just provides helper function for logging
-- when a member leaves a group voluntarily

-- ===================================================
-- Function: Log Member Left Activity
-- ===================================================

CREATE OR REPLACE FUNCTION log_member_left_activity(
    p_group_id UUID,
    p_user_id UUID,
    p_username TEXT DEFAULT 'Unknown User'
)
RETURNS UUID AS $$
DECLARE
    activity_id UUID;
BEGIN
    -- Log the member left activity
    INSERT INTO group_activities (
        group_id,
        user_id,
        action_by_id,
        activity_type,
        description,
        metadata
    ) VALUES (
        p_group_id,
        p_user_id,
        p_user_id, -- action_by is the user themselves
        'member_left',
        p_username || ' keluar dari grup',
        jsonb_build_object(
            'method', 'voluntary',
            'left_at', NOW()
        )
    )
    RETURNING id INTO activity_id;
    
    RETURN activity_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION log_member_left_activity TO authenticated;

-- ===================================================
-- CARA MENGGUNAKAN DI APLIKASI:
-- ===================================================

-- Di file: app/groups/[id]/[slug]/page.tsx
-- Function: leaveGroup() atau handleLeaveGroup()

/*
const leaveGroup = async () => {
  if (!user || !groupId) return;
  
  try {
    // Get user profile
    const { data: profileData } = await supabase
      .from("profiles")
      .select("id, username")
      .eq("auth_user_id", user.id)
      .single();
    
    if (!profileData) return;
    
    // Remove user from group members
    const { data: groupData } = await supabase
      .from("groups")
      .select("members")
      .eq("id", groupId)
      .single();
    
    const currentMembers = groupData?.members || [];
    const updatedMembers = currentMembers.filter(
      (member: any) => member.user_id !== profileData.id
    );
    
    await supabase
      .from("groups")
      .update({ members: updatedMembers })
      .eq("id", groupId);
    
    // Log the member left activity
    await supabase.rpc("log_member_left_activity", {
      p_group_id: groupId,
      p_user_id: profileData.id,
      p_username: profileData.username || user.email
    });
    
    // Or use the main function:
    await supabase.rpc("log_group_activity", {
      p_group_id: groupId,
      p_user_id: profileData.id,
      p_action_by_id: profileData.id,
      p_activity_type: "member_left",
      p_description: `${profileData.username} keluar dari grup`,
      p_metadata: { method: "voluntary" }
    });
    
    toast({
      title: "Berhasil",
      description: "Anda telah keluar dari grup",
    });
    
    router.push("/groups");
  } catch (error) {
    console.error("Error leaving group:", error);
  }
};
*/

-- ===================================================
-- Test the function with sample data
-- ===================================================

-- Get sample IDs (replace with actual IDs)
DO $$
DECLARE
    test_group_id UUID;
    test_user_id UUID;
BEGIN
    -- Get a sample group
    SELECT id INTO test_group_id FROM groups LIMIT 1;
    
    -- Get a sample user
    SELECT id INTO test_user_id FROM profiles LIMIT 1;
    
    IF test_group_id IS NULL OR test_user_id IS NULL THEN
        RAISE NOTICE '❌ No sample data found';
        RETURN;
    END IF;
    
    -- Test the function
    RAISE NOTICE 'Testing log_member_left_activity function...';
    
    PERFORM log_member_left_activity(
        test_group_id,
        test_user_id,
        'test_user'
    );
    
    RAISE NOTICE '✅ Function executed successfully!';
    
    -- Verify the activity was created
    IF EXISTS (
        SELECT 1 FROM group_activities 
        WHERE group_id = test_group_id 
        AND user_id = test_user_id 
        AND activity_type = 'member_left'
        AND created_at > NOW() - INTERVAL '1 minute'
    ) THEN
        RAISE NOTICE '✅ Activity was logged successfully!';
    ELSE
        RAISE NOTICE '❌ Activity was not found';
    END IF;
    
    -- Clean up test activity
    DELETE FROM group_activities 
    WHERE group_id = test_group_id 
    AND user_id = test_user_id 
    AND activity_type = 'member_left'
    AND created_at > NOW() - INTERVAL '1 minute';
    
    RAISE NOTICE 'Test completed and cleaned up.';
END $$;

-- ===================================================
-- VERIFICATION
-- ===================================================

-- Check if function exists
SELECT 
    routine_name,
    routine_type,
    data_type
FROM information_schema.routines
WHERE routine_name = 'log_member_left_activity';

-- ===================================================
-- DONE! Member Left activity support is ready
-- ===================================================


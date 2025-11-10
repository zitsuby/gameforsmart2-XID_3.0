-- Create group_activities table for logging group events
CREATE TABLE IF NOT EXISTS group_activities (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    group_id UUID REFERENCES groups(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    action_by_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    activity_type TEXT NOT NULL CHECK (activity_type IN (
        'member_joined', 
        'member_left', 
        'member_kicked', 
        'member_promoted', 
        'member_demoted',
        'group_created',
        'group_updated',
        'quiz_created',
        'quiz_completed',
        'settings_changed'
    )),
    description TEXT NOT NULL,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_group_activities_group_id ON group_activities(group_id);
CREATE INDEX IF NOT EXISTS idx_group_activities_user_id ON group_activities(user_id);
CREATE INDEX IF NOT EXISTS idx_group_activities_action_by ON group_activities(action_by_id);
CREATE INDEX IF NOT EXISTS idx_group_activities_type ON group_activities(activity_type);
CREATE INDEX IF NOT EXISTS idx_group_activities_created_at ON group_activities(created_at);

-- Enable Row Level Security
ALTER TABLE group_activities ENABLE ROW LEVEL SECURITY;

-- RLS Policies for group_activities
-- Group members can view activities for their groups
CREATE POLICY "Group members can view activities" ON group_activities
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM group_members gm 
            WHERE gm.user_id = auth.uid() 
            AND gm.group_id = group_activities.group_id
        )
        OR EXISTS (
            SELECT 1 FROM groups g 
            WHERE g.creator_id = auth.uid() 
            AND g.id = group_activities.group_id
        )
    );

-- Group admins/owners can create activities
CREATE POLICY "Group admins can create activities" ON group_activities
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM group_members gm 
            JOIN groups g ON gm.group_id = g.id 
            WHERE gm.user_id = auth.uid() 
            AND (gm.role IN ('admin', 'owner') OR g.creator_id = auth.uid())
            AND gm.group_id = group_activities.group_id
        )
    );

-- Function to log group activity
CREATE OR REPLACE FUNCTION log_group_activity(
    p_group_id UUID,
    p_user_id UUID DEFAULT NULL,
    p_action_by_id UUID DEFAULT NULL,
    p_activity_type TEXT DEFAULT 'member_joined',
    p_description TEXT DEFAULT '',
    p_metadata JSONB DEFAULT '{}'
)
RETURNS UUID AS $$
DECLARE
    activity_id UUID;
BEGIN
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
        p_action_by_id,
        p_activity_type,
        p_description,
        p_metadata
    )
    RETURNING id INTO activity_id;
    
    RETURN activity_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission on the function
GRANT EXECUTE ON FUNCTION log_group_activity TO authenticated;

-- Sample data insertion function
CREATE OR REPLACE FUNCTION create_sample_activities()
RETURNS VOID AS $$
BEGIN
    -- This function can be called to create sample activities for testing
    -- Replace UUIDs with actual values from your database
    RAISE NOTICE 'Sample activities function created. Call with actual UUIDs to test.';
END;
$$ LANGUAGE plpgsql;

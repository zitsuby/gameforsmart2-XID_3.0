-- Create kicked_members table to track users who were removed from groups
CREATE TABLE IF NOT EXISTS kicked_members (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    group_id UUID REFERENCES groups(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
    kicked_by_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    kicked_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    reason TEXT,
    can_rejoin BOOLEAN DEFAULT TRUE,
    UNIQUE(group_id, user_id)
);

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_kicked_members_group_id ON kicked_members(group_id);
CREATE INDEX IF NOT EXISTS idx_kicked_members_user_id ON kicked_members(user_id);
CREATE INDEX IF NOT EXISTS idx_kicked_members_kicked_by ON kicked_members(kicked_by_id);
CREATE INDEX IF NOT EXISTS idx_kicked_members_can_rejoin ON kicked_members(can_rejoin);

-- Enable Row Level Security
ALTER TABLE kicked_members ENABLE ROW LEVEL SECURITY;

-- RLS Policies for kicked_members
-- Group owners and admins can view kicked members for their groups
CREATE POLICY "Group admins can view kicked members" ON kicked_members
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM group_members gm 
            JOIN groups g ON gm.group_id = g.id 
            WHERE gm.user_id = auth.uid() 
            AND (gm.role IN ('admin', 'owner') OR g.creator_id = auth.uid())
            AND gm.group_id = kicked_members.group_id
        )
    );

-- Users can view their own kick records
CREATE POLICY "Users can view own kick records" ON kicked_members
    FOR SELECT USING (auth.uid() = user_id);

-- Group admins can create kick records
CREATE POLICY "Group admins can create kick records" ON kicked_members
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM group_members gm 
            JOIN groups g ON gm.group_id = g.id 
            WHERE gm.user_id = auth.uid() 
            AND (gm.role IN ('admin', 'owner') OR g.creator_id = auth.uid())
            AND gm.group_id = kicked_members.group_id
        )
    );

-- Group owners can update kick records (e.g., change can_rejoin status)
CREATE POLICY "Group owners can update kick records" ON kicked_members
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM groups g 
            WHERE g.creator_id = auth.uid() 
            AND g.id = kicked_members.group_id
        )
    );

-- Function to check if user was kicked from a group
CREATE OR REPLACE FUNCTION was_user_kicked_from_group(
    p_group_id UUID,
    p_user_id UUID
)
RETURNS BOOLEAN AS $$
DECLARE
    kick_record RECORD;
BEGIN
    SELECT * INTO kick_record
    FROM kicked_members 
    WHERE group_id = p_group_id 
    AND user_id = p_user_id;
    
    RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to record a member being kicked
CREATE OR REPLACE FUNCTION record_member_kick(
    p_group_id UUID,
    p_user_id UUID,
    p_kicked_by_id UUID DEFAULT NULL,
    p_reason TEXT DEFAULT NULL,
    p_can_rejoin BOOLEAN DEFAULT TRUE
)
RETURNS UUID AS $$
DECLARE
    kick_id UUID;
BEGIN
    INSERT INTO kicked_members (
        group_id,
        user_id,
        kicked_by_id,
        reason,
        can_rejoin
    ) VALUES (
        p_group_id,
        p_user_id,
        p_kicked_by_id,
        p_reason,
        p_can_rejoin
    )
    ON CONFLICT (group_id, user_id) 
    DO UPDATE SET
        kicked_by_id = EXCLUDED.kicked_by_id,
        kicked_at = timezone('utc'::text, now()),
        reason = EXCLUDED.reason,
        can_rejoin = EXCLUDED.can_rejoin
    RETURNING id INTO kick_id;
    
    RETURN kick_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION was_user_kicked_from_group TO authenticated;
GRANT EXECUTE ON FUNCTION record_member_kick TO authenticated;

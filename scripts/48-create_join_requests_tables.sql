-- Create group_join_requests table
CREATE TABLE IF NOT EXISTS group_join_requests (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    group_id UUID REFERENCES groups(id) ON DELETE CASCADE,
    status TEXT CHECK (status IN ('pending', 'approved', 'rejected')) DEFAULT 'pending',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(user_id, group_id)
);

-- Create notifications table
CREATE TABLE IF NOT EXISTS notifications (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_group_join_requests_group_id ON group_join_requests(group_id);
CREATE INDEX IF NOT EXISTS idx_group_join_requests_user_id ON group_join_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_group_join_requests_status ON group_join_requests(status);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_read ON notifications(read);

-- Enable Row Level Security
ALTER TABLE group_join_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- RLS Policies for group_join_requests
-- Users can view their own requests and group admins/owners can view requests for their groups
CREATE POLICY "Users can view own join requests" ON group_join_requests
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Group admins can view join requests" ON group_join_requests
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM group_members gm 
            JOIN groups g ON gm.group_id = g.id 
            WHERE gm.user_id = auth.uid() 
            AND (gm.role IN ('admin', 'owner') OR g.creator_id = auth.uid())
            AND gm.group_id = group_join_requests.group_id
        )
    );

-- Users can create join requests for groups they're not already in
CREATE POLICY "Users can create join requests" ON group_join_requests
    FOR INSERT WITH CHECK (
        auth.uid() = user_id 
        AND NOT EXISTS (
            SELECT 1 FROM group_members 
            WHERE user_id = auth.uid() 
            AND group_id = group_join_requests.group_id
        )
    );

-- Group admins/owners can update join request status
CREATE POLICY "Group admins can update join requests" ON group_join_requests
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM group_members gm 
            JOIN groups g ON gm.group_id = g.id 
            WHERE gm.user_id = auth.uid() 
            AND (gm.role IN ('admin', 'owner') OR g.creator_id = auth.uid())
            AND gm.group_id = group_join_requests.group_id
        )
    );

-- RLS Policies for notifications
-- Users can only view and update their own notifications
CREATE POLICY "Users can view own notifications" ON notifications
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can update own notifications" ON notifications
    FOR UPDATE USING (auth.uid() = user_id);

-- System can create notifications for any user (for admin/system operations)
CREATE POLICY "System can create notifications" ON notifications
    FOR INSERT WITH CHECK (true);

-- Create function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for updated_at
DROP TRIGGER IF EXISTS update_group_join_requests_updated_at ON group_join_requests;
CREATE TRIGGER update_group_join_requests_updated_at
    BEFORE UPDATE ON group_join_requests
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_notifications_updated_at ON notifications;
CREATE TRIGGER update_notifications_updated_at
    BEFORE UPDATE ON notifications
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

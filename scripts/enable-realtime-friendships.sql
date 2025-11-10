-- Enable Realtime for friendships table
-- This allows Supabase Realtime to broadcast changes to subscribed clients

-- Enable publication for realtime
ALTER PUBLICATION supabase_realtime ADD TABLE friendships;

-- Grant necessary permissions for realtime
-- Make sure authenticated users can subscribe to changes
GRANT SELECT ON friendships TO authenticated;
GRANT SELECT ON friendships TO anon;

-- Create indexes for better realtime performance
CREATE INDEX IF NOT EXISTS idx_friendships_requester_id ON friendships(requester_id);
CREATE INDEX IF NOT EXISTS idx_friendships_addressee_id ON friendships(addressee_id);
CREATE INDEX IF NOT EXISTS idx_friendships_status ON friendships(status);
CREATE INDEX IF NOT EXISTS idx_friendships_requester_status ON friendships(requester_id, status);
CREATE INDEX IF NOT EXISTS idx_friendships_addressee_status ON friendships(addressee_id, status);

-- Verify realtime is enabled
SELECT schemaname, tablename 
FROM pg_publication_tables 
WHERE pubname = 'supabase_realtime' 
AND tablename = 'friendships';


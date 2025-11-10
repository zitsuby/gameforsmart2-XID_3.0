-- ===================================
-- FRIENDS SYSTEM SCHEMA
-- ===================================
-- Schema untuk sistem pertemanan dengan status yang berbeda

-- Create friendship status enum
CREATE TYPE friendship_status AS ENUM ('pending', 'accepted', 'blocked', 'declined');

-- Create friendships table
CREATE TABLE friendships (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    requester_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    addressee_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    status friendship_status DEFAULT 'pending',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Ensure a user can't send multiple friend requests to the same person
    UNIQUE(requester_id, addressee_id),
    
    -- Ensure a user can't befriend themselves
    CHECK (requester_id != addressee_id)
);

-- Create indexes for better performance
CREATE INDEX idx_friendships_requester_id ON friendships(requester_id);
CREATE INDEX idx_friendships_addressee_id ON friendships(addressee_id);
CREATE INDEX idx_friendships_status ON friendships(status);
CREATE INDEX idx_friendships_created_at ON friendships(created_at);

-- Function to get mutual friends count
CREATE OR REPLACE FUNCTION get_mutual_friends_count(user1_id UUID, user2_id UUID)
RETURNS INTEGER AS $$
DECLARE
    mutual_count INTEGER;
BEGIN
    SELECT COUNT(*)
    INTO mutual_count
    FROM (
        -- Get friends of user1
        SELECT CASE 
            WHEN requester_id = user1_id THEN addressee_id 
            ELSE requester_id 
        END as friend_id
        FROM friendships 
        WHERE (requester_id = user1_id OR addressee_id = user1_id) 
        AND status = 'accepted'
        
        INTERSECT
        
        -- Get friends of user2
        SELECT CASE 
            WHEN requester_id = user2_id THEN addressee_id 
            ELSE requester_id 
        END as friend_id
        FROM friendships 
        WHERE (requester_id = user2_id OR addressee_id = user2_id) 
        AND status = 'accepted'
    ) mutual_friends;
    
    RETURN COALESCE(mutual_count, 0);
END;
$$ LANGUAGE plpgsql;

-- Function to check friendship status between two users
CREATE OR REPLACE FUNCTION get_friendship_status(user1_id UUID, user2_id UUID)
RETURNS TABLE(status friendship_status, is_requester BOOLEAN, friendship_id UUID) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        f.status,
        (f.requester_id = user1_id) as is_requester,
        f.id as friendship_id
    FROM friendships f
    WHERE (f.requester_id = user1_id AND f.addressee_id = user2_id)
       OR (f.requester_id = user2_id AND f.addressee_id = user1_id);
END;
$$ LANGUAGE plpgsql;

-- Function to get friends list with pagination
CREATE OR REPLACE FUNCTION get_friends_list(
    user_id UUID,
    search_query TEXT DEFAULT '',
    limit_count INTEGER DEFAULT 20,
    offset_count INTEGER DEFAULT 0
)
RETURNS TABLE(
    friend_id UUID,
    username TEXT,
    fullname TEXT,
    avatar_url TEXT,
    last_active TIMESTAMP WITH TIME ZONE,
    mutual_friends_count INTEGER,
    is_online BOOLEAN
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        CASE 
            WHEN f.requester_id = user_id THEN f.addressee_id 
            ELSE f.requester_id 
        END as friend_id,
        p.username,
        p.fullname,
        p.avatar_url,
        p.last_active,
        get_mutual_friends_count(user_id, 
            CASE 
                WHEN f.requester_id = user_id THEN f.addressee_id 
                ELSE f.requester_id 
            END
        ) as mutual_friends_count,
        (p.last_active > NOW() - INTERVAL '15 minutes') as is_online
    FROM friendships f
    JOIN profiles p ON p.id = CASE 
        WHEN f.requester_id = user_id THEN f.addressee_id 
        ELSE f.requester_id 
    END
    WHERE (f.requester_id = user_id OR f.addressee_id = user_id)
    AND f.status = 'accepted'
    AND (
        search_query = '' OR 
        p.username ILIKE '%' || search_query || '%' OR 
        p.fullname ILIKE '%' || search_query || '%'
    )
    ORDER BY p.last_active DESC, p.username ASC
    LIMIT limit_count OFFSET offset_count;
END;
$$ LANGUAGE plpgsql;

-- Function to get friend requests (pending)
CREATE OR REPLACE FUNCTION get_friend_requests(
    user_id UUID,
    request_type TEXT DEFAULT 'received' -- 'received', 'sent'
)
RETURNS TABLE(
    friendship_id UUID,
    user_id_result UUID,
    username TEXT,
    fullname TEXT,
    avatar_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE,
    mutual_friends_count INTEGER
) AS $$
BEGIN
    IF request_type = 'received' THEN
        RETURN QUERY
        SELECT 
            f.id as friendship_id,
            f.requester_id as user_id_result,
            p.username,
            p.fullname,
            p.avatar_url,
            f.created_at,
            get_mutual_friends_count(user_id, f.requester_id) as mutual_friends_count
        FROM friendships f
        JOIN profiles p ON p.id = f.requester_id
        WHERE f.addressee_id = user_id AND f.status = 'pending'
        ORDER BY f.created_at DESC;
    ELSE
        RETURN QUERY
        SELECT 
            f.id as friendship_id,
            f.addressee_id as user_id_result,
            p.username,
            p.fullname,
            p.avatar_url,
            f.created_at,
            get_mutual_friends_count(user_id, f.addressee_id) as mutual_friends_count
        FROM friendships f
        JOIN profiles p ON p.id = f.addressee_id
        WHERE f.requester_id = user_id AND f.status = 'pending'
        ORDER BY f.created_at DESC;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Function to suggest friends (users with mutual friends but not already friends)
CREATE OR REPLACE FUNCTION get_friend_suggestions(
    user_id UUID,
    limit_count INTEGER DEFAULT 10
)
RETURNS TABLE(
    suggested_user_id UUID,
    username TEXT,
    fullname TEXT,
    avatar_url TEXT,
    mutual_friends_count INTEGER,
    common_groups_count INTEGER
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        p.id as suggested_user_id,
        p.username,
        p.fullname,
        p.avatar_url,
        get_mutual_friends_count(user_id, p.id) as mutual_friends_count,
        0 as common_groups_count -- TODO: implement groups count if needed
    FROM profiles p
    WHERE p.id != user_id
    AND p.id NOT IN (
        -- Exclude existing friends
        SELECT CASE 
            WHEN f.requester_id = user_id THEN f.addressee_id 
            ELSE f.requester_id 
        END
        FROM friendships f
        WHERE (f.requester_id = user_id OR f.addressee_id = user_id)
        AND f.status IN ('accepted', 'pending', 'blocked')
    )
    AND get_mutual_friends_count(user_id, p.id) > 0
    ORDER BY get_mutual_friends_count(user_id, p.id) DESC, p.username ASC
    LIMIT limit_count;
END;
$$ LANGUAGE plpgsql;

-- Add RLS (Row Level Security) policies
ALTER TABLE friendships ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view friendships they are part of
CREATE POLICY "Users can view own friendships" ON friendships
    FOR SELECT USING (
        requester_id = auth.uid() OR addressee_id = auth.uid()
    );

-- Policy: Users can insert friendship requests
CREATE POLICY "Users can send friend requests" ON friendships
    FOR INSERT WITH CHECK (
        requester_id = auth.uid()
    );

-- Policy: Users can update friendships they are part of
CREATE POLICY "Users can update own friendships" ON friendships
    FOR UPDATE USING (
        requester_id = auth.uid() OR addressee_id = auth.uid()
    );

-- Policy: Users can delete friendships they are part of
CREATE POLICY "Users can delete own friendships" ON friendships
    FOR DELETE USING (
        requester_id = auth.uid() OR addressee_id = auth.uid()
    );

-- Update trigger for updated_at
CREATE OR REPLACE FUNCTION update_friendship_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_friendships_updated_at
    BEFORE UPDATE ON friendships
    FOR EACH ROW
    EXECUTE FUNCTION update_friendship_updated_at();



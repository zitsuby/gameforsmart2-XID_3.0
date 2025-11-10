-- ===================================
-- FIX FRIENDS LIST FUNCTION
-- ===================================
-- Add friendship_id to get_friends_list function for remove friend functionality

-- Drop existing function
DROP FUNCTION IF EXISTS get_friends_list(UUID, TEXT, INTEGER, INTEGER);

-- Create updated function with friendship_id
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
    is_online BOOLEAN,
    friendship_id UUID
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
        (p.last_active > NOW() - INTERVAL '15 minutes') as is_online,
        f.id as friendship_id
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

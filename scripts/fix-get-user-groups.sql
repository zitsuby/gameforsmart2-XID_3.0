-- Fix for get_user_groups function - resolve ambiguous column reference
-- This script fixes the ambiguous group_id reference in subqueries

CREATE OR REPLACE FUNCTION public.get_user_groups(
  user_id_param UUID DEFAULT auth.uid()
)
RETURNS TABLE (
  group_id UUID,
  group_name TEXT,
  group_description TEXT,
  group_avatar_url TEXT,
  member_role TEXT,
  member_count BIGINT,
  last_message_text TEXT,
  last_message_time TIMESTAMP WITH TIME ZONE,
  unread_count BIGINT,
  invite_code TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    g.id as group_id,
    g.name as group_name,
    g.description as group_description,
    g.avatar_url as group_avatar_url,
    gm.role as member_role,
    (SELECT COUNT(*) FROM public.group_members gm_count WHERE gm_count.group_id = g.id) as member_count,
    (SELECT gm_msg.message_text FROM public.group_messages gm_msg 
     WHERE gm_msg.group_id = g.id 
     ORDER BY gm_msg.created_at DESC 
     LIMIT 1) as last_message_text,
    (SELECT gm_msg.created_at FROM public.group_messages gm_msg 
     WHERE gm_msg.group_id = g.id 
     ORDER BY gm_msg.created_at DESC 
     LIMIT 1) as last_message_time,
    (SELECT COUNT(*) FROM public.group_messages gm_unread
     WHERE gm_unread.group_id = g.id 
     AND gm_unread.created_at > COALESCE(
       (SELECT gmr.last_read_at FROM public.group_message_reads gmr 
        WHERE gmr.group_id = g.id AND gmr.user_id = user_id_param), 
       '2000-01-01'::timestamp with time zone
     )
    ) as unread_count,
    CASE WHEN gm.role IN ('admin', 'moderator') THEN g.invite_code ELSE NULL END as invite_code
  FROM public.groups g
  JOIN public.group_members gm ON gm.group_id = g.id
  WHERE gm.user_id = user_id_param
    AND g.is_active = true
  ORDER BY last_message_time DESC NULLS LAST, g.created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION public.get_user_groups(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_groups(UUID) TO service_role;


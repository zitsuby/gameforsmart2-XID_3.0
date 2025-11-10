-- Simplified version of get_user_groups function to avoid ambiguous references
-- This version uses clear table aliases and simpler queries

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
    g.id,
    g.name,
    g.description,
    g.avatar_url,
    gm.role,
    COALESCE(member_counts.count, 0)::BIGINT,
    last_messages.message_text,
    last_messages.created_at,
    COALESCE(unread_counts.count, 0)::BIGINT,
    CASE WHEN gm.role IN ('admin', 'moderator') THEN g.invite_code ELSE NULL END
  FROM public.groups g
  JOIN public.group_members gm ON gm.group_id = g.id
  LEFT JOIN (
    SELECT 
      gm_count.group_id,
      COUNT(*) as count
    FROM public.group_members gm_count
    GROUP BY gm_count.group_id
  ) member_counts ON member_counts.group_id = g.id
  LEFT JOIN (
    SELECT DISTINCT ON (gm_msg.group_id)
      gm_msg.group_id,
      gm_msg.message_text,
      gm_msg.created_at
    FROM public.group_messages gm_msg
    ORDER BY gm_msg.group_id, gm_msg.created_at DESC
  ) last_messages ON last_messages.group_id = g.id
  LEFT JOIN (
    SELECT 
      gm_unread.group_id,
      COUNT(*) as count
    FROM public.group_messages gm_unread
    WHERE gm_unread.created_at > '2000-01-01'::timestamp with time zone
    GROUP BY gm_unread.group_id
  ) unread_counts ON unread_counts.group_id = g.id
  WHERE gm.user_id = user_id_param
    AND g.is_active = true
  ORDER BY last_messages.created_at DESC NULLS LAST, g.created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant permissions
GRANT EXECUTE ON FUNCTION public.get_user_groups(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_groups(UUID) TO service_role;


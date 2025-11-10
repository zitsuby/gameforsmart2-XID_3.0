-- Test current members structure
SELECT 
    id,
    name,
    jsonb_pretty(members) as current_members_structure,
    jsonb_array_length(members) as member_count
FROM groups 
WHERE members IS NOT NULL 
AND jsonb_array_length(members) > 0
LIMIT 3;

-- ==========================================
-- Optimize Members JSONB Structure
-- ==========================================
-- This script optimizes the members JSONB structure by removing unnecessary fields
-- and keeping only essential data: user_id, username, role

-- Function to optimize members structure
CREATE OR REPLACE FUNCTION optimize_members_structure()
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
    group_record RECORD;
    current_members JSONB;
    optimized_members JSONB;
    member_record JSONB;
    optimized_member JSONB;
    updated_count INTEGER := 0;
BEGIN
    RAISE NOTICE 'Starting members structure optimization...';
    
    -- Loop through all groups that have members
    FOR group_record IN 
        SELECT id, name, members 
        FROM groups 
        WHERE members IS NOT NULL 
        AND jsonb_array_length(members) > 0
    LOOP
        current_members := group_record.members;
        optimized_members := '[]'::jsonb;
        
        -- Process each member in the array
        FOR i IN 0..jsonb_array_length(current_members) - 1 LOOP
            member_record := current_members -> i;
            
            -- Create optimized member object with only essential fields
            optimized_member := jsonb_build_object(
                'user_id', member_record ->> 'user_id',
                'username', member_record ->> 'username',
                'role', member_record ->> 'role'
            );
            
            -- Add to optimized array
            optimized_members := optimized_members || jsonb_build_array(optimized_member);
        END LOOP;
        
        -- Update the group with optimized members structure
        UPDATE groups 
        SET members = optimized_members
        WHERE id = group_record.id;
        
        updated_count := updated_count + 1;
        
        RAISE NOTICE 'Optimized group: % (%) - % members processed', 
            group_record.name, group_record.id, jsonb_array_length(current_members);
    END LOOP;
    
    RAISE NOTICE 'Members structure optimization completed. % groups updated.', updated_count;
END;
$$;

-- Execute the optimization
SELECT optimize_members_structure();

-- Drop the function after use
DROP FUNCTION optimize_members_structure();

-- Verify the optimization with a sample query
DO $$
DECLARE
    sample_group RECORD;
BEGIN
    RAISE NOTICE 'Sample of optimized members structure:';
    
    SELECT * INTO sample_group
    FROM groups 
    WHERE members IS NOT NULL 
    AND jsonb_array_length(members) > 0
    LIMIT 1;
    
    IF FOUND THEN
        RAISE NOTICE 'Group: %', sample_group.name;
        RAISE NOTICE 'Optimized members: %', sample_group.members;
    ELSE
        RAISE NOTICE 'No groups with members found for verification.';
    END IF;
END;
$$;

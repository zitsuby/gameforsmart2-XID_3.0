-- ==========================================
-- Optimize Groups Table Structure
-- ==========================================
-- This migration optimizes the groups table by:
-- 1. Removing columns: messages, kicked_members, is_active
-- 2. Moving max_members and is_public into settings JSONB
-- 3. Simplifying settings JSONB structure

-- Function to migrate groups table structure
CREATE OR REPLACE FUNCTION optimize_groups_table_structure()
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
    group_record RECORD;
    new_settings JSONB;
    migrated_count INTEGER := 0;
BEGIN
    RAISE NOTICE 'Starting groups table structure optimization...';
    
    -- First, migrate existing data to new settings structure
    FOR group_record IN 
        SELECT 
            id,
            name,
            max_members,
            is_public,
            settings,
            is_active
        FROM groups
        WHERE is_active = true OR is_active IS NULL -- Include all active groups
    LOOP
        -- Extract current settings values with fallbacks
        new_settings := jsonb_build_object(
            'members_can_invite', 
            COALESCE((group_record.settings->>'members_can_add_members')::boolean, false),
            
            'admins_approval', 
            COALESCE((group_record.settings->>'admins_must_approve_members')::boolean, 
                     CASE WHEN group_record.is_public THEN false ELSE true END),
            
            'members_can_edit_group_info', 
            COALESCE((group_record.settings->>'members_can_edit_group_info')::boolean, false),
            
            'is_public', 
            COALESCE(group_record.is_public, true),
            
            'max_members', 
            CASE 
                WHEN group_record.max_members IS NOT NULL THEN group_record.max_members::text
                ELSE '50'
            END
        );
        
        -- Update the group with new settings structure
        UPDATE groups 
        SET settings = new_settings
        WHERE id = group_record.id;
        
        migrated_count := migrated_count + 1;
        
        IF migrated_count % 10 = 0 THEN
            RAISE NOTICE 'Migrated % groups...', migrated_count;
        END IF;
    END LOOP;
    
    RAISE NOTICE 'Successfully migrated % groups to new settings structure', migrated_count;
END;
$$;

-- Execute the migration
SELECT optimize_groups_table_structure();

-- Drop the migration function
DROP FUNCTION optimize_groups_table_structure();

-- Now remove the obsolete columns
RAISE NOTICE 'Removing obsolete columns...';

-- Drop columns that are no longer needed
ALTER TABLE groups DROP COLUMN IF EXISTS messages;
ALTER TABLE groups DROP COLUMN IF EXISTS kicked_members;
ALTER TABLE groups DROP COLUMN IF EXISTS is_active;
ALTER TABLE groups DROP COLUMN IF EXISTS max_members;
ALTER TABLE groups DROP COLUMN IF EXISTS is_public;

RAISE NOTICE 'Removed obsolete columns: messages, kicked_members, is_active, max_members, is_public';

-- Add constraints to ensure data integrity
RAISE NOTICE 'Adding data integrity constraints...';

-- Add check constraint for max_members values (10-100, multiples of 10)
ALTER TABLE groups ADD CONSTRAINT check_max_members_in_settings 
CHECK (
    settings ? 'max_members' 
    AND (settings->>'max_members')::int >= 10 
    AND (settings->>'max_members')::int <= 100 
    AND (settings->>'max_members')::int % 10 = 0
);

-- Add check constraint for boolean fields
ALTER TABLE groups ADD CONSTRAINT check_settings_structure 
CHECK (
    settings ? 'members_can_invite'
    AND settings ? 'admins_approval'
    AND settings ? 'members_can_edit_group_info'
    AND settings ? 'is_public'
    AND settings ? 'max_members'
    AND jsonb_typeof(settings->'members_can_invite') = 'boolean'
    AND jsonb_typeof(settings->'admins_approval') = 'boolean'
    AND jsonb_typeof(settings->'members_can_edit_group_info') = 'boolean'
    AND jsonb_typeof(settings->'is_public') = 'boolean'
    AND jsonb_typeof(settings->'max_members') = 'string'
);

-- Create index for frequently queried settings
CREATE INDEX IF NOT EXISTS idx_groups_settings_is_public 
ON groups USING GIN ((settings->'is_public'));

CREATE INDEX IF NOT EXISTS idx_groups_settings_admins_approval 
ON groups USING GIN ((settings->'admins_approval'));

-- Verify the migration
SELECT 
    'Groups with new settings structure' as status,
    COUNT(*) as count
FROM groups
WHERE settings ? 'members_can_invite'
  AND settings ? 'admins_approval'
  AND settings ? 'members_can_edit_group_info'
  AND settings ? 'is_public'
  AND settings ? 'max_members';

-- Show sample of migrated data
SELECT 
    id,
    name,
    jsonb_pretty(settings) as new_settings
FROM groups
ORDER BY created_at DESC
LIMIT 3;

RAISE NOTICE 'Groups table structure optimization completed successfully!';

-- ============================================================================
-- Migration Script: Update Groups Table Structure (Simplified Settings)
-- Version: 121
-- Date: 2025-09-30
-- Description: Update groups table to use simplified settings structure without members_can_edit_group_info
-- ============================================================================

-- Start transaction
BEGIN;

-- ============================================================================
-- STEP 1: Drop existing constraints that will be recreated
-- ============================================================================

-- Drop the existing check_settings_structure constraint
ALTER TABLE groups DROP CONSTRAINT IF EXISTS check_settings_structure;

-- ============================================================================
-- STEP 2: Update existing groups to use simplified settings structure
-- ============================================================================

-- Update existing groups to remove members_can_edit_group_info from settings
-- and ensure all required fields are present with proper defaults
UPDATE groups 
SET settings = jsonb_build_object(
  'is_public', COALESCE(settings->>'is_public', 'false')::boolean,
  'max_members', COALESCE(settings->>'max_members', '50'),
  'admins_approval', COALESCE(settings->>'admins_approval', 'true')::boolean,
  'members_can_invite', COALESCE(settings->>'members_can_invite', 'false')::boolean
)
WHERE settings IS NOT NULL;

-- Update groups with NULL settings to use default structure
UPDATE groups 
SET settings = '{"is_public": false, "max_members": "50", "admins_approval": true, "members_can_invite": false}'::jsonb
WHERE settings IS NULL;

-- ============================================================================
-- STEP 3: Recreate the simplified check_settings_structure constraint
-- ============================================================================

ALTER TABLE groups ADD CONSTRAINT check_settings_structure CHECK (
  (
    (settings ? 'members_can_invite'::text)
    and (settings ? 'admins_approval'::text)
    and (settings ? 'is_public'::text)
    and (settings ? 'max_members'::text)
    and (
      jsonb_typeof((settings -> 'members_can_invite'::text)) = 'boolean'::text
    )
    and (
      jsonb_typeof((settings -> 'admins_approval'::text)) = 'boolean'::text
    )
    and (
      jsonb_typeof((settings -> 'is_public'::text)) = 'boolean'::text
    )
    and (
      jsonb_typeof((settings -> 'max_members'::text)) = 'string'::text
    )
  )
);

-- ============================================================================
-- STEP 4: Update default value for settings column
-- ============================================================================

-- Update the default value for the settings column
ALTER TABLE groups ALTER COLUMN settings SET DEFAULT '{"is_public": false, "max_members": "50", "admins_approval": true, "members_can_invite": false}'::jsonb;

-- ============================================================================
-- STEP 5: Ensure all necessary indexes exist (create if not exists)
-- ============================================================================

-- Basic indexes
CREATE INDEX IF NOT EXISTS idx_groups_creator ON groups USING btree (creator_id);
CREATE INDEX IF NOT EXISTS idx_groups_invite_code ON groups USING btree (invite_code);

-- JSONB indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_groups_members ON groups USING gin (members);
CREATE INDEX IF NOT EXISTS idx_groups_activities ON groups USING gin (activities);
CREATE INDEX IF NOT EXISTS idx_groups_join_requests ON groups USING gin (join_requests);

-- Settings-specific indexes for common queries
CREATE INDEX IF NOT EXISTS idx_groups_settings_admins_approval ON groups USING gin (((settings -> 'admins_approval'::text)));
CREATE INDEX IF NOT EXISTS idx_groups_settings_is_public ON groups USING gin (((settings -> 'is_public'::text)));

-- ============================================================================
-- STEP 6: Verify data integrity
-- ============================================================================

-- Check that all groups have valid settings structure
DO $$
DECLARE
  invalid_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO invalid_count
  FROM groups
  WHERE NOT (
    (settings ? 'members_can_invite'::text)
    and (settings ? 'admins_approval'::text)
    and (settings ? 'is_public'::text)
    and (settings ? 'max_members'::text)
    and (jsonb_typeof((settings -> 'members_can_invite'::text)) = 'boolean'::text)
    and (jsonb_typeof((settings -> 'admins_approval'::text)) = 'boolean'::text)
    and (jsonb_typeof((settings -> 'is_public'::text)) = 'boolean'::text)
    and (jsonb_typeof((settings -> 'max_members'::text)) = 'string'::text)
  );
  
  IF invalid_count > 0 THEN
    RAISE EXCEPTION 'Migration failed: % groups have invalid settings structure', invalid_count;
  END IF;
  
  RAISE NOTICE 'Migration successful: All groups have valid settings structure';
END $$;

-- ============================================================================
-- STEP 7: Update triggers (ensure they exist)
-- ============================================================================

-- Ensure the trigger functions exist and triggers are in place
-- Note: These should already exist from previous migrations, but we ensure they're there

-- Create or replace the ensure_creator_as_owner function if it doesn't exist
CREATE OR REPLACE FUNCTION ensure_creator_as_owner()
RETURNS TRIGGER AS $$
BEGIN
  -- Ensure creator is added as owner in members array if not already present
  IF NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(COALESCE(NEW.members, '[]'::jsonb)) AS member
    WHERE (member->>'user_id')::uuid = NEW.creator_id
  ) THEN
    NEW.members = COALESCE(NEW.members, '[]'::jsonb) || 
                  jsonb_build_array(jsonb_build_object(
                    'user_id', NEW.creator_id,
                    'role', 'owner'
                  ));
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create or replace the update_updated_at_column function if it doesn't exist
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Ensure triggers exist
DROP TRIGGER IF EXISTS trigger_ensure_creator_as_owner ON groups;
CREATE TRIGGER trigger_ensure_creator_as_owner 
  BEFORE INSERT ON groups 
  FOR EACH ROW 
  EXECUTE FUNCTION ensure_creator_as_owner();

DROP TRIGGER IF EXISTS update_groups_updated_at ON groups;
CREATE TRIGGER update_groups_updated_at 
  BEFORE UPDATE ON groups 
  FOR EACH ROW 
  EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- STEP 8: Final verification and summary
-- ============================================================================

-- Display summary of the migration
DO $$
DECLARE
  total_groups INTEGER;
  public_groups INTEGER;
  private_groups INTEGER;
BEGIN
  SELECT COUNT(*) INTO total_groups FROM groups;
  SELECT COUNT(*) INTO public_groups FROM groups WHERE (settings->>'is_public')::boolean = true;
  SELECT COUNT(*) INTO private_groups FROM groups WHERE (settings->>'is_public')::boolean = false;
  
  RAISE NOTICE '=== MIGRATION SUMMARY ===';
  RAISE NOTICE 'Total groups: %', total_groups;
  RAISE NOTICE 'Public groups: %', public_groups;
  RAISE NOTICE 'Private groups: %', private_groups;
  RAISE NOTICE 'All groups now use simplified settings structure';
  RAISE NOTICE '=== MIGRATION COMPLETE ===';
END $$;

-- Commit the transaction
COMMIT;

-- ============================================================================
-- VERIFICATION QUERIES (for manual testing)
-- ============================================================================

-- Uncomment these to verify the migration worked correctly:

/*
-- Check settings structure
SELECT id, name, settings FROM groups LIMIT 5;

-- Verify constraint works
-- This should fail:
-- INSERT INTO groups (name, creator_id, invite_code, settings) 
-- VALUES ('Test', (SELECT id FROM profiles LIMIT 1), 'TEST123', '{"invalid": true}');

-- This should work:
-- INSERT INTO groups (name, creator_id, invite_code, settings) 
-- VALUES ('Test', (SELECT id FROM profiles LIMIT 1), 'TEST124', '{"is_public": true, "max_members": "50", "admins_approval": false, "members_can_invite": true}');
*/

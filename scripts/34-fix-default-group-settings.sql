-- Script 34: Fix default group settings for existing groups
-- Ensure all groups have proper default settings that allow messaging

-- Update existing groups that have NULL or missing settings
UPDATE public.groups 
SET settings = COALESCE(settings, '{}'::jsonb) || '{
  "members_can_send_messages": true,
  "members_can_edit_group_info": false,
  "members_can_add_members": false,
  "admins_must_approve_members": false,
  "disappearing_messages": false,
  "disappearing_timer": null
}'::jsonb
WHERE settings IS NULL 
   OR NOT settings ? 'members_can_send_messages';

-- Also ensure the default for the table is correct
ALTER TABLE public.groups 
ALTER COLUMN settings 
SET DEFAULT '{
  "members_can_send_messages": true,
  "members_can_edit_group_info": false,
  "members_can_add_members": false,
  "admins_must_approve_members": false,
  "disappearing_messages": false,
  "disappearing_timer": null
}'::jsonb;

-- Fix any groups where members_can_send_messages might be false unexpectedly
UPDATE public.groups 
SET settings = jsonb_set(settings, '{members_can_send_messages}', 'true')
WHERE settings->>'members_can_send_messages' = 'false'
  AND creator_id IS NOT NULL; -- Only update valid groups

-- Add a comment for future reference
COMMENT ON COLUMN public.groups.settings IS 'Group permission settings - members_can_send_messages defaults to true';

-- Show summary of changes
DO $$
DECLARE
    total_groups INTEGER;
    groups_with_messaging INTEGER;
BEGIN
    SELECT COUNT(*) INTO total_groups FROM public.groups WHERE is_active = true;
    SELECT COUNT(*) INTO groups_with_messaging 
    FROM public.groups 
    WHERE is_active = true 
      AND (settings->>'members_can_send_messages')::boolean = true;
    
    RAISE NOTICE 'Total active groups: %', total_groups;
    RAISE NOTICE 'Groups with messaging enabled: %', groups_with_messaging;
    RAISE NOTICE 'Default group settings fix completed successfully!';
END $$;

COMMIT;

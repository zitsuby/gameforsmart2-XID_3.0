-- Script 32: Fix invitation constraint issues (SIMPLE VERSION)
-- Ensure multiple group support is fully working

-- Simple approach: Drop known constraints that might exist

-- Drop the main unique constraint if it exists
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE table_name = 'group_members' 
        AND constraint_name = 'group_members_user_id_key'
        AND table_schema = 'public'
    ) THEN
        ALTER TABLE public.group_members DROP CONSTRAINT group_members_user_id_key;
        RAISE NOTICE 'Dropped constraint: group_members_user_id_key';
    ELSE
        RAISE NOTICE 'Constraint group_members_user_id_key does not exist';
    END IF;
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Error dropping group_members_user_id_key: %', SQLERRM;
END $$;

-- Drop any other potential user_id unique constraints
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE table_name = 'group_members' 
        AND constraint_name = 'group_members_user_id_unique'
        AND table_schema = 'public'
    ) THEN
        ALTER TABLE public.group_members DROP CONSTRAINT group_members_user_id_unique;
        RAISE NOTICE 'Dropped constraint: group_members_user_id_unique';
    END IF;
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Constraint group_members_user_id_unique does not exist';
END $$;

-- Drop any constraint that might be named just with user_id
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE table_name = 'group_members' 
        AND constraint_name LIKE '%user_id%'
        AND constraint_type = 'UNIQUE'
        AND table_schema = 'public'
    ) THEN
        -- Try to drop common constraint names
        BEGIN
            ALTER TABLE public.group_members DROP CONSTRAINT IF EXISTS group_members_user_id_idx;
            RAISE NOTICE 'Dropped constraint: group_members_user_id_idx';
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Constraint group_members_user_id_idx does not exist';
        END;
    END IF;
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'No additional user_id constraints found';
END $$;

-- Add a composite unique constraint to prevent duplicate group+user combinations
-- This allows same user in multiple groups, but prevents duplicate membership in same group
DROP INDEX IF EXISTS idx_group_members_unique_membership;
CREATE UNIQUE INDEX idx_group_members_unique_membership 
ON public.group_members (group_id, user_id);

RAISE NOTICE 'Created composite unique index: idx_group_members_unique_membership';

-- Update the member group limit trigger function with better logging
DROP TRIGGER IF EXISTS trigger_check_member_group_limit ON public.group_members;

CREATE OR REPLACE FUNCTION public.check_member_group_limit()
RETURNS TRIGGER AS $$
DECLARE
  member_group_count INTEGER;
BEGIN
  -- Check if user already joined maximum groups (15)
  SELECT COUNT(*) INTO member_group_count
  FROM public.group_members
  WHERE user_id = NEW.user_id;
  
  -- Log for debugging
  RAISE NOTICE 'User % attempting to join group %, currently in % groups', 
    NEW.user_id, NEW.group_id, member_group_count;
  
  IF member_group_count >= 15 THEN
    RAISE EXCEPTION 'User can only join maximum 15 groups (currently in %)', member_group_count;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Recreate the trigger
CREATE TRIGGER trigger_check_member_group_limit
  BEFORE INSERT ON public.group_members
  FOR EACH ROW
  EXECUTE FUNCTION public.check_member_group_limit();

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION public.check_member_group_limit() TO service_role;
GRANT EXECUTE ON FUNCTION public.check_member_group_limit() TO authenticated;

-- Final check: Show current constraints on group_members table
DO $$
DECLARE
    constraint_rec RECORD;
BEGIN
    RAISE NOTICE 'Current constraints on group_members table:';
    FOR constraint_rec IN 
        SELECT constraint_name, constraint_type 
        FROM information_schema.table_constraints 
        WHERE table_name = 'group_members' 
        AND table_schema = 'public'
    LOOP
        RAISE NOTICE 'Constraint: % (Type: %)', constraint_rec.constraint_name, constraint_rec.constraint_type;
    END LOOP;
END $$;

COMMIT;

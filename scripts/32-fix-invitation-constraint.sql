-- Script 32: Fix invitation constraint issues
-- Ensure multiple group support is fully working

-- First, check and remove the UNIQUE constraint on user_id if it exists
DO $$
BEGIN
    -- Check if unique constraint exists and remove it
    IF EXISTS (
        SELECT 1 
        FROM information_schema.table_constraints 
        WHERE table_name = 'group_members' 
        AND constraint_name = 'group_members_user_id_key'
        AND table_schema = 'public'
    ) THEN
        ALTER TABLE public.group_members DROP CONSTRAINT group_members_user_id_key;
        RAISE NOTICE 'Dropped unique constraint group_members_user_id_key';
    ELSE
        RAISE NOTICE 'Unique constraint group_members_user_id_key does not exist';
    END IF;

    -- Check for any user_id unique constraints and drop them
    DECLARE 
        constraint_rec RECORD;
    BEGIN
        -- Loop through all unique constraints on group_members table
        FOR constraint_rec IN 
            SELECT constraint_name 
            FROM information_schema.table_constraints 
            WHERE table_name = 'group_members' 
            AND constraint_type = 'UNIQUE'
            AND table_schema = 'public'
        LOOP
            -- Check if this constraint involves user_id column
            IF EXISTS (
                SELECT 1 
                FROM information_schema.constraint_column_usage 
                WHERE constraint_name = constraint_rec.constraint_name
                AND column_name = 'user_id'
                AND table_name = 'group_members'
                AND table_schema = 'public'
            ) THEN
                EXECUTE 'ALTER TABLE public.group_members DROP CONSTRAINT ' || constraint_rec.constraint_name;
                RAISE NOTICE 'Dropped unique constraint involving user_id: %', constraint_rec.constraint_name;
            END IF;
        END LOOP;
    END;
END $$;

-- Add a composite unique constraint to prevent duplicate group+user combinations
-- This allows same user in multiple groups, but prevents duplicate membership in same group
DROP INDEX IF EXISTS idx_group_members_unique_membership;
CREATE UNIQUE INDEX idx_group_members_unique_membership 
ON public.group_members (group_id, user_id);

-- Update the member group limit trigger to properly handle the count
DROP TRIGGER IF EXISTS trigger_check_member_group_limit ON public.group_members;

-- Recreate the trigger function with better error handling
CREATE OR REPLACE FUNCTION public.check_member_group_limit()
RETURNS TRIGGER AS $$
DECLARE
  member_group_count INTEGER;
BEGIN
  -- Check if user already joined maximum groups (15)
  SELECT COUNT(*) INTO member_group_count
  FROM public.group_members
  WHERE user_id = NEW.user_id;
  
  RAISE NOTICE 'User % currently in % groups', NEW.user_id, member_group_count;
  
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

COMMIT;

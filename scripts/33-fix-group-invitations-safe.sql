-- Script 33: Fix group invitations table and permissions (SAFE VERSION)
-- Ensure group_invitations table exists and has proper RLS policies

-- Create group_invitations table if not exists
CREATE TABLE IF NOT EXISTS public.group_invitations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  group_id UUID REFERENCES public.groups(id) ON DELETE CASCADE,
  inviter_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  invitee_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  message TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  expires_at TIMESTAMP WITH TIME ZONE DEFAULT (NOW() + INTERVAL '7 days')
);

-- Safely remove the problematic unique constraint
DO $$
BEGIN
    -- Check if constraint exists and drop it
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE table_name = 'group_invitations' 
        AND constraint_name = 'group_invitations_group_id_invitee_id_status_key'
        AND table_schema = 'public'
    ) THEN
        ALTER TABLE public.group_invitations DROP CONSTRAINT group_invitations_group_id_invitee_id_status_key;
        RAISE NOTICE 'Dropped constraint: group_invitations_group_id_invitee_id_status_key';
    ELSE
        RAISE NOTICE 'Constraint group_invitations_group_id_invitee_id_status_key does not exist';
    END IF;
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Error dropping constraint: %', SQLERRM;
END $$;

-- Check for any other problematic constraints
DO $$
BEGIN
    -- Check for other unique constraints that might cause issues
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE table_name = 'group_invitations' 
        AND constraint_type = 'UNIQUE'
        AND table_schema = 'public'
        AND constraint_name LIKE '%group_id%invitee_id%status%'
    ) THEN
        RAISE NOTICE 'Found other group_id/invitee_id/status constraints, please check manually';
    END IF;
END $$;

-- Add a simpler unique constraint for active invitations only
DO $$
BEGIN
    -- Drop existing index if it exists
    DROP INDEX IF EXISTS idx_group_invitations_unique_pending;
    
    -- Create new unique index for pending invitations only
    CREATE UNIQUE INDEX idx_group_invitations_unique_pending 
    ON public.group_invitations (group_id, invitee_id) 
    WHERE status = 'pending';
    
    RAISE NOTICE 'Created unique index: idx_group_invitations_unique_pending';
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Error creating unique index: %', SQLERRM;
END $$;

-- Create other indexes for better performance
CREATE INDEX IF NOT EXISTS idx_group_invitations_invitee_status ON public.group_invitations(invitee_id, status);
CREATE INDEX IF NOT EXISTS idx_group_invitations_group_status ON public.group_invitations(group_id, status);
CREATE INDEX IF NOT EXISTS idx_group_invitations_expires ON public.group_invitations(expires_at);

-- Enable RLS
ALTER TABLE public.group_invitations ENABLE ROW LEVEL SECURITY;

-- Drop existing policies to recreate them safely
DO $$
BEGIN
    DROP POLICY IF EXISTS "Users can view their own invitations" ON public.group_invitations;
    DROP POLICY IF EXISTS "Group admins can create invitations" ON public.group_invitations;
    DROP POLICY IF EXISTS "Invitees can update their invitations" ON public.group_invitations;
    RAISE NOTICE 'Dropped existing RLS policies';
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Some policies may not have existed: %', SQLERRM;
END $$;

-- Create RLS Policies - More permissive for debugging
CREATE POLICY "Users can view their own invitations" ON public.group_invitations
  FOR SELECT
  USING (invitee_id = auth.uid() OR inviter_id = auth.uid());

CREATE POLICY "Group admins can create invitations" ON public.group_invitations
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.group_members 
      WHERE group_id = group_invitations.group_id 
      AND user_id = auth.uid() 
      AND role IN ('admin', 'moderator')  -- Allow moderators too
    )
  );

-- More permissive update policy for invitees
CREATE POLICY "Invitees can update their invitations" ON public.group_invitations
  FOR UPDATE
  USING (invitee_id = auth.uid());  -- Simplified - just check if it's their invitation

-- Grant permissions
GRANT ALL ON public.group_invitations TO authenticated;
GRANT ALL ON public.group_invitations TO service_role;

-- Function to auto-expire old invitations
CREATE OR REPLACE FUNCTION cleanup_expired_invitations()
RETURNS void AS $$
BEGIN
  UPDATE public.group_invitations 
  SET status = 'expired', updated_at = NOW()
  WHERE expires_at < NOW() AND status = 'pending';
  
  RAISE NOTICE 'Cleaned up expired invitations';
END;
$$ LANGUAGE plpgsql;

GRANT EXECUTE ON FUNCTION cleanup_expired_invitations() TO authenticated;
GRANT EXECUTE ON FUNCTION cleanup_expired_invitations() TO service_role;

-- Test function to check if invitation update works
CREATE OR REPLACE FUNCTION test_invitation_update(invitation_id UUID, new_status TEXT)
RETURNS BOOLEAN AS $$
DECLARE
  result INTEGER;
  current_user_id UUID;
BEGIN
  current_user_id := auth.uid();
  
  UPDATE public.group_invitations 
  SET status = new_status, updated_at = NOW()
  WHERE id = invitation_id
  AND invitee_id = current_user_id;
  
  GET DIAGNOSTICS result = ROW_COUNT;
  
  IF result > 0 THEN
    RAISE NOTICE 'Successfully updated invitation % to status % for user %', invitation_id, new_status, current_user_id;
    RETURN TRUE;
  ELSE
    RAISE NOTICE 'Failed to update invitation % for user % - no rows affected', invitation_id, current_user_id;
    RETURN FALSE;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION test_invitation_update(UUID, TEXT) TO authenticated;

-- Show current table structure and constraints
DO $$
DECLARE
    constraint_rec RECORD;
    index_rec RECORD;
BEGIN
    RAISE NOTICE '=== Current constraints on group_invitations table ===';
    FOR constraint_rec IN 
        SELECT constraint_name, constraint_type 
        FROM information_schema.table_constraints 
        WHERE table_name = 'group_invitations' 
        AND table_schema = 'public'
    LOOP
        RAISE NOTICE 'Constraint: % (Type: %)', constraint_rec.constraint_name, constraint_rec.constraint_type;
    END LOOP;
    
    RAISE NOTICE '=== Current indexes on group_invitations table ===';
    FOR index_rec IN 
        SELECT indexname 
        FROM pg_indexes 
        WHERE tablename = 'group_invitations' 
        AND schemaname = 'public'
    LOOP
        RAISE NOTICE 'Index: %', index_rec.indexname;
    END LOOP;
END $$;

COMMIT;

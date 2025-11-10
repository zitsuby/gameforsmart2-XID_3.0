-- Script 33: Fix group invitations table and permissions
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

-- Remove the problematic unique constraint that might cause issues
-- First drop the constraint, then the index will be automatically dropped
ALTER TABLE public.group_invitations DROP CONSTRAINT IF EXISTS group_invitations_group_id_invitee_id_status_key;

-- Add a simpler unique constraint for active invitations only
CREATE UNIQUE INDEX IF NOT EXISTS idx_group_invitations_unique_pending 
ON public.group_invitations (group_id, invitee_id) 
WHERE status = 'pending';

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_group_invitations_invitee_status ON public.group_invitations(invitee_id, status);
CREATE INDEX IF NOT EXISTS idx_group_invitations_group_status ON public.group_invitations(group_id, status);
CREATE INDEX IF NOT EXISTS idx_group_invitations_expires ON public.group_invitations(expires_at);

-- Enable RLS
ALTER TABLE public.group_invitations ENABLE ROW LEVEL SECURITY;

-- Drop existing policies to recreate them
DROP POLICY IF EXISTS "Users can view their own invitations" ON public.group_invitations;
DROP POLICY IF EXISTS "Group admins can create invitations" ON public.group_invitations;
DROP POLICY IF EXISTS "Invitees can update their invitations" ON public.group_invitations;

-- RLS Policies - More permissive for debugging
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
  USING (invitee_id = auth.uid())
  WITH CHECK (
    invitee_id = auth.uid() 
    AND status IN ('accepted', 'rejected')  -- Only allow these status changes
    AND OLD.status = 'pending'  -- Only allow updates from pending status
  );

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
END;
$$ LANGUAGE plpgsql;

GRANT EXECUTE ON FUNCTION cleanup_expired_invitations() TO authenticated;
GRANT EXECUTE ON FUNCTION cleanup_expired_invitations() TO service_role;

-- Test function to check if invitation update works
CREATE OR REPLACE FUNCTION test_invitation_update(invitation_id UUID, new_status TEXT)
RETURNS BOOLEAN AS $$
DECLARE
  result INTEGER;
BEGIN
  UPDATE public.group_invitations 
  SET status = new_status, updated_at = NOW()
  WHERE id = invitation_id
  AND invitee_id = auth.uid();
  
  GET DIAGNOSTICS result = ROW_COUNT;
  
  IF result > 0 THEN
    RAISE NOTICE 'Successfully updated invitation % to status %', invitation_id, new_status;
    RETURN TRUE;
  ELSE
    RAISE NOTICE 'Failed to update invitation % - no rows affected', invitation_id;
    RETURN FALSE;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION test_invitation_update(UUID, TEXT) TO authenticated;

-- Show current invitations for debugging
DO $$
DECLARE
    invitation_rec RECORD;
BEGIN
    RAISE NOTICE 'Current group_invitations records:';
    FOR invitation_rec IN 
        SELECT id, group_id, inviter_id, invitee_id, status, created_at
        FROM public.group_invitations 
        LIMIT 5
    LOOP
        RAISE NOTICE 'Invitation: % | Group: % | Status: % | Created: %', 
            invitation_rec.id, invitation_rec.group_id, invitation_rec.status, invitation_rec.created_at;
    END LOOP;
END $$;

COMMIT;

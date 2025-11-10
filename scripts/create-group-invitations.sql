-- Script untuk membuat table group_invitations
-- Table ini menyimpan undangan untuk join group yang perlu dikonfirmasi user

-- Create group_invitations table
CREATE TABLE IF NOT EXISTS public.group_invitations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  group_id UUID REFERENCES public.groups(id) ON DELETE CASCADE,
  inviter_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  invitee_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  message TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  expires_at TIMESTAMP WITH TIME ZONE DEFAULT (NOW() + INTERVAL '7 days'),
  
  -- Ensure no duplicate pending invitations
  UNIQUE(group_id, invitee_id, status) DEFERRABLE INITIALLY DEFERRED
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_group_invitations_invitee_status ON public.group_invitations(invitee_id, status);
CREATE INDEX IF NOT EXISTS idx_group_invitations_group_status ON public.group_invitations(group_id, status);
CREATE INDEX IF NOT EXISTS idx_group_invitations_expires ON public.group_invitations(expires_at);

-- Enable RLS
ALTER TABLE public.group_invitations ENABLE ROW LEVEL SECURITY;

-- RLS Policies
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
      AND role = 'admin'
    )
  );

CREATE POLICY "Invitees can update their invitations" ON public.group_invitations
  FOR UPDATE
  USING (invitee_id = auth.uid())
  WITH CHECK (invitee_id = auth.uid());

-- Function to auto-expire old invitations
DROP FUNCTION IF EXISTS cleanup_expired_invitations();
CREATE OR REPLACE FUNCTION cleanup_expired_invitations()
RETURNS void AS $$
BEGIN
  DELETE FROM public.group_invitations 
  WHERE expires_at < NOW() AND status = 'pending';
END;
$$ LANGUAGE plpgsql;

-- Grant permissions
GRANT ALL ON public.group_invitations TO authenticated;
GRANT EXECUTE ON FUNCTION cleanup_expired_invitations() TO authenticated;

-- Insert some test data (optional)
-- INSERT INTO public.group_invitations (group_id, inviter_id, invitee_id, message) VALUES
-- ('group-uuid', 'admin-uuid', 'user-uuid', 'Welcome to our study group!');

-- Create group_pending_members table for group join requests
-- This table handles pending member requests for private groups

-- Create group_pending_members table if it doesn't exist
CREATE TABLE IF NOT EXISTS public.group_pending_members (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    group_id UUID REFERENCES public.groups(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    requested_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    approved_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Ensure one pending request per user per group
    UNIQUE(group_id, user_id)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_group_pending_members_group_id ON public.group_pending_members(group_id);
CREATE INDEX IF NOT EXISTS idx_group_pending_members_user_id ON public.group_pending_members(user_id);
CREATE INDEX IF NOT EXISTS idx_group_pending_members_status ON public.group_pending_members(status);
CREATE INDEX IF NOT EXISTS idx_group_pending_members_requested_at ON public.group_pending_members(requested_at DESC);

-- Enable RLS
ALTER TABLE public.group_pending_members ENABLE ROW LEVEL SECURITY;

-- RLS Policies for group_pending_members

-- Policy: Users can view their own requests and group owners/admins can view requests for their groups
DROP POLICY IF EXISTS "Users can view relevant pending requests" ON public.group_pending_members;
CREATE POLICY "Users can view relevant pending requests" ON public.group_pending_members
    FOR SELECT USING (
        auth.uid() = user_id OR  -- Users can see their own requests
        auth.uid() IN (
            SELECT user_id FROM public.group_members 
            WHERE group_id = group_pending_members.group_id 
            AND role IN ('owner', 'admin')
        )
    );

-- Policy: Users can create their own pending requests
DROP POLICY IF EXISTS "Users can create pending requests" ON public.group_pending_members;
CREATE POLICY "Users can create pending requests" ON public.group_pending_members
    FOR INSERT WITH CHECK (
        auth.uid() = user_id AND
        status = 'pending'
    );

-- Policy: Group owners/admins can update request status
DROP POLICY IF EXISTS "Group admins can update request status" ON public.group_pending_members;
CREATE POLICY "Group admins can update request status" ON public.group_pending_members
    FOR UPDATE USING (
        auth.uid() IN (
            SELECT user_id FROM public.group_members 
            WHERE group_id = group_pending_members.group_id 
            AND role IN ('owner', 'admin')
        )
    );

-- Policy: Users can delete their own requests, admins can delete any requests for their groups
DROP POLICY IF EXISTS "Users and admins can delete requests" ON public.group_pending_members;
CREATE POLICY "Users and admins can delete requests" ON public.group_pending_members
    FOR DELETE USING (
        auth.uid() = user_id OR
        auth.uid() IN (
            SELECT user_id FROM public.group_members 
            WHERE group_id = group_pending_members.group_id 
            AND role IN ('owner', 'admin')
        )
    );

-- Grant permissions
GRANT ALL ON public.group_pending_members TO service_role;
GRANT ALL ON public.group_pending_members TO authenticated;

-- Create trigger for updated_at
CREATE OR REPLACE FUNCTION public.update_group_pending_members_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

DROP TRIGGER IF EXISTS update_group_pending_members_updated_at ON public.group_pending_members;
CREATE TRIGGER update_group_pending_members_updated_at
    BEFORE UPDATE ON public.group_pending_members
    FOR EACH ROW
    EXECUTE FUNCTION public.update_group_pending_members_updated_at();

-- Create function to approve pending member
CREATE OR REPLACE FUNCTION public.approve_pending_member(
    pending_id UUID,
    approver_id UUID DEFAULT auth.uid()
)
RETURNS BOOLEAN AS $$
DECLARE
    pending_record RECORD;
    group_member_count INTEGER;
    group_max_members INTEGER;
BEGIN
    -- Get pending member record
    SELECT * INTO pending_record
    FROM public.group_pending_members
    WHERE id = pending_id AND status = 'pending';
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Pending member request not found or already processed';
    END IF;
    
    -- Check if approver has permission
    IF NOT EXISTS (
        SELECT 1 FROM public.group_members 
        WHERE group_id = pending_record.group_id 
        AND user_id = approver_id 
        AND role IN ('owner', 'admin')
    ) THEN
        RAISE EXCEPTION 'You do not have permission to approve members for this group';
    END IF;
    
    -- Check group capacity
    SELECT 
        COUNT(gm.id),
        g.max_members
    INTO group_member_count, group_max_members
    FROM public.groups g
    LEFT JOIN public.group_members gm ON g.id = gm.group_id
    WHERE g.id = pending_record.group_id
    GROUP BY g.id, g.max_members;
    
    IF group_member_count >= group_max_members THEN
        RAISE EXCEPTION 'Group has reached maximum member capacity';
    END IF;
    
    -- Add user to group_members
    INSERT INTO public.group_members (group_id, user_id, role)
    VALUES (pending_record.group_id, pending_record.user_id, 'member');
    
    -- Update pending request status
    UPDATE public.group_pending_members
    SET 
        status = 'approved',
        approved_by = approver_id,
        approved_at = NOW()
    WHERE id = pending_id;
    
    RETURN TRUE;
EXCEPTION
    WHEN OTHERS THEN
        RAISE EXCEPTION 'Error approving member: %', SQLERRM;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create function to reject pending member
CREATE OR REPLACE FUNCTION public.reject_pending_member(
    pending_id UUID,
    approver_id UUID DEFAULT auth.uid()
)
RETURNS BOOLEAN AS $$
DECLARE
    pending_record RECORD;
BEGIN
    -- Get pending member record
    SELECT * INTO pending_record
    FROM public.group_pending_members
    WHERE id = pending_id AND status = 'pending';
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Pending member request not found or already processed';
    END IF;
    
    -- Check if approver has permission
    IF NOT EXISTS (
        SELECT 1 FROM public.group_members 
        WHERE group_id = pending_record.group_id 
        AND user_id = approver_id 
        AND role IN ('owner', 'admin')
    ) THEN
        RAISE EXCEPTION 'You do not have permission to reject members for this group';
    END IF;
    
    -- Update pending request status
    UPDATE public.group_pending_members
    SET 
        status = 'rejected',
        approved_by = approver_id,
        approved_at = NOW()
    WHERE id = pending_id;
    
    RETURN TRUE;
EXCEPTION
    WHEN OTHERS THEN
        RAISE EXCEPTION 'Error rejecting member: %', SQLERRM;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permissions on functions
GRANT EXECUTE ON FUNCTION public.approve_pending_member(UUID, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.approve_pending_member(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_pending_member(UUID, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.reject_pending_member(UUID, UUID) TO authenticated;

-- Success message
SELECT 'Group pending members table and functions created successfully!' as status;

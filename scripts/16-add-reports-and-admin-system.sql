-- Script to add reports system and admin roles
-- This adds support for user reports, violation tracking, and admin management

-- Add admin role to profiles table
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'user';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_admin BOOLEAN DEFAULT false;

-- Add comments to the columns
COMMENT ON COLUMN public.profiles.role IS 'User role (user, moderator, admin)';
COMMENT ON COLUMN public.profiles.is_admin IS 'Whether user has admin privileges';

-- Create reports table for user complaints and violation reports
CREATE TABLE IF NOT EXISTS public.reports (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  reporter_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  reported_user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  reported_content_type TEXT NOT NULL, -- 'user', 'quiz', 'game_session', 'message'
  reported_content_id UUID, -- ID of the reported content
  report_type TEXT NOT NULL, -- 'harassment', 'inappropriate_content', 'cheating', 'spam', 'other'
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  evidence_url TEXT, -- Optional URL to screenshot or other evidence
  status TEXT DEFAULT 'pending', -- 'pending', 'investigating', 'resolved', 'dismissed'
  admin_notes TEXT,
  resolved_by UUID REFERENCES public.profiles(id),
  resolved_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create violations table to track user violations and sanctions
CREATE TABLE IF NOT EXISTS public.violations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  report_id UUID REFERENCES public.reports(id) ON DELETE SET NULL,
  violation_type TEXT NOT NULL, -- 'warning', 'temporary_ban', 'permanent_ban', 'content_removal'
  reason TEXT NOT NULL,
  description TEXT,
  severity TEXT DEFAULT 'low', -- 'low', 'medium', 'high', 'critical'
  expires_at TIMESTAMP WITH TIME ZONE, -- For temporary bans
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create admin_actions table to track admin activities
CREATE TABLE IF NOT EXISTS public.admin_actions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  admin_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  action_type TEXT NOT NULL, -- 'report_resolved', 'user_banned', 'user_warned', 'content_removed'
  target_user_id UUID REFERENCES public.profiles(id),
  target_content_type TEXT,
  target_content_id UUID,
  description TEXT NOT NULL,
  metadata JSONB, -- Additional data about the action
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create report_categories table for predefined report categories
CREATE TABLE IF NOT EXISTS public.report_categories (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insert default report categories
INSERT INTO public.report_categories (name, description) VALUES
  ('harassment', 'Pelecehan atau intimidasi terhadap pengguna lain'),
  ('inappropriate_content', 'Konten yang tidak pantas atau melanggar aturan'),
  ('cheating', 'Kecurangan dalam permainan atau quiz'),
  ('spam', 'Spam atau konten berulang yang mengganggu'),
  ('hate_speech', 'Ujaran kebencian atau diskriminasi'),
  ('impersonation', 'Menyamar sebagai orang lain'),
  ('copyright', 'Pelanggaran hak cipta'),
  ('other', 'Pelanggaran lainnya')
ON CONFLICT (name) DO NOTHING;

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_reports_reporter_id ON public.reports (reporter_id);
CREATE INDEX IF NOT EXISTS idx_reports_reported_user_id ON public.reports (reported_user_id);
CREATE INDEX IF NOT EXISTS idx_reports_status ON public.reports (status);
CREATE INDEX IF NOT EXISTS idx_reports_report_type ON public.reports (report_type);
CREATE INDEX IF NOT EXISTS idx_reports_created_at ON public.reports (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_violations_user_id ON public.violations (user_id);
CREATE INDEX IF NOT EXISTS idx_violations_report_id ON public.violations (report_id);
CREATE INDEX IF NOT EXISTS idx_violations_violation_type ON public.violations (violation_type);
CREATE INDEX IF NOT EXISTS idx_violations_expires_at ON public.violations (expires_at);

CREATE INDEX IF NOT EXISTS idx_admin_actions_admin_id ON public.admin_actions (admin_id);
CREATE INDEX IF NOT EXISTS idx_admin_actions_target_user_id ON public.admin_actions (target_user_id);
CREATE INDEX IF NOT EXISTS idx_admin_actions_action_type ON public.admin_actions (action_type);
CREATE INDEX IF NOT EXISTS idx_admin_actions_created_at ON public.admin_actions (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles (role);
CREATE INDEX IF NOT EXISTS idx_profiles_is_admin ON public.profiles (is_admin);

-- Enable Row Level Security (RLS)
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.violations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_categories ENABLE ROW LEVEL SECURITY;

-- RLS Policies for reports table
CREATE POLICY "Users can view their own reports" ON public.reports
  FOR SELECT USING (reporter_id = auth.uid());

CREATE POLICY "Users can create reports" ON public.reports
  FOR INSERT WITH CHECK (reporter_id = auth.uid());

CREATE POLICY "Admins can view all reports" ON public.reports
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() AND (is_admin = true OR role IN ('admin', 'moderator'))
    )
  );

-- RLS Policies for violations table
CREATE POLICY "Users can view their own violations" ON public.violations
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Admins can manage violations" ON public.violations
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() AND (is_admin = true OR role IN ('admin', 'moderator'))
    )
  );

-- RLS Policies for admin_actions table
CREATE POLICY "Admins can view admin actions" ON public.admin_actions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() AND (is_admin = true OR role IN ('admin', 'moderator'))
    )
  );

CREATE POLICY "Admins can create admin actions" ON public.admin_actions
  FOR INSERT WITH CHECK (
    admin_id = auth.uid() AND 
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() AND (is_admin = true OR role IN ('admin', 'moderator'))
    )
  );

-- RLS Policies for report_categories table
CREATE POLICY "Anyone can view report categories" ON public.report_categories
  FOR SELECT USING (is_active = true);

CREATE POLICY "Admins can manage report categories" ON public.report_categories
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() AND (is_admin = true OR role = 'admin')
    )
  );

-- Grant permissions
GRANT ALL ON public.reports TO service_role;
GRANT ALL ON public.violations TO service_role;
GRANT ALL ON public.admin_actions TO service_role;
GRANT ALL ON public.report_categories TO service_role;

-- Create functions for admin operations

-- Function to check if user is admin
CREATE OR REPLACE FUNCTION public.is_admin(user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = user_id AND (is_admin = true OR role IN ('admin', 'moderator'))
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get user violation history
CREATE OR REPLACE FUNCTION public.get_user_violations(target_user_id UUID)
RETURNS TABLE (
  id UUID,
  violation_type TEXT,
  reason TEXT,
  description TEXT,
  severity TEXT,
  expires_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE,
  is_active BOOLEAN
) AS $$
BEGIN
  -- Check if caller is admin
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Access denied. Admin privileges required.';
  END IF;

  RETURN QUERY
  SELECT 
    v.id,
    v.violation_type,
    v.reason,
    v.description,
    v.severity,
    v.expires_at,
    v.created_at,
    CASE 
      WHEN v.expires_at IS NULL THEN true
      WHEN v.expires_at > NOW() THEN true
      ELSE false
    END as is_active
  FROM public.violations v
  WHERE v.user_id = target_user_id
  ORDER BY v.created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get pending reports count
CREATE OR REPLACE FUNCTION public.get_pending_reports_count()
RETURNS INTEGER AS $$
BEGIN
  -- Check if caller is admin
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Access denied. Admin privileges required.';
  END IF;

  RETURN (
    SELECT COUNT(*)::INTEGER 
    FROM public.reports 
    WHERE status = 'pending'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to resolve report
CREATE OR REPLACE FUNCTION public.resolve_report(
  report_id UUID,
  new_status TEXT,
  admin_notes_param TEXT DEFAULT NULL,
  create_violation BOOLEAN DEFAULT false,
  violation_type_param TEXT DEFAULT NULL,
  violation_reason TEXT DEFAULT NULL,
  violation_severity TEXT DEFAULT 'low'
)
RETURNS BOOLEAN AS $$
DECLARE
  report_record public.reports%ROWTYPE;
BEGIN
  -- Check if caller is admin
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Access denied. Admin privileges required.';
  END IF;

  -- Get report details
  SELECT * INTO report_record FROM public.reports WHERE id = report_id;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Report not found.';
  END IF;

  -- Update report status
  UPDATE public.reports 
  SET 
    status = new_status,
    admin_notes = admin_notes_param,
    resolved_by = auth.uid(),
    resolved_at = NOW(),
    updated_at = NOW()
  WHERE id = report_id;

  -- Create violation if requested
  IF create_violation AND report_record.reported_user_id IS NOT NULL THEN
    INSERT INTO public.violations (
      user_id,
      report_id,
      violation_type,
      reason,
      description,
      severity,
      created_by
    ) VALUES (
      report_record.reported_user_id,
      report_id,
      violation_type_param,
      violation_reason,
      admin_notes_param,
      violation_severity,
      auth.uid()
    );
  END IF;

  -- Log admin action
  INSERT INTO public.admin_actions (
    admin_id,
    action_type,
    target_user_id,
    target_content_type,
    target_content_id,
    description,
    metadata
  ) VALUES (
    auth.uid(),
    'report_resolved',
    report_record.reported_user_id,
    'report',
    report_id,
    'Resolved report: ' || report_record.title,
    jsonb_build_object(
      'report_id', report_id,
      'status', new_status,
      'created_violation', create_violation
    )
  );

  RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permissions on functions
GRANT EXECUTE ON FUNCTION public.is_admin(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_user_violations(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_pending_reports_count() TO service_role;
GRANT EXECUTE ON FUNCTION public.resolve_report(UUID, TEXT, TEXT, BOOLEAN, TEXT, TEXT, TEXT) TO service_role;

COMMIT;

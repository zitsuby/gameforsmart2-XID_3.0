-- Script 26: Fix reports table and RLS policies issues
-- This fixes issues with report creation and RLS policies

-- Fix the missing violations table id column (from script 16)
ALTER TABLE public.violations ADD COLUMN IF NOT EXISTS id UUID DEFAULT gen_random_uuid() PRIMARY KEY;

-- Fix the missing admin_id column in admin_actions insert (already fixed in script 25, but ensure it's correct)
-- This was the main issue causing "Failed to resolve report" error

-- Fix the report_categories policy that was missing FOR clause
DROP POLICY IF EXISTS "Admins can manage report categories" ON public.report_categories;
CREATE POLICY "Admins can manage report categories" ON public.report_categories
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() AND (is_admin = true OR role = 'admin')
    )
  );

-- Fix the reported_user_id foreign key constraint to allow NULL values
-- This allows reporting content that doesn't belong to a specific user
ALTER TABLE public.reports ALTER COLUMN reported_user_id DROP NOT NULL;

-- Recreate the foreign key constraint with proper NULL handling
ALTER TABLE public.reports DROP CONSTRAINT IF EXISTS reports_reported_user_id_fkey;
ALTER TABLE public.reports ADD CONSTRAINT reports_reported_user_id_fkey 
FOREIGN KEY (reported_user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

-- Add policy to allow users to create reports even if reported_user_id is NULL
DROP POLICY IF EXISTS "Users can create reports" ON public.reports;
CREATE POLICY "Users can create reports" ON public.reports
  FOR INSERT WITH CHECK (reporter_id = auth.uid());

-- Ensure the service role has proper permissions for API calls
GRANT ALL ON public.reports TO service_role;
GRANT ALL ON public.violations TO service_role;
GRANT ALL ON public.admin_actions TO service_role;
GRANT ALL ON public.report_categories TO service_role;

-- Grant usage on sequences
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- Ensure auth schema access for RLS policies
GRANT USAGE ON SCHEMA auth TO service_role;

-- Create a function to safely create reports from API
CREATE OR REPLACE FUNCTION public.create_report(
  reporter_id_param UUID,
  reported_content_type_param TEXT,
  report_type_param TEXT,
  title_param TEXT,
  description_param TEXT,
  reported_user_id_param UUID DEFAULT NULL,
  reported_content_id_param UUID DEFAULT NULL,
  evidence_url_param TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  new_report_id UUID;
BEGIN
  -- Validate inputs
  IF reporter_id_param IS NULL OR 
     reported_content_type_param IS NULL OR 
     report_type_param IS NULL OR 
     title_param IS NULL OR 
     description_param IS NULL THEN
    RAISE EXCEPTION 'Required parameters cannot be NULL';
  END IF;

  -- Insert the report
  INSERT INTO public.reports (
    reporter_id,
    reported_user_id,
    reported_content_type,
    reported_content_id,
    report_type,
    title,
    description,
    evidence_url,
    status
  ) VALUES (
    reporter_id_param,
    reported_user_id_param,
    reported_content_type_param,
    reported_content_id_param,
    report_type_param,
    trim(title_param),
    trim(description_param),
    NULLIF(trim(evidence_url_param), ''),
    'pending'
  ) RETURNING id INTO new_report_id;

  RETURN new_report_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission on the function
GRANT EXECUTE ON FUNCTION public.create_report(UUID, TEXT, TEXT, TEXT, TEXT, UUID, UUID, TEXT) TO service_role;

COMMIT;

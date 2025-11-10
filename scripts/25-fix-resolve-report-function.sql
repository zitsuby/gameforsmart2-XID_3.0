-- Script 25: Fix resolve_report function
-- This fixes the missing admin_id column in the admin_actions insert statement

-- Drop and recreate the resolve_report function with the fix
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

  -- Log admin action (FIXED: Added admin_id column name)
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

-- Grant execute permissions on the function
GRANT EXECUTE ON FUNCTION public.resolve_report(UUID, TEXT, TEXT, BOOLEAN, TEXT, TEXT, TEXT) TO service_role;

COMMIT;

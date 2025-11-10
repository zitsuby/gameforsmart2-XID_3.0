-- Script 18: Menambah kolom tracking status user untuk dashboard admin
-- Melengkapi sistem admin yang sudah ada di script 16-add-reports-and-admin-system.sql
-- File ini menambah kolom tambahan untuk tracking user status yang lebih detail

-- Menambahkan kolom-kolom baru ke tabel profiles untuk tracking user status
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_banned BOOLEAN DEFAULT FALSE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_suspended BOOLEAN DEFAULT FALSE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS warnings_count INTEGER DEFAULT 0;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS threat_level TEXT DEFAULT 'Low' CHECK (threat_level IN ('Low', 'Medium', 'High', 'Critical'));
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS banned_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS banned_reason TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS banned_by UUID REFERENCES public.profiles(id);
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS suspended_reason TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS suspended_by UUID REFERENCES public.profiles(id);
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_active TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- Menambahkan kolom tambahan ke admin_actions untuk kompatibilitas dengan dashboard baru
ALTER TABLE public.admin_actions ADD COLUMN IF NOT EXISTS target_username TEXT;
ALTER TABLE public.admin_actions ADD COLUMN IF NOT EXISTS reason TEXT;

-- Index tambahan untuk performa yang lebih baik
CREATE INDEX IF NOT EXISTS idx_profiles_is_banned ON public.profiles(is_banned);
CREATE INDEX IF NOT EXISTS idx_profiles_is_suspended ON public.profiles(is_suspended);
CREATE INDEX IF NOT EXISTS idx_profiles_warnings_count ON public.profiles(warnings_count);
CREATE INDEX IF NOT EXISTS idx_profiles_threat_level ON public.profiles(threat_level);
CREATE INDEX IF NOT EXISTS idx_profiles_last_active ON public.profiles(last_active);

-- Function untuk auto-update last_active timestamp
CREATE OR REPLACE FUNCTION public.update_last_active()
RETURNS TRIGGER AS $$
BEGIN
  NEW.last_active = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger untuk update last_active saat user login atau aktivitas
DROP TRIGGER IF EXISTS update_user_last_active ON public.profiles;
CREATE TRIGGER update_user_last_active
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  WHEN (OLD.last_active IS DISTINCT FROM NEW.last_active)
  EXECUTE FUNCTION public.update_last_active();

-- Grant permissions untuk function
GRANT EXECUTE ON FUNCTION public.update_last_active() TO service_role;

-- Function untuk banned user (admin action)
CREATE OR REPLACE FUNCTION public.ban_user(
  target_user_id UUID,
  ban_reason TEXT,
  admin_user_id UUID DEFAULT auth.uid()
)
RETURNS BOOLEAN AS $$
BEGIN
  -- Check if caller is admin
  IF NOT public.is_admin(admin_user_id) THEN
    RAISE EXCEPTION 'Access denied. Admin privileges required.';
  END IF;

  -- Update user status
  UPDATE public.profiles 
  SET 
    is_banned = true,
    is_suspended = false,
    banned_at = NOW(),
    banned_reason = ban_reason,
    banned_by = admin_user_id
  WHERE id = target_user_id;

  RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function untuk suspend user (admin action)
CREATE OR REPLACE FUNCTION public.suspend_user(
  target_user_id UUID,
  suspend_reason TEXT,
  admin_user_id UUID DEFAULT auth.uid()
)
RETURNS BOOLEAN AS $$
BEGIN
  -- Check if caller is admin
  IF NOT public.is_admin(admin_user_id) THEN
    RAISE EXCEPTION 'Access denied. Admin privileges required.';
  END IF;

  -- Update user status
  UPDATE public.profiles 
  SET 
    is_suspended = true,
    is_banned = false,
    suspended_at = NOW(),
    suspended_reason = suspend_reason,
    suspended_by = admin_user_id
  WHERE id = target_user_id;

  RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function untuk warning user (admin action)
CREATE OR REPLACE FUNCTION public.warn_user(
  target_user_id UUID,
  warn_reason TEXT,
  admin_user_id UUID DEFAULT auth.uid()
)
RETURNS BOOLEAN AS $$
DECLARE
  current_warnings INTEGER;
  new_threat_level TEXT;
BEGIN
  -- Check if caller is admin
  IF NOT public.is_admin(admin_user_id) THEN
    RAISE EXCEPTION 'Access denied. Admin privileges required.';
  END IF;

  -- Get current warnings count
  SELECT warnings_count INTO current_warnings 
  FROM public.profiles 
  WHERE id = target_user_id;

  -- Calculate new threat level
  new_threat_level := CASE 
    WHEN current_warnings + 1 >= 3 THEN 'High'
    WHEN current_warnings + 1 >= 2 THEN 'Medium'
    ELSE 'Low'
  END;

  -- Update user warnings
  UPDATE public.profiles 
  SET 
    warnings_count = warnings_count + 1,
    threat_level = new_threat_level
  WHERE id = target_user_id;

  RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant permissions untuk functions
GRANT EXECUTE ON FUNCTION public.ban_user(UUID, TEXT, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.suspend_user(UUID, TEXT, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.warn_user(UUID, TEXT, UUID) TO service_role;

-- Catatan: RLS dan policies sudah didefinisikan di script 16-add-reports-and-admin-system.sql
-- Script ini hanya menambah kolom, index, dan functions yang belum ada

COMMIT;

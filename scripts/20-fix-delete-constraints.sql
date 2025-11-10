-- Script 20: Memperbaiki foreign key constraints untuk mendukung user deletion
-- Mengubah constraint agar admin_actions dan tabel terkait tidak mencegah penghapusan user

-- Drop existing foreign key constraints yang bermasalah
ALTER TABLE public.admin_actions DROP CONSTRAINT IF EXISTS admin_actions_target_user_id_fkey;
ALTER TABLE public.violations DROP CONSTRAINT IF EXISTS violations_user_id_fkey;
ALTER TABLE public.violations DROP CONSTRAINT IF EXISTS violations_created_by_fkey;

-- Menambahkan kembali constraint dengan ON DELETE SET NULL untuk target_user_id
-- Ini memungkinkan admin_actions tetap ada setelah user dihapus, tapi target_user_id jadi NULL
ALTER TABLE public.admin_actions 
ADD CONSTRAINT admin_actions_target_user_id_fkey 
FOREIGN KEY (target_user_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- Untuk violations, kita gunakan CASCADE karena violation tidak relevan tanpa user
ALTER TABLE public.violations 
ADD CONSTRAINT violations_user_id_fkey 
FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

-- Untuk created_by di violations, gunakan SET NULL
ALTER TABLE public.violations 
ADD CONSTRAINT violations_created_by_fkey 
FOREIGN KEY (created_by) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- Juga perbaiki constraints di user_notifications jika ada
ALTER TABLE public.user_notifications DROP CONSTRAINT IF EXISTS user_notifications_user_id_fkey;
ALTER TABLE public.user_notifications 
ADD CONSTRAINT user_notifications_user_id_fkey 
FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

-- Tambahkan constraint untuk banned_by dan suspended_by dengan SET NULL
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_banned_by_fkey;
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_suspended_by_fkey;

ALTER TABLE public.profiles 
ADD CONSTRAINT profiles_banned_by_fkey 
FOREIGN KEY (banned_by) REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE public.profiles 
ADD CONSTRAINT profiles_suspended_by_fkey 
FOREIGN KEY (suspended_by) REFERENCES public.profiles(id) ON DELETE SET NULL;

-- Membuat function untuk cleanup data sebelum delete user
CREATE OR REPLACE FUNCTION public.cleanup_user_data_before_delete()
RETURNS TRIGGER AS $$
BEGIN
  -- Update admin_actions yang mereferensi user sebagai admin_id
  -- Set ke null agar record tetap ada tapi tidak mereferensi user yang dihapus
  UPDATE public.admin_actions 
  SET admin_id = NULL 
  WHERE admin_id = OLD.id;

  -- Update semua referensi ke user sebagai banned_by atau suspended_by
  UPDATE public.profiles 
  SET banned_by = NULL 
  WHERE banned_by = OLD.id;

  UPDATE public.profiles 
  SET suspended_by = NULL 
  WHERE suspended_by = OLD.id;

  -- Log admin action untuk penghapusan user
  INSERT INTO public.admin_actions (
    admin_id,
    action_type,
    target_user_id,
    target_content_type,
    description,
    target_username,
    reason
  ) VALUES (
    NULL, -- admin_id akan di-set oleh aplikasi jika tersedia
    'user_deleted',
    OLD.id,
    'user',
    'User account deleted: ' || COALESCE(OLD.username, OLD.email),
    OLD.username,
    'Account deletion by admin'
  );

  RETURN OLD;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger untuk cleanup sebelum delete
DROP TRIGGER IF EXISTS trigger_cleanup_user_data ON public.profiles;
CREATE TRIGGER trigger_cleanup_user_data
  BEFORE DELETE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.cleanup_user_data_before_delete();

-- Buat function untuk safely delete user yang menangani semua dependencies
CREATE OR REPLACE FUNCTION public.safe_delete_user(target_user_id UUID, admin_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN AS $$
DECLARE
  user_record RECORD;
BEGIN
  -- Check if caller is admin
  IF NOT public.is_admin(admin_user_id) THEN
    RAISE EXCEPTION 'Access denied. Only admins can delete users.';
  END IF;

  -- Get user record
  SELECT * INTO user_record FROM public.profiles WHERE id = target_user_id;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found.';
  END IF;

  -- Log the deletion action with proper admin_id
  INSERT INTO public.admin_actions (
    admin_id,
    action_type,
    target_user_id,
    target_content_type,
    description,
    target_username,
    reason
  ) VALUES (
    admin_user_id,
    'user_delete',
    target_user_id,
    'user',
    'User account will be deleted: ' || COALESCE(user_record.username, user_record.email),
    user_record.username,
    'Account deletion by admin'
  );

  -- Delete the user (triggers will handle cleanup)
  DELETE FROM public.profiles WHERE id = target_user_id;
  
  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant permissions
GRANT EXECUTE ON FUNCTION public.cleanup_user_data_before_delete() TO service_role;
GRANT EXECUTE ON FUNCTION public.safe_delete_user(UUID, UUID) TO service_role;

COMMIT;

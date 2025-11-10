-- ============================================================================
-- FIX LENGKAP: Untuk Supabase Support / Admin
-- Tanggal: 24 Oktober 2025
-- Masalah: Trigger referensi tabel yang tidak ada (users_profile)
-- Solusi: Hapus trigger lama, buat ulang dengan tabel yang benar
-- ============================================================================

-- CATATAN: File ini butuh SUPERUSER / POSTGRES role
-- Jika Anda tidak punya akses, kirim file ini ke Supabase Support
-- Support Email: support@supabase.com
-- Subject: "Need to fix trigger on auth.users table"

-- ============================================================================
-- STEP 1: Hapus trigger yang rusak
-- ============================================================================
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users CASCADE;

-- STEP 2: Hapus function yang rusak
-- ============================================================================
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;

-- STEP 3: Buat function baru dengan referensi tabel yang BENAR
-- ============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
    INSERT INTO public.profiles (
        auth_user_id,
        username,
        email,
        fullname,
        avatar_url,
        created_at
    )
    VALUES (
        NEW.id,
        COALESCE(
            NEW.raw_user_meta_data->>'preferred_username',
            NEW.raw_user_meta_data->>'user_name',
            NEW.raw_user_meta_data->>'full_name',
            NEW.raw_user_meta_data->>'name',
            SPLIT_PART(NEW.email, '@', 1),
            'user_' || substring(NEW.id::text, 1, 8)
        ),
        NEW.email,
        COALESCE(
            NEW.raw_user_meta_data->>'full_name',
            NEW.raw_user_meta_data->>'name',
            SPLIT_PART(NEW.email, '@', 1)
        ),
        NEW.raw_user_meta_data->>'avatar_url',
        NOW()
    )
    ON CONFLICT (auth_user_id) DO NOTHING;
    
    RETURN NEW;
EXCEPTION
    WHEN OTHERS THEN
        RAISE WARNING 'Error in handle_new_user trigger: %', SQLERRM;
        RETURN NEW;
END;
$$;

-- STEP 4: Buat trigger baru
-- ============================================================================
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();

-- STEP 5: Verifikasi
-- ============================================================================
SELECT 
    t.tgname AS trigger_name,
    pg_get_triggerdef(t.oid) AS trigger_definition
FROM pg_trigger t
JOIN pg_class c ON t.tgrelid = c.oid
JOIN pg_namespace n ON c.relnamespace = n.oid
WHERE n.nspname = 'auth' 
  AND c.relname = 'users'
  AND t.tgname = 'on_auth_user_created'
  AND t.tgisinternal = false;

-- ============================================================================
-- UNTUK SUPABASE SUPPORT:
-- ============================================================================
-- Project: gameforsmart
-- Issue: Database trigger references non-existent table 'users_profile'
-- Impact: Users cannot register (error: "Database error saving new user")
-- Solution: This SQL fixes the trigger to reference correct table 'profiles'
-- ============================================================================


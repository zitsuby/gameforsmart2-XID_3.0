-- ============================================================================
-- FIX: Database error saving new user
-- Tanggal: 24 Oktober 2025
-- Masalah: Trigger referensi tabel yang tidak ada (users_profile)
-- Solusi: Hapus trigger lama, buat ulang dengan tabel yang benar (profiles)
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
    -- Insert ke tabel PROFILES (bukan users_profile!)
    -- Gunakan ON CONFLICT untuk menghindari error jika profile sudah ada
    INSERT INTO public.profiles (
        auth_user_id,
        username,
        email,
        fullname,
        avatar_url,
        created_at
    )
    VALUES (
        NEW.id,  -- auth.users.id (UUID)
        -- Generate username dari metadata atau email
        COALESCE(
            NEW.raw_user_meta_data->>'preferred_username',
            NEW.raw_user_meta_data->>'user_name',
            NEW.raw_user_meta_data->>'full_name',
            NEW.raw_user_meta_data->>'name',
            SPLIT_PART(NEW.email, '@', 1),
            'user_' || substring(NEW.id::text, 1, 8)
        ),
        -- Email
        NEW.email,
        -- Full name dari metadata
        COALESCE(
            NEW.raw_user_meta_data->>'full_name',
            NEW.raw_user_meta_data->>'name',
            SPLIT_PART(NEW.email, '@', 1)
        ),
        -- Avatar URL dari metadata (Google/OAuth)
        NEW.raw_user_meta_data->>'avatar_url',
        -- Timestamp
        NOW()
    )
    ON CONFLICT (auth_user_id) DO NOTHING;  -- Jika sudah ada, skip (tidak error)
    
    RETURN NEW;
EXCEPTION
    WHEN OTHERS THEN
        -- Log error tapi tetap return NEW agar registrasi tidak gagal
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

-- STEP 5: Tambahkan komentar untuk dokumentasi
-- ============================================================================
COMMENT ON FUNCTION public.handle_new_user() IS 
'Automatically creates a profile in public.profiles when a new user registers via auth.users. 
Fixed on 2025-10-24 to reference correct table name (profiles instead of users_profile).
Includes error handling to prevent registration failure if profile creation fails.';

COMMENT ON TRIGGER on_auth_user_created ON auth.users IS 
'Triggers automatic profile creation on user registration. Uses ON CONFLICT to handle cases where frontend also creates profile.';

-- ============================================================================
-- VERIFIKASI: Jalankan query ini untuk memastikan fix berhasil
-- ============================================================================

-- Cek apakah trigger sudah dibuat dengan benar
SELECT 
    t.tgname AS trigger_name,
    t.tgenabled AS is_enabled,
    pg_get_triggerdef(t.oid) AS trigger_definition
FROM pg_trigger t
JOIN pg_class c ON t.tgrelid = c.oid
JOIN pg_namespace n ON c.relnamespace = n.oid
WHERE n.nspname = 'auth' 
  AND c.relname = 'users'
  AND t.tgname = 'on_auth_user_created'
  AND t.tgisinternal = false;

-- Cek apakah function referensi ke 'profiles' (bukan 'users_profile')
SELECT 
    p.proname AS function_name,
    CASE 
        WHEN pg_get_functiondef(p.oid) LIKE '%public.profiles%' THEN '✅ BENAR - referensi profiles'
        WHEN pg_get_functiondef(p.oid) LIKE '%users_profile%' THEN '❌ SALAH - masih referensi users_profile'
        ELSE '⚠️ TIDAK JELAS'
    END AS status
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE p.proname = 'handle_new_user'
  AND n.nspname = 'public';

-- ============================================================================
-- HASIL YANG DIHARAPKAN:
-- ============================================================================
-- 1. Trigger 'on_auth_user_created' harus ada dengan status enabled
-- 2. Function harus referensi 'public.profiles' (✅ BENAR)
-- 3. Tidak boleh ada referensi 'users_profile'
-- ============================================================================

-- ============================================================================
-- TESTING: Uncomment untuk test (OPTIONAL)
-- ============================================================================

-- Test 1: Cek struktur tabel profiles
-- SELECT column_name, data_type, is_nullable
-- FROM information_schema.columns
-- WHERE table_schema = 'public'
--   AND table_name = 'profiles'
-- ORDER BY ordinal_position;

-- Test 2: Cek apakah ada profile yang baru dibuat
-- SELECT id, auth_user_id, username, email, fullname, created_at
-- FROM public.profiles
-- ORDER BY created_at DESC
-- LIMIT 5;

-- ============================================================================
-- CATATAN PENTING:
-- ============================================================================
-- 1. File ini AMAN untuk dijalankan multiple times (idempotent)
-- 2. Menggunakan ON CONFLICT untuk menghindari duplicate errors
-- 3. Error handling memastikan registrasi tetap berhasil meski profile creation gagal
-- 4. Frontend code (sudah di-fix) juga bisa create profile sebagai backup
-- ============================================================================


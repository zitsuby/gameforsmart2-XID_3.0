-- ============================================================================
-- FIX SIMPLE: Hapus Trigger Rusak (Tidak Perlu Permission Tinggi)
-- Tanggal: 24 Oktober 2025
-- Masalah: Trigger referensi tabel yang tidak ada (users_profile)
-- Solusi: HAPUS trigger, biar frontend yang handle (sudah di-fix)
-- ============================================================================

-- CATATAN: File ini HANYA HAPUS trigger, tidak membuat ulang
-- Frontend code (sudah di-fix) akan handle pembuatan profile
-- Ini lebih aman dan tidak butuh permission tinggi

-- ============================================================================
-- STEP 1: Hapus function yang rusak
-- ============================================================================

DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;

-- ============================================================================
-- VERIFIKASI: Cek apakah sudah terhapus
-- ============================================================================

-- Cek function sudah hilang (harus 0 rows)
SELECT 
    p.proname AS function_name,
    n.nspname AS schema_name
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE p.proname = 'handle_new_user'
  AND n.nspname = 'public';

-- Cek trigger sudah hilang (harus 0 rows)
SELECT 
    t.tgname AS trigger_name,
    c.relname AS table_name
FROM pg_trigger t
JOIN pg_class c ON t.tgrelid = c.oid
JOIN pg_namespace n ON c.relnamespace = n.oid
WHERE n.nspname = 'auth' 
  AND c.relname = 'users'
  AND t.tgname = 'on_auth_user_created'
  AND t.tgisinternal = false;

-- ============================================================================
-- HASIL YANG DIHARAPKAN:
-- ============================================================================
-- KEDUA query di atas harus return: "0 rows"
-- Artinya: function dan trigger sudah terhapus!
-- ============================================================================

-- ============================================================================
-- CATATAN PENTING:
-- ============================================================================
-- 1. Setelah ini, FRONTEND yang akan create profile (sudah di-fix)
-- 2. File ini AMAN, tidak perlu permission tinggi
-- 3. Registrasi akan langsung berfungsi!
-- ============================================================================


-- Script untuk mengatasi konflik function cleanup_expired_invitations
-- Jalankan script ini jika masih ada error tentang function yang sudah ada

-- Drop existing function dengan semua kemungkinan signature
DROP FUNCTION IF EXISTS cleanup_expired_invitations();
DROP FUNCTION IF EXISTS cleanup_expired_invitations() CASCADE;

-- Hapus function dengan parameter apapun jika ada
DO $$ 
BEGIN
    -- Try to drop function with any possible signatures
    BEGIN
        EXECUTE 'DROP FUNCTION IF EXISTS cleanup_expired_invitations() CASCADE';
    EXCEPTION WHEN OTHERS THEN
        -- Ignore errors if function doesn't exist
        NULL;
    END;
    
    BEGIN
        EXECUTE 'DROP FUNCTION IF EXISTS public.cleanup_expired_invitations() CASCADE';
    EXCEPTION WHEN OTHERS THEN
        -- Ignore errors if function doesn't exist
        NULL;
    END;
END $$;

-- Sekarang buat function yang baru
CREATE OR REPLACE FUNCTION cleanup_expired_invitations()
RETURNS void AS $$
BEGIN
  DELETE FROM public.group_invitations 
  WHERE expires_at < NOW() AND status = 'pending';
END;
$$ LANGUAGE plpgsql;

-- Grant permissions
GRANT EXECUTE ON FUNCTION cleanup_expired_invitations() TO authenticated;





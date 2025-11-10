-- Script Sederhana untuk Setup Storage Bucket
-- Jalankan script ini di Supabase SQL Editor

-- 1. Buat bucket quiz_images (gunakan format sederhana)
INSERT INTO storage.buckets (id, name, public)
VALUES ('quiz_images', 'Quiz Images', true)
ON CONFLICT (id) DO NOTHING;

-- 2. Enable RLS jika belum aktif
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_tables 
        WHERE tablename = 'objects' 
        AND schemaname = 'storage'
    ) THEN
        RAISE NOTICE 'Storage objects table not found';
    ELSE
        ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    END IF;
END $$;

-- 3. Buat policies (dengan pengecekan untuk menghindari error)
DO $$
BEGIN
    -- Drop existing policies if they exist
    DROP POLICY IF EXISTS "Authenticated users can upload images" ON storage.objects;
    DROP POLICY IF EXISTS "Images are publicly accessible" ON storage.objects;
    DROP POLICY IF EXISTS "Users can update their own images" ON storage.objects;
    DROP POLICY IF EXISTS "Users can delete their own images" ON storage.objects;
    
    -- Create new policies
    CREATE POLICY "Authenticated users can upload images" ON storage.objects
    FOR INSERT TO authenticated WITH CHECK (bucket_id = 'quiz_images');
    
    CREATE POLICY "Images are publicly accessible" ON storage.objects
    FOR SELECT TO public USING (bucket_id = 'quiz_images');
    
    CREATE POLICY "Users can update their own images" ON storage.objects
    FOR UPDATE TO authenticated USING (bucket_id = 'quiz_images' AND auth.uid() = owner);
    
    CREATE POLICY "Users can delete their own images" ON storage.objects
    FOR DELETE TO authenticated USING (bucket_id = 'quiz_images' AND auth.uid() = owner);
    
    RAISE NOTICE 'Storage policies created successfully';
    
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Error creating policies: %', SQLERRM;
END $$;

-- 4. Verifikasi setup
SELECT 
    'Bucket created: ' || CASE WHEN EXISTS(SELECT 1 FROM storage.buckets WHERE id = 'quiz_images') THEN 'YES' ELSE 'NO' END as bucket_status;

SELECT 
    'Policies count: ' || COUNT(*)::text 
FROM pg_policies 
WHERE tablename = 'objects' AND schemaname = 'storage' AND policyname LIKE '%quiz_images%' OR policyname LIKE '%images%';
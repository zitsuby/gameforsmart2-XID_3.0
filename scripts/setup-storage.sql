    -- Setup Storage Bucket dan Policies untuk Upload Gambar
    -- Jalankan script ini di Supabase SQL Editor

    -- 1. Buat bucket quiz_images jika belum ada
    -- Gunakan format yang kompatibel dengan Supabase
    INSERT INTO storage.buckets (id, name, public)
    VALUES ('quiz_images', 'Quiz Images', true)
    ON CONFLICT (id) DO NOTHING;

    -- 2. Enable RLS pada storage.objects jika belum aktif
    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

    -- 3. Hapus policies yang mungkin sudah ada (untuk mencegah konflik)
    DROP POLICY IF EXISTS "Authenticated users can upload images" ON storage.objects;
    DROP POLICY IF EXISTS "Images are publicly accessible" ON storage.objects;
    DROP POLICY IF EXISTS "Users can update their own images" ON storage.objects;
    DROP POLICY IF EXISTS "Users can delete their own images" ON storage.objects;

    -- 4. Buat policies untuk akses storage
    -- Policy untuk authenticated users bisa upload
    CREATE POLICY "Authenticated users can upload images" ON storage.objects
    FOR INSERT TO authenticated WITH CHECK (
    bucket_id = 'quiz_images'
    );

    -- Policy untuk public bisa melihat gambar
    CREATE POLICY "Images are publicly accessible" ON storage.objects
    FOR SELECT TO public USING (
    bucket_id = 'quiz_images'
    );

    -- Policy untuk users bisa update gambar mereka sendiri
    CREATE POLICY "Users can update their own images" ON storage.objects
    FOR UPDATE TO authenticated USING (
    bucket_id = 'quiz_images' AND (auth.uid() = owner)
    );

    -- Policy untuk users bisa delete gambar mereka sendiri  
    CREATE POLICY "Users can delete their own images" ON storage.objects
    FOR DELETE TO authenticated USING (
    bucket_id = 'quiz_images' AND (auth.uid() = owner)
    );

    -- 5. Verifikasi bucket sudah dibuat
    SELECT * FROM storage.buckets WHERE id = 'quiz_images';
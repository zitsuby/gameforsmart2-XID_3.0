-- ===================================
-- IMAGE SUPPORT FOR JSONB OPTIMIZED SCHEMA
-- ===================================
-- FIXED VERSION: Compatible with JSONB schema (no separate questions/answers tables)
-- This script only creates storage buckets since image_url fields are already part of JSONB structure

-- NOTE: In the JSONB optimized schema, image support is built-in:
-- - Quiz images: stored in quizzes.image_url and quizzes.cover_image
-- - Question images: stored in quizzes.questions JSONB -> question.image_url
-- - Answer images: stored in quizzes.questions JSONB -> question.answers[].image_url  
-- - Profile images: stored in profiles.avatar_url
-- - Group images: stored in groups.avatar_url and groups.cover_url

-- ===================================
-- CREATE STORAGE BUCKETS
-- ===================================

-- Create storage buckets for images
INSERT INTO storage.buckets (id, name, public)
VALUES ('quiz_images', 'Quiz Images', true)
ON CONFLICT (id) DO NOTHING;

-- Create storage buckets for profile avatars
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'User Avatars', true)
ON CONFLICT (id) DO NOTHING;

-- Create storage buckets for group images
INSERT INTO storage.buckets (id, name, public)
VALUES ('group_images', 'Group Images', true)
ON CONFLICT (id) DO NOTHING;

-- ===================================
-- STORAGE POLICIES SETUP
-- ===================================

-- Quiz Images Policies
DO $$
BEGIN
    -- Check if policy exists before creating
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'storage' 
        AND tablename = 'objects' 
        AND policyname = 'Authenticated users can upload quiz images'
    ) THEN
        CREATE POLICY "Authenticated users can upload quiz images"
        ON storage.objects FOR INSERT TO authenticated WITH CHECK (
          bucket_id = 'quiz_images'
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'storage' 
        AND tablename = 'objects' 
        AND policyname = 'Quiz images are publicly accessible'
    ) THEN
        CREATE POLICY "Quiz images are publicly accessible"
        ON storage.objects FOR SELECT TO public USING (
          bucket_id = 'quiz_images'
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'storage' 
        AND tablename = 'objects' 
        AND policyname = 'Users can update their own quiz images'
    ) THEN
        CREATE POLICY "Users can update their own quiz images"
        ON storage.objects FOR UPDATE TO authenticated USING (
          bucket_id = 'quiz_images' AND (auth.uid()::text = owner_id)
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'storage' 
        AND tablename = 'objects' 
        AND policyname = 'Users can delete their own quiz images'
    ) THEN
        CREATE POLICY "Users can delete their own quiz images"
        ON storage.objects FOR DELETE TO authenticated USING (
          bucket_id = 'quiz_images' AND (auth.uid()::text = owner_id)
        );
    END IF;
END $$;

-- Avatar Images Policies
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'storage' 
        AND tablename = 'objects' 
        AND policyname = 'Authenticated users can upload avatars'
    ) THEN
        CREATE POLICY "Authenticated users can upload avatars"
        ON storage.objects FOR INSERT TO authenticated WITH CHECK (
          bucket_id = 'avatars'
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'storage' 
        AND tablename = 'objects' 
        AND policyname = 'Avatars are publicly accessible'
    ) THEN
        CREATE POLICY "Avatars are publicly accessible"
        ON storage.objects FOR SELECT TO public USING (
          bucket_id = 'avatars'
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'storage' 
        AND tablename = 'objects' 
        AND policyname = 'Users can update their own avatars'
    ) THEN
        CREATE POLICY "Users can update their own avatars"
        ON storage.objects FOR UPDATE TO authenticated USING (
          bucket_id = 'avatars' AND (auth.uid()::text = owner_id)
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'storage' 
        AND tablename = 'objects' 
        AND policyname = 'Users can delete their own avatars'
    ) THEN
        CREATE POLICY "Users can delete their own avatars"
        ON storage.objects FOR DELETE TO authenticated USING (
          bucket_id = 'avatars' AND (auth.uid()::text = owner_id)
        );
    END IF;
END $$;

-- Group Images Policies
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'storage' 
        AND tablename = 'objects' 
        AND policyname = 'Authenticated users can upload group images'
    ) THEN
        CREATE POLICY "Authenticated users can upload group images"
        ON storage.objects FOR INSERT TO authenticated WITH CHECK (
          bucket_id = 'group_images'
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'storage' 
        AND tablename = 'objects' 
        AND policyname = 'Group images are publicly accessible'
    ) THEN
        CREATE POLICY "Group images are publicly accessible"
        ON storage.objects FOR SELECT TO public USING (
          bucket_id = 'group_images'
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'storage' 
        AND tablename = 'objects' 
        AND policyname = 'Users can update group images they own'
    ) THEN
        CREATE POLICY "Users can update group images they own"
        ON storage.objects FOR UPDATE TO authenticated USING (
          bucket_id = 'group_images' AND (auth.uid()::text = owner_id)
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'storage' 
        AND tablename = 'objects' 
        AND policyname = 'Users can delete group images they own'
    ) THEN
        CREATE POLICY "Users can delete group images they own"
        ON storage.objects FOR DELETE TO authenticated USING (
          bucket_id = 'group_images' AND (auth.uid()::text = owner_id)
        );
    END IF;
END $$;

-- ===================================
-- VERIFY SETUP
-- ===================================

-- Check if buckets were created successfully
SELECT 
  id,
  name,
  public,
  created_at
FROM storage.buckets 
WHERE id IN ('quiz_images', 'avatars', 'group_images')
ORDER BY created_at;

-- Success message
SELECT 'Storage buckets and policies created successfully for JSONB optimized schema!' as message;

-- ===================================
-- MIGRATION NOTES
-- ===================================
-- This script is compatible with the JSONB optimized schema where:
-- 1. Question and answer images are stored in quizzes.questions JSONB structure
-- 2. Quiz images are stored in quizzes.image_url and quizzes.cover_image
-- 3. Profile images are stored in profiles.avatar_url
-- 4. Group images are stored in groups.avatar_url and groups.cover_url
-- 5. No separate questions/answers tables exist

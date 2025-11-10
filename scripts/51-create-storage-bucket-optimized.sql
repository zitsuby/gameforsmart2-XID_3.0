-- ===================================
-- STORAGE BUCKET SETUP FOR JSONB OPTIMIZED SCHEMA
-- ===================================
-- This script creates storage buckets and policies compatible with the JSONB optimized schema
-- Compatible with: complete_optimized_schema.sql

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
CREATE POLICY "Authenticated users can upload quiz images"
ON storage.objects FOR INSERT TO authenticated WITH CHECK (
  bucket_id = 'quiz_images'
);

CREATE POLICY "Quiz images are publicly accessible"
ON storage.objects FOR SELECT TO public USING (
  bucket_id = 'quiz_images'
);

CREATE POLICY "Users can update their own quiz images"
ON storage.objects FOR UPDATE TO authenticated USING (
  bucket_id = 'quiz_images' AND (auth.uid()::text = owner_id)
);

CREATE POLICY "Users can delete their own quiz images"
ON storage.objects FOR DELETE TO authenticated USING (
  bucket_id = 'quiz_images' AND (auth.uid()::text = owner_id)
);

-- Avatar Images Policies
CREATE POLICY "Authenticated users can upload avatars"
ON storage.objects FOR INSERT TO authenticated WITH CHECK (
  bucket_id = 'avatars'
);

CREATE POLICY "Avatars are publicly accessible"
ON storage.objects FOR SELECT TO public USING (
  bucket_id = 'avatars'
);

CREATE POLICY "Users can update their own avatars"
ON storage.objects FOR UPDATE TO authenticated USING (
  bucket_id = 'avatars' AND (auth.uid()::text = owner_id)
);

CREATE POLICY "Users can delete their own avatars"
ON storage.objects FOR DELETE TO authenticated USING (
  bucket_id = 'avatars' AND (auth.uid()::text = owner_id)
);

-- Group Images Policies
CREATE POLICY "Authenticated users can upload group images"
ON storage.objects FOR INSERT TO authenticated WITH CHECK (
  bucket_id = 'group_images'
);

CREATE POLICY "Group images are publicly accessible"
ON storage.objects FOR SELECT TO public USING (
  bucket_id = 'group_images'
);

CREATE POLICY "Users can update group images they own"
ON storage.objects FOR UPDATE TO authenticated USING (
  bucket_id = 'group_images' AND (auth.uid()::text = owner_id)
);

CREATE POLICY "Users can delete group images they own"
ON storage.objects FOR DELETE TO authenticated USING (
  bucket_id = 'group_images' AND (auth.uid()::text = owner_id)
);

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

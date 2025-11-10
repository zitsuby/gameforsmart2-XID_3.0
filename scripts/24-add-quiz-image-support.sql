-- Add image support to quizzes table
-- This script adds image_url column to store quiz cover images

-- Add image_url column to quizzes table
ALTER TABLE public.quizzes
ADD COLUMN image_url TEXT DEFAULT NULL;

-- Add comment for documentation
COMMENT ON COLUMN public.quizzes.image_url IS 'URL for quiz cover image stored in Supabase Storage';

-- Update existing cover_image data to image_url if needed (optional migration)
-- UPDATE public.quizzes SET image_url = cover_image WHERE cover_image IS NOT NULL;

-- Note: We keep both cover_image and image_url for backward compatibility
-- cover_image: Legacy field
-- image_url: New field for quiz cover images

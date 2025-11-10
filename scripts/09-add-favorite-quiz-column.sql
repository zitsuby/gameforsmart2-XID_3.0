-- Add favorite_quiz column to profiles table
-- This column will store JSONB array of favorite quiz IDs
-- Using JSONB for better performance and native GIN index support

ALTER TABLE public.profiles 
ADD COLUMN favorite_quiz JSONB DEFAULT '{"favorites": []}'::jsonb;

-- Add GIN index for better performance when querying favorite quizzes
-- JSONB natively supports GIN indexes with default operator class
CREATE INDEX IF NOT EXISTS idx_profiles_favorite_quiz 
ON public.profiles USING gin (favorite_quiz) 
TABLESPACE pg_default;

-- Add comment to describe the column
COMMENT ON COLUMN public.profiles.favorite_quiz IS 'JSONB object containing array of favorite quiz IDs in format: {"favorites": ["quiz_id_1", "quiz_id_2"]}';

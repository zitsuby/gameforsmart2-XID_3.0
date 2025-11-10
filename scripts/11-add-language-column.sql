-- Add language column to profiles table
ALTER TABLE profiles 
ADD COLUMN language VARCHAR(2) DEFAULT 'en' CHECK (language IN ('en', 'id'));

-- Add comment for the new column
COMMENT ON COLUMN profiles.language IS 'User preferred language (en=English, id=Indonesian)';

-- Update existing users to have default language
UPDATE profiles SET language = 'en' WHERE language IS NULL;

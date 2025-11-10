-- Migration: Add quiz hidden fields for admin block feature
-- This migration adds is_hidden, hidden_at, and hidden_reason fields to quizzes table
-- to support hiding quizzes (soft block) without deleting them

-- Add is_hidden field to quizzes table
ALTER TABLE quizzes 
ADD COLUMN IF NOT EXISTS is_hidden BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS hidden_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS hidden_reason TEXT;

-- Add comment to columns
COMMENT ON COLUMN quizzes.is_hidden IS 'Quiz hidden status, can be modified by admin role users';
COMMENT ON COLUMN quizzes.hidden_at IS 'Timestamp when quiz was hidden by admin';
COMMENT ON COLUMN quizzes.hidden_reason IS 'Reason why quiz was hidden by admin';

-- Create index for faster queries filtering by is_hidden
CREATE INDEX IF NOT EXISTS idx_quizzes_is_hidden ON quizzes(is_hidden);

-- Update existing quizzes to have is_hidden = false
UPDATE quizzes SET is_hidden = FALSE WHERE is_hidden IS NULL;



-- Add question_order column to learn_sessions table to store shuffled question order
ALTER TABLE learn_sessions 
ADD COLUMN question_order TEXT[] DEFAULT NULL;

-- Add comment to explain the column
COMMENT ON COLUMN learn_sessions.question_order IS 'Array of question IDs in the order they should be presented (shuffled order)';

-- Create an index for better performance when querying question_order
CREATE INDEX idx_learn_sessions_question_order ON learn_sessions USING GIN (question_order);

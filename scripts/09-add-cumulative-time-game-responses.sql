-- Add cumulative_time column to game_responses table
-- Simple approach consistent with learn_responses table

ALTER TABLE game_responses 
ADD COLUMN cumulative_time INTEGER DEFAULT NULL;

-- Add comment for documentation
COMMENT ON COLUMN game_responses.cumulative_time IS 'Total time spent on this question in milliseconds';
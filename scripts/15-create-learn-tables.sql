-- Create learn_sessions table for try-out/practice mode
CREATE TABLE IF NOT EXISTS learn_sessions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  quiz_id UUID NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'active', 'finished')),
  total_time_minutes INTEGER NOT NULL DEFAULT 10,
  question_limit TEXT NOT NULL DEFAULT 'all',
  started_at TIMESTAMP WITH TIME ZONE,
  ended_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create learn_responses table for storing practice answers
CREATE TABLE IF NOT EXISTS learn_responses (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES learn_sessions(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  answer_id UUID REFERENCES answers(id) ON DELETE SET NULL,
  is_correct BOOLEAN,
  points INTEGER DEFAULT 0,
  started_at TIMESTAMP WITH TIME ZONE,
  ended_at TIMESTAMP WITH TIME ZONE,
  cumulative_time INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(session_id, question_id)
);

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_learn_sessions_user_id ON learn_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_learn_sessions_quiz_id ON learn_sessions(quiz_id);
CREATE INDEX IF NOT EXISTS idx_learn_sessions_status ON learn_sessions(status);
CREATE INDEX IF NOT EXISTS idx_learn_responses_session_id ON learn_responses(session_id);
CREATE INDEX IF NOT EXISTS idx_learn_responses_question_id ON learn_responses(question_id);

-- Enable RLS (Row Level Security)
ALTER TABLE learn_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE learn_responses ENABLE ROW LEVEL SECURITY;

-- RLS Policies for learn_sessions
CREATE POLICY "Users can view their own learn sessions" ON learn_sessions
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Users can insert their own learn sessions" ON learn_sessions
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own learn sessions" ON learn_sessions
  FOR UPDATE USING (user_id = auth.uid());

-- RLS Policies for learn_responses
CREATE POLICY "Users can view their own learn responses" ON learn_responses
  FOR SELECT USING (
    session_id IN (
      SELECT id FROM learn_sessions WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert their own learn responses" ON learn_responses
  FOR INSERT WITH CHECK (
    session_id IN (
      SELECT id FROM learn_sessions WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update their own learn responses" ON learn_responses
  FOR UPDATE USING (
    session_id IN (
      SELECT id FROM learn_sessions WHERE user_id = auth.uid()
    )
  );

-- Function to calculate learn session score
CREATE OR REPLACE FUNCTION calculate_learn_score(session_id_input UUID)
RETURNS INTEGER AS $$
DECLARE
  total_score INTEGER := 0;
BEGIN
  SELECT COALESCE(SUM(points), 0)
  INTO total_score
  FROM learn_responses
  WHERE session_id = session_id_input;
  
  RETURN total_score;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get learn session statistics
CREATE OR REPLACE FUNCTION get_learn_session_stats(session_id_input UUID)
RETURNS JSON AS $$
DECLARE
  result JSON;
BEGIN
  SELECT json_build_object(
    'total_questions', COUNT(*),
    'correct_answers', COUNT(*) FILTER (WHERE is_correct = true),
    'total_points', COALESCE(SUM(points), 0),
    'average_time', ROUND(AVG(EXTRACT(EPOCH FROM (ended_at - started_at))), 2)
  )
  INTO result
  FROM learn_responses
  WHERE session_id = session_id_input
    AND ended_at IS NOT NULL;
  
  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_learn_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_learn_sessions_updated_at
  BEFORE UPDATE ON learn_sessions
  FOR EACH ROW
  EXECUTE FUNCTION update_learn_updated_at_column();

CREATE TRIGGER update_learn_responses_updated_at
  BEFORE UPDATE ON learn_responses
  FOR EACH ROW
  EXECUTE FUNCTION update_learn_updated_at_column();


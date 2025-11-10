-- Add learning progress tracking tables (Simple version without complex RPC functions)

-- Create learning_progress table to track user's learning progress per quiz
CREATE TABLE IF NOT EXISTS public.learning_progress (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  quiz_id UUID REFERENCES public.quizzes(id) ON DELETE CASCADE,
  questions_completed TEXT[] DEFAULT '{}', -- Array of completed question IDs
  total_sessions INTEGER DEFAULT 0,
  last_session_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, quiz_id)
);

-- Create learning_sessions table to track individual learning sessions
CREATE TABLE IF NOT EXISTS public.learning_sessions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  quiz_id UUID REFERENCES public.quizzes(id) ON DELETE CASCADE,
  questions_presented TEXT[] DEFAULT '{}', -- Array of question IDs presented in this session
  questions_answered TEXT[] DEFAULT '{}', -- Array of question IDs answered in this session
  correct_answers TEXT[] DEFAULT '{}', -- Array of correctly answered question IDs
  total_score INTEGER DEFAULT 0,
  accuracy DECIMAL(5,2) DEFAULT 0.00,
  session_duration INTEGER DEFAULT 0, -- in seconds
  completed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create learning_responses table to track individual question responses in learning mode
CREATE TABLE IF NOT EXISTS public.learning_responses (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID REFERENCES public.learning_sessions(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  question_id UUID REFERENCES public.questions(id) ON DELETE CASCADE,
  answer_id UUID REFERENCES public.answers(id) ON DELETE SET NULL,
  is_correct BOOLEAN DEFAULT false,
  response_time INTEGER DEFAULT 0, -- in milliseconds
  points_earned INTEGER DEFAULT 0,
  answered_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_learning_progress_user_quiz ON public.learning_progress (user_id, quiz_id);
CREATE INDEX IF NOT EXISTS idx_learning_sessions_user_quiz ON public.learning_sessions (user_id, quiz_id);
CREATE INDEX IF NOT EXISTS idx_learning_sessions_completed_at ON public.learning_sessions (completed_at);
CREATE INDEX IF NOT EXISTS idx_learning_responses_session ON public.learning_responses (session_id);
CREATE INDEX IF NOT EXISTS idx_learning_responses_user_question ON public.learning_responses (user_id, question_id);

-- Enable RLS for new tables
ALTER TABLE public.learning_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_responses ENABLE ROW LEVEL SECURITY;

-- Create policies for learning_progress
DROP POLICY IF EXISTS "Users can view their own learning progress" ON public.learning_progress;
CREATE POLICY "Users can view their own learning progress" ON public.learning_progress
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own learning progress" ON public.learning_progress;
CREATE POLICY "Users can insert their own learning progress" ON public.learning_progress
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own learning progress" ON public.learning_progress;
CREATE POLICY "Users can update their own learning progress" ON public.learning_progress
  FOR UPDATE USING (auth.uid() = user_id);

-- Create policies for learning_sessions
DROP POLICY IF EXISTS "Users can view their own learning sessions" ON public.learning_sessions;
CREATE POLICY "Users can view their own learning sessions" ON public.learning_sessions
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own learning sessions" ON public.learning_sessions;
CREATE POLICY "Users can insert their own learning sessions" ON public.learning_sessions
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own learning sessions" ON public.learning_sessions;
CREATE POLICY "Users can update their own learning sessions" ON public.learning_sessions
  FOR UPDATE USING (auth.uid() = user_id);

-- Create policies for learning_responses
DROP POLICY IF EXISTS "Users can view their own learning responses" ON public.learning_responses;
CREATE POLICY "Users can view their own learning responses" ON public.learning_responses
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own learning responses" ON public.learning_responses;
CREATE POLICY "Users can insert their own learning responses" ON public.learning_responses
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own learning responses" ON public.learning_responses;
CREATE POLICY "Users can update their own learning responses" ON public.learning_responses
  FOR UPDATE USING (auth.uid() = user_id);
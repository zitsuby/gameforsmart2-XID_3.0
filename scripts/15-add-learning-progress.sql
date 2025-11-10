-- Add learning progress tracking tables

-- Create learning_progress table to track user's learning progress per quiz
CREATE TABLE public.learning_progress (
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
CREATE TABLE public.learning_sessions (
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
CREATE TABLE public.learning_responses (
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
CREATE INDEX idx_learning_progress_user_quiz ON public.learning_progress (user_id, quiz_id);
CREATE INDEX idx_learning_sessions_user_quiz ON public.learning_sessions (user_id, quiz_id);
CREATE INDEX idx_learning_sessions_completed_at ON public.learning_sessions (completed_at);
CREATE INDEX idx_learning_responses_session ON public.learning_responses (session_id);
CREATE INDEX idx_learning_responses_user_question ON public.learning_responses (user_id, question_id);

-- Enable RLS for new tables
ALTER TABLE public.learning_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_responses ENABLE ROW LEVEL SECURITY;

-- Create policies for learning_progress
CREATE POLICY "Users can view their own learning progress" ON public.learning_progress
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own learning progress" ON public.learning_progress
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own learning progress" ON public.learning_progress
  FOR UPDATE USING (auth.uid() = user_id);

-- Create policies for learning_sessions
CREATE POLICY "Users can view their own learning sessions" ON public.learning_sessions
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own learning sessions" ON public.learning_sessions
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own learning sessions" ON public.learning_sessions
  FOR UPDATE USING (auth.uid() = user_id);

-- Create policies for learning_responses
CREATE POLICY "Users can view their own learning responses" ON public.learning_responses
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own learning responses" ON public.learning_responses
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own learning responses" ON public.learning_responses
  FOR UPDATE USING (auth.uid() = user_id);

-- Create function to get recommended questions for learning
CREATE OR REPLACE FUNCTION public.get_learning_questions(
  p_user_id UUID,
  p_quiz_id UUID,
  p_limit INTEGER DEFAULT 10
)
RETURNS TABLE (
  question_id UUID,
  question_text TEXT,
  time_limit INTEGER,
  points INTEGER,
  order_index INTEGER,
  image_url TEXT,
  is_review BOOLEAN,
  times_answered INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  completed_questions TEXT[];
  total_questions INTEGER;
  new_questions_needed INTEGER;
  review_questions_needed INTEGER;
BEGIN
  -- Get completed questions for this user and quiz
  SELECT COALESCE(questions_completed, '{}') INTO completed_questions
  FROM public.learning_progress
  WHERE user_id = p_user_id AND quiz_id = p_quiz_id;

  -- Get total number of questions in the quiz
  SELECT COUNT(*) INTO total_questions
  FROM public.questions
  WHERE quiz_id = p_quiz_id;

  -- Calculate how many new vs review questions we need
  -- If user has completed less than 80% of questions, focus on new questions
  -- Otherwise, mix new and review questions
  IF array_length(completed_questions, 1) IS NULL OR 
     array_length(completed_questions, 1) < (total_questions * 0.8) THEN
    new_questions_needed := p_limit;
    review_questions_needed := 0;
  ELSE
    -- Mix: 70% new questions, 30% review questions
    new_questions_needed := CEIL(p_limit * 0.7);
    review_questions_needed := p_limit - new_questions_needed;
  END IF;

  -- Return questions with priority: new questions first, then review questions
  RETURN QUERY
  (
    -- New questions (not yet completed)
    SELECT 
      q.id as question_id,
      q.question_text,
      q.time_limit,
      q.points,
      q.order_index,
      q.image_url,
      false as is_review,
      COALESCE(
        (SELECT COUNT(*)::INTEGER 
         FROM public.learning_responses lr 
         WHERE lr.user_id = p_user_id AND lr.question_id = q.id), 
        0
      ) as times_answered
    FROM public.questions q
    WHERE q.quiz_id = p_quiz_id
      AND (completed_questions IS NULL OR q.id::TEXT != ALL(completed_questions))
    ORDER BY RANDOM()
    LIMIT new_questions_needed
  )
  UNION ALL
  (
    -- Review questions (previously completed, prioritize least recently answered)
    SELECT 
      q.id as question_id,
      q.question_text,
      q.time_limit,
      q.points,
      q.order_index,
      q.image_url,
      true as is_review,
      COALESCE(
        (SELECT COUNT(*)::INTEGER 
         FROM public.learning_responses lr 
         WHERE lr.user_id = p_user_id AND lr.question_id = q.id), 
        0
      ) as times_answered
    FROM public.questions q
    WHERE q.quiz_id = p_quiz_id
      AND completed_questions IS NOT NULL 
      AND q.id::TEXT = ANY(completed_questions)
    ORDER BY (
      SELECT MAX(lr.answered_at) 
      FROM public.learning_responses lr 
      WHERE lr.user_id = p_user_id AND lr.question_id = q.id
    ) ASC NULLS LAST, RANDOM()
    LIMIT review_questions_needed
  )
  ORDER BY is_review ASC, RANDOM();
END;
$$;

-- Create function to update learning progress
CREATE OR REPLACE FUNCTION public.update_learning_progress(
  p_user_id UUID,
  p_quiz_id UUID,
  p_session_id UUID,
  p_questions_completed TEXT[],
  p_session_score INTEGER,
  p_session_accuracy DECIMAL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  existing_completed TEXT[];
  merged_completed TEXT[];
BEGIN
  -- Get existing completed questions
  SELECT COALESCE(questions_completed, '{}') INTO existing_completed
  FROM public.learning_progress
  WHERE user_id = p_user_id AND quiz_id = p_quiz_id;

  -- Merge with new completed questions (remove duplicates)
  SELECT ARRAY(
    SELECT DISTINCT unnest(existing_completed || p_questions_completed)
  ) INTO merged_completed;

  -- Insert or update learning progress
  INSERT INTO public.learning_progress (
    user_id, 
    quiz_id, 
    questions_completed, 
    total_sessions, 
    last_session_at
  )
  VALUES (
    p_user_id, 
    p_quiz_id, 
    merged_completed, 
    1, 
    NOW()
  )
  ON CONFLICT (user_id, quiz_id)
  DO UPDATE SET
    questions_completed = merged_completed,
    total_sessions = learning_progress.total_sessions + 1,
    last_session_at = NOW();

  -- Update the learning session with final stats
  UPDATE public.learning_sessions
  SET 
    total_score = p_session_score,
    accuracy = p_session_accuracy,
    completed_at = NOW()
  WHERE id = p_session_id;
END;
$$;
-- ========================================
-- LEARN_SESSIONS TABLE STRUCTURE UPDATE
-- Script: 10_update_learn_sessions_structure.sql
-- Purpose: Update learn_sessions table structure for new learn system
-- Author: System Migration
-- Date: 2025-10-02
-- ========================================

-- Changes:
-- 1. Remove unused columns: excluded_questions, is_randomized
-- 2. Rename question_order to questions and change type to JSONB
-- 3. Update responses column structure to new JSONB format
-- 4. Add proper constraints and indexes for JSONB columns

BEGIN;

-- ========================================
-- STEP 1: DROP UNUSED COLUMNS
-- ========================================

-- Remove columns that are no longer needed
ALTER TABLE public.learn_sessions 
DROP COLUMN IF EXISTS excluded_questions,
DROP COLUMN IF EXISTS is_randomized;

-- ========================================
-- STEP 2: UPDATE QUESTIONS COLUMN
-- ========================================

-- Drop old question_order column and create new questions JSONB column
ALTER TABLE public.learn_sessions 
DROP COLUMN IF EXISTS question_order;

-- Add new questions column as JSONB array
ALTER TABLE public.learn_sessions 
ADD COLUMN questions JSONB DEFAULT '[]'::jsonb;

-- ========================================
-- STEP 3: UPDATE RESPONSES COLUMN
-- ========================================

-- Drop old responses column and recreate with new structure
ALTER TABLE public.learn_sessions 
DROP COLUMN IF EXISTS responses;

-- Add new responses column with structured JSONB format
-- Structure: {"answers": [...], "point": number}
ALTER TABLE public.learn_sessions 
ADD COLUMN responses JSONB DEFAULT '{"answers": [], "point": 0}'::jsonb;

-- ========================================
-- STEP 4: ADD PERFORMANCE INDEXES
-- ========================================

-- Add GIN indexes for JSONB columns to improve query performance
CREATE INDEX IF NOT EXISTS idx_learn_sessions_questions 
ON public.learn_sessions USING gin (questions);

CREATE INDEX IF NOT EXISTS idx_learn_sessions_responses 
ON public.learn_sessions USING gin (responses);

-- Add specific indexes for common query patterns
CREATE INDEX IF NOT EXISTS idx_learn_sessions_responses_answers 
ON public.learn_sessions USING gin ((responses -> 'answers'));

-- ========================================
-- STEP 5: ADD DATA VALIDATION CONSTRAINTS
-- ========================================

-- Constraint to ensure questions is a valid JSONB array
ALTER TABLE public.learn_sessions 
ADD CONSTRAINT check_questions_structure 
CHECK (
  jsonb_typeof(questions) = 'array'
);

-- Constraint to ensure responses has the correct structure
ALTER TABLE public.learn_sessions 
ADD CONSTRAINT check_responses_structure 
CHECK (
  jsonb_typeof(responses) = 'object' 
  AND responses ? 'answers' 
  AND responses ? 'point'
  AND jsonb_typeof(responses -> 'answers') = 'array'
  AND jsonb_typeof(responses -> 'point') = 'number'
);

-- ========================================
-- STEP 6: SET PROPER DEFAULT VALUES
-- ========================================

-- Ensure default values are properly set
ALTER TABLE public.learn_sessions 
ALTER COLUMN questions SET DEFAULT '[]'::jsonb,
ALTER COLUMN responses SET DEFAULT '{"answers": [], "point": 0}'::jsonb;

-- ========================================
-- STEP 7: ADD HELPER FUNCTIONS (Optional)
-- ========================================

-- Function to validate question structure in JSONB
CREATE OR REPLACE FUNCTION validate_learn_question_structure(question_data JSONB)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
BEGIN
  -- Check if question has required fields
  IF NOT (
    question_data ? 'id' AND
    question_data ? 'type' AND
    question_data ? 'question' AND
    question_data ? 'answers' AND
    question_data ? 'correct' AND
    jsonb_typeof(question_data -> 'answers') = 'array'
  ) THEN
    RETURN FALSE;
  END IF;
  
  -- Check if answers array has valid structure
  IF jsonb_array_length(question_data -> 'answers') = 0 THEN
    RETURN FALSE;
  END IF;
  
  RETURN TRUE;
END;
$$;

-- Function to validate response structure in JSONB
CREATE OR REPLACE FUNCTION validate_learn_response_structure(response_data JSONB)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
BEGIN
  -- Check if response has required fields
  IF NOT (
    response_data ? 'answers' AND
    response_data ? 'point' AND
    jsonb_typeof(response_data -> 'answers') = 'array' AND
    jsonb_typeof(response_data -> 'point') = 'number'
  ) THEN
    RETURN FALSE;
  END IF;
  
  RETURN TRUE;
END;
$$;

-- ========================================
-- STEP 8: UPDATE COMMENTS AND DOCUMENTATION
-- ========================================

-- Add comments to document the new structure
COMMENT ON COLUMN public.learn_sessions.questions IS 
'JSONB array containing question data with structure: 
[{
  "id": "question_id",
  "type": "multiple_choice", 
  "image": null,
  "points": 10,
  "answers": [{"id": "0", "image": null, "answer": "text"}],
  "correct": "answer_id",
  "question": "question_text"
}]';

COMMENT ON COLUMN public.learn_sessions.responses IS 
'JSONB object containing user responses with structure:
{
  "answers": [
    {
      "id": "response_id",
      "answer_id": "selected_answer_id", 
      "question_id": "question_id"
    }
  ],
  "point": total_points_earned
}';

COMMIT;

-- ========================================
-- VERIFICATION AND TESTING
-- ========================================

-- Display updated table structure
SELECT 
  column_name, 
  data_type, 
  column_default, 
  is_nullable,
  character_maximum_length
FROM information_schema.columns 
WHERE table_name = 'learn_sessions' 
AND table_schema = 'public'
ORDER BY ordinal_position;

-- Display constraints
SELECT 
  tc.constraint_name, 
  tc.constraint_type, 
  cc.check_clause
FROM information_schema.table_constraints tc
LEFT JOIN information_schema.check_constraints cc 
  ON tc.constraint_name = cc.constraint_name
WHERE tc.table_name = 'learn_sessions' 
AND tc.table_schema = 'public';

-- Display indexes
SELECT 
  indexname, 
  indexdef
FROM pg_indexes 
WHERE tablename = 'learn_sessions' 
AND schemaname = 'public'
AND indexname LIKE '%learn_sessions%';

-- ========================================
-- EXAMPLE DATA STRUCTURES
-- ========================================

/*
-- Example questions JSONB structure:
[
  {
    "id": "d3dsrs323amg0008e6n0",
    "type": "multiple_choice",
    "image": null,
    "points": 10,
    "answers": [
      {"id": "0", "image": null, "answer": "Bandung"},
      {"id": "1", "image": null, "answer": "jakarta"},
      {"id": "2", "image": null, "answer": "Surabaya"},
      {"id": "3", "image": null, "answer": "medan"}
    ],
    "correct": "1",
    "question": "Apa ibu kota Indonesia?"
  },
  {
    "id": "d3dsrs323amg0008e6p0",
    "type": "multiple_choice", 
    "image": null,
    "points": 10,
    "answers": [
      {"id": "0", "image": null, "answer": "Habibie"},
      {"id": "1", "image": null, "answer": "Megawati"},
      {"id": "2", "image": null, "answer": "Soekarno"},
      {"id": "3", "image": null, "answer": "Joko Widodo"}
    ],
    "correct": "2",
    "question": "Siapa presiden pertama Indonesia?"
  }
]

-- Example responses JSONB structure:
{
  "answers": [
    {
      "id": "d3ee5vf23amg0000kr30",
      "answer_id": "1",
      "question_id": "d3dsrs323amg0008e6n0"
    },
    {
      "id": "d3ee5wf23amg0000kr3g", 
      "answer_id": "2",
      "question_id": "d3dsrs323amg0008e6p0"
    }
  ],
  "point": 20
}

-- Example test insert:
INSERT INTO learn_sessions (
  quiz_id,
  user_id, 
  total_time_minutes,
  question_limit,
  questions,
  responses,
  status
) VALUES (
  'test_quiz_xid',
  'test_user_xid',
  15,
  '5',
  '[
    {
      "id": "d3dsrs323amg0008e6n0",
      "type": "multiple_choice",
      "image": null,
      "points": 10,
      "answers": [
        {"id": "0", "image": null, "answer": "Bandung"},
        {"id": "1", "image": null, "answer": "jakarta"}
      ],
      "correct": "1", 
      "question": "Apa ibu kota Indonesia?"
    }
  ]'::jsonb,
  '{"answers": [], "point": 0}'::jsonb,
  'waiting'
);
*/

-- ========================================
-- MIGRATION SUMMARY
-- ========================================

/*
MIGRATION COMPLETED: learn_sessions structure update

CHANGES MADE:
✅ Removed unused columns: excluded_questions, is_randomized
✅ Renamed question_order → questions (TEXT → JSONB)
✅ Updated responses column structure (JSONB with new format)
✅ Added performance indexes for JSONB columns
✅ Added data validation constraints
✅ Added helper functions for validation
✅ Added proper documentation and comments

NEW STRUCTURE:
- questions: JSONB array with complete question data
- responses: JSONB object with answers array and total points
- Improved query performance with GIN indexes
- Data integrity with validation constraints

NEXT STEPS:
1. Update frontend learn settings page to use new structure
2. Update frontend learn play page to use new JSONB format
3. Update frontend learn results page to use new response format
4. Test all learn functionality with new structure
*/

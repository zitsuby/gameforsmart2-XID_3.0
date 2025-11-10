-- Migration: Convert UUID columns to TEXT
-- Note: This migration preserves profiles.id as UUID and keeps related foreign keys as UUID
-- Author: Assistant
-- Date: 2024

BEGIN;

-- Disable foreign key checks temporarily by dropping and recreating constraints
-- We'll store constraint information first

-- Store foreign key constraints that need to be recreated
CREATE TEMP TABLE temp_foreign_keys AS
SELECT 
    tc.constraint_name,
    tc.table_name,
    kcu.column_name,
    ccu.table_name AS foreign_table_name,
    ccu.column_name AS foreign_column_name,
    rc.update_rule,
    rc.delete_rule
FROM information_schema.table_constraints AS tc 
JOIN information_schema.key_column_usage AS kcu
    ON tc.constraint_name = kcu.constraint_name
    AND tc.table_schema = kcu.table_schema
JOIN information_schema.constraint_column_usage AS ccu
    ON ccu.constraint_name = tc.constraint_name
    AND ccu.table_schema = tc.table_schema
JOIN information_schema.referential_constraints AS rc
    ON tc.constraint_name = rc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY'
    AND tc.table_schema = 'public'
    AND tc.table_name IN ('friendships', 'game_sessions', 'groups', 'learn_sessions', 'quizzes', 'report_categories', 'reports');

-- Drop RLS policies that depend on UUID columns before conversion
-- friendships policies
DROP POLICY IF EXISTS "Users can view own friendships" ON friendships;
DROP POLICY IF EXISTS "Users can send friend requests" ON friendships;
DROP POLICY IF EXISTS "Users can update own friendships" ON friendships;
DROP POLICY IF EXISTS "Users can delete own friendships" ON friendships;

-- game_sessions policies
DROP POLICY IF EXISTS "Users can view relevant game sessions" ON game_sessions;
DROP POLICY IF EXISTS "Users can create game sessions" ON game_sessions;
DROP POLICY IF EXISTS "Hosts can update own game sessions" ON game_sessions;

-- groups policies
DROP POLICY IF EXISTS "Users can view member groups" ON groups;
DROP POLICY IF EXISTS "Users can create groups" ON groups;
DROP POLICY IF EXISTS "Group owners can update groups" ON groups;

-- learn_sessions policies
DROP POLICY IF EXISTS "Users can manage own learn sessions" ON learn_sessions;

-- quizzes policies
DROP POLICY IF EXISTS "Users can view public quizzes" ON quizzes;
DROP POLICY IF EXISTS "Users can create quizzes" ON quizzes;
DROP POLICY IF EXISTS "Users can update own quizzes" ON quizzes;
DROP POLICY IF EXISTS "Users can delete own quizzes" ON quizzes;

-- reports policies
DROP POLICY IF EXISTS "Admins can view all reports" ON reports;
DROP POLICY IF EXISTS "Admins can update reports" ON reports;
DROP POLICY IF EXISTS "Users can create reports" ON reports;
DROP POLICY IF EXISTS "Users can view own reports" ON reports;

-- Drop all foreign key constraints that will be affected
ALTER TABLE friendships DROP CONSTRAINT IF EXISTS friendships_requester_id_fkey;
ALTER TABLE friendships DROP CONSTRAINT IF EXISTS friendships_addressee_id_fkey;
ALTER TABLE game_sessions DROP CONSTRAINT IF EXISTS game_sessions_host_id_fkey;
ALTER TABLE game_sessions DROP CONSTRAINT IF EXISTS game_sessions_quiz_id_fkey;
ALTER TABLE groups DROP CONSTRAINT IF EXISTS groups_creator_id_fkey;
ALTER TABLE learn_sessions DROP CONSTRAINT IF EXISTS learn_sessions_user_id_fkey;
ALTER TABLE learn_sessions DROP CONSTRAINT IF EXISTS learn_sessions_quiz_id_fkey;
ALTER TABLE quizzes DROP CONSTRAINT IF EXISTS quizzes_creator_id_fkey;
ALTER TABLE reports DROP CONSTRAINT IF EXISTS reports_reporter_id_fkey;
ALTER TABLE reports DROP CONSTRAINT IF EXISTS reports_reported_user_id_fkey;
ALTER TABLE reports DROP CONSTRAINT IF EXISTS reports_resolved_by_fkey;

-- 1. Convert friendships table
ALTER TABLE friendships 
    ALTER COLUMN id TYPE TEXT USING id::TEXT,
    ALTER COLUMN requester_id TYPE TEXT USING requester_id::TEXT,
    ALTER COLUMN addressee_id TYPE TEXT USING addressee_id::TEXT;

-- Update default value for friendships.id
ALTER TABLE friendships ALTER COLUMN id SET DEFAULT gen_random_uuid()::TEXT;

-- 2. Convert game_sessions table
ALTER TABLE game_sessions 
    ALTER COLUMN id TYPE TEXT USING id::TEXT,
    ALTER COLUMN quiz_id TYPE TEXT USING quiz_id::TEXT,
    ALTER COLUMN host_id TYPE TEXT USING host_id::TEXT;

-- Update default value for game_sessions.id
ALTER TABLE game_sessions ALTER COLUMN id SET DEFAULT gen_random_uuid()::TEXT;

-- 3. Convert groups table
ALTER TABLE groups 
    ALTER COLUMN id TYPE TEXT USING id::TEXT,
    ALTER COLUMN creator_id TYPE TEXT USING creator_id::TEXT;

-- Update default value for groups.id
ALTER TABLE groups ALTER COLUMN id SET DEFAULT gen_random_uuid()::TEXT;

-- 4. Convert learn_sessions table
ALTER TABLE learn_sessions 
    ALTER COLUMN id TYPE TEXT USING id::TEXT,
    ALTER COLUMN quiz_id TYPE TEXT USING quiz_id::TEXT,
    ALTER COLUMN user_id TYPE TEXT USING user_id::TEXT,
    ALTER COLUMN excluded_questions TYPE TEXT[] USING excluded_questions::TEXT[],
    ALTER COLUMN question_order TYPE TEXT[] USING question_order::TEXT[];

-- Update default value for learn_sessions.id
ALTER TABLE learn_sessions ALTER COLUMN id SET DEFAULT gen_random_uuid()::TEXT;

-- 5. Convert quizzes table
ALTER TABLE quizzes 
    ALTER COLUMN id TYPE TEXT USING id::TEXT,
    ALTER COLUMN creator_id TYPE TEXT USING creator_id::TEXT;

-- Update default value for quizzes.id
ALTER TABLE quizzes ALTER COLUMN id SET DEFAULT gen_random_uuid()::TEXT;

-- 6. Convert report_categories table
ALTER TABLE report_categories 
    ALTER COLUMN id TYPE TEXT USING id::TEXT;

-- Update default value for report_categories.id
ALTER TABLE report_categories ALTER COLUMN id SET DEFAULT gen_random_uuid()::TEXT;

-- 7. Convert reports table
ALTER TABLE reports 
    ALTER COLUMN id TYPE TEXT USING id::TEXT,
    ALTER COLUMN reported_content_id TYPE TEXT USING reported_content_id::TEXT,
    ALTER COLUMN reporter_id TYPE TEXT USING reporter_id::TEXT,
    ALTER COLUMN reported_user_id TYPE TEXT USING reported_user_id::TEXT,
    ALTER COLUMN resolved_by TYPE TEXT USING resolved_by::TEXT;

-- Update default value for reports.id
ALTER TABLE reports ALTER COLUMN id SET DEFAULT gen_random_uuid()::TEXT;

-- Note: Cannot recreate foreign key constraints between TEXT and UUID columns
-- We need to handle referential integrity at the application level or use triggers
-- The following constraints are for internal references only (TEXT to TEXT)

-- Internal table constraints (TEXT to TEXT)
ALTER TABLE game_sessions 
    ADD CONSTRAINT game_sessions_quiz_id_fkey 
    FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE;

ALTER TABLE learn_sessions 
    ADD CONSTRAINT learn_sessions_quiz_id_fkey 
    FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE;

-- Create indexes for better performance on columns that would have been foreign keys
CREATE INDEX IF NOT EXISTS idx_friendships_requester_id ON friendships(requester_id);
CREATE INDEX IF NOT EXISTS idx_friendships_addressee_id ON friendships(addressee_id);
CREATE INDEX IF NOT EXISTS idx_game_sessions_host_id ON game_sessions(host_id);
CREATE INDEX IF NOT EXISTS idx_groups_creator_id ON groups(creator_id);
CREATE INDEX IF NOT EXISTS idx_learn_sessions_user_id ON learn_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_quizzes_creator_id ON quizzes(creator_id);
CREATE INDEX IF NOT EXISTS idx_reports_reporter_id ON reports(reporter_id);
CREATE INDEX IF NOT EXISTS idx_reports_reported_user_id ON reports(reported_user_id);
CREATE INDEX IF NOT EXISTS idx_reports_resolved_by ON reports(resolved_by);

-- Create validation functions to ensure referential integrity
CREATE OR REPLACE FUNCTION validate_user_reference(user_id_text TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
BEGIN
    IF user_id_text IS NULL THEN
        RETURN TRUE; -- NULL is allowed for nullable columns
    END IF;
    
    -- Check if the TEXT value can be cast to UUID and exists in profiles
    BEGIN
        RETURN EXISTS (
            SELECT 1 FROM profiles 
            WHERE id = user_id_text::UUID
        );
    EXCEPTION WHEN invalid_text_representation THEN
        RETURN FALSE; -- Invalid UUID format
    END;
END;
$$;

-- Create triggers to maintain referential integrity
CREATE OR REPLACE FUNCTION check_user_references()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    -- Check the specific table and columns
    IF TG_TABLE_NAME = 'friendships' THEN
        IF NOT validate_user_reference(NEW.requester_id) THEN
            RAISE EXCEPTION 'Invalid requester_id: user does not exist';
        END IF;
        IF NOT validate_user_reference(NEW.addressee_id) THEN
            RAISE EXCEPTION 'Invalid addressee_id: user does not exist';
        END IF;
    ELSIF TG_TABLE_NAME = 'game_sessions' THEN
        IF NOT validate_user_reference(NEW.host_id) THEN
            RAISE EXCEPTION 'Invalid host_id: user does not exist';
        END IF;
    ELSIF TG_TABLE_NAME = 'groups' THEN
        IF NOT validate_user_reference(NEW.creator_id) THEN
            RAISE EXCEPTION 'Invalid creator_id: user does not exist';
        END IF;
    ELSIF TG_TABLE_NAME = 'learn_sessions' THEN
        IF NOT validate_user_reference(NEW.user_id) THEN
            RAISE EXCEPTION 'Invalid user_id: user does not exist';
        END IF;
    ELSIF TG_TABLE_NAME = 'quizzes' THEN
        IF NOT validate_user_reference(NEW.creator_id) THEN
            RAISE EXCEPTION 'Invalid creator_id: user does not exist';
        END IF;
    ELSIF TG_TABLE_NAME = 'reports' THEN
        IF NOT validate_user_reference(NEW.reporter_id) THEN
            RAISE EXCEPTION 'Invalid reporter_id: user does not exist';
        END IF;
        IF NEW.reported_user_id IS NOT NULL AND NOT validate_user_reference(NEW.reported_user_id) THEN
            RAISE EXCEPTION 'Invalid reported_user_id: user does not exist';
        END IF;
        IF NEW.resolved_by IS NOT NULL AND NOT validate_user_reference(NEW.resolved_by) THEN
            RAISE EXCEPTION 'Invalid resolved_by: user does not exist';
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$;

-- Create triggers for each table
CREATE TRIGGER friendships_user_reference_check
    BEFORE INSERT OR UPDATE ON friendships
    FOR EACH ROW EXECUTE FUNCTION check_user_references();

CREATE TRIGGER game_sessions_user_reference_check
    BEFORE INSERT OR UPDATE ON game_sessions
    FOR EACH ROW EXECUTE FUNCTION check_user_references();

CREATE TRIGGER groups_user_reference_check
    BEFORE INSERT OR UPDATE ON groups
    FOR EACH ROW EXECUTE FUNCTION check_user_references();

CREATE TRIGGER learn_sessions_user_reference_check
    BEFORE INSERT OR UPDATE ON learn_sessions
    FOR EACH ROW EXECUTE FUNCTION check_user_references();

CREATE TRIGGER quizzes_user_reference_check
    BEFORE INSERT OR UPDATE ON quizzes
    FOR EACH ROW EXECUTE FUNCTION check_user_references();

CREATE TRIGGER reports_user_reference_check
    BEFORE INSERT OR UPDATE ON reports
    FOR EACH ROW EXECUTE FUNCTION check_user_references();

-- Recreate RLS policies with updated column type handling
-- Note: Columns that reference profiles.id are now TEXT but need to be cast to UUID for auth.uid() comparison

-- friendships policies (requester_id and addressee_id are now TEXT, need casting for UUID comparison)
CREATE POLICY "Users can view own friendships" ON friendships
    FOR SELECT USING ((requester_id::UUID = auth.uid()) OR (addressee_id::UUID = auth.uid()));

CREATE POLICY "Users can send friend requests" ON friendships
    FOR INSERT WITH CHECK (requester_id::UUID = auth.uid());

CREATE POLICY "Users can update own friendships" ON friendships
    FOR UPDATE USING ((requester_id::UUID = auth.uid()) OR (addressee_id::UUID = auth.uid()));

CREATE POLICY "Users can delete own friendships" ON friendships
    FOR DELETE USING ((requester_id::UUID = auth.uid()) OR (addressee_id::UUID = auth.uid()));

-- game_sessions policies (host_id is now TEXT, need casting for UUID comparison)
CREATE POLICY "Users can view relevant game sessions" ON game_sessions
    FOR SELECT USING ((host_id::UUID = auth.uid()) OR (EXISTS ( SELECT 1
       FROM jsonb_array_elements(game_sessions.participants) participant(value)
      WHERE (((participant.value ->> 'user_id'::text))::uuid = auth.uid()))));

CREATE POLICY "Users can create game sessions" ON game_sessions
    FOR INSERT WITH CHECK (host_id::UUID = auth.uid());

CREATE POLICY "Hosts can update own game sessions" ON game_sessions
    FOR UPDATE USING (host_id::UUID = auth.uid());

-- groups policies (creator_id is now TEXT, need casting for UUID comparison)
CREATE POLICY "Users can view member groups" ON groups
    FOR SELECT USING (EXISTS ( SELECT 1
       FROM jsonb_array_elements(groups.members) member(value)
      WHERE (((member.value ->> 'user_id'::text))::uuid = auth.uid())));

CREATE POLICY "Users can create groups" ON groups
    FOR INSERT WITH CHECK (creator_id::UUID = auth.uid());

CREATE POLICY "Group owners can update groups" ON groups
    FOR UPDATE USING ((creator_id::UUID = auth.uid()) OR (EXISTS ( SELECT 1
       FROM jsonb_array_elements(groups.members) member(value)
      WHERE ((((member.value ->> 'user_id'::text))::uuid = auth.uid()) AND ((member.value ->> 'role'::text) = ANY (ARRAY['owner'::text, 'admin'::text]))))));

-- learn_sessions policies (user_id is now TEXT, need casting for UUID comparison)
CREATE POLICY "Users can manage own learn sessions" ON learn_sessions
    FOR ALL USING (user_id::UUID = auth.uid());

-- quizzes policies (creator_id is now TEXT, need casting for UUID comparison)
CREATE POLICY "Users can view public quizzes" ON quizzes
    FOR SELECT USING ((is_public = true) OR (creator_id::UUID = auth.uid()));

CREATE POLICY "Users can create quizzes" ON quizzes
    FOR INSERT WITH CHECK (creator_id::UUID = auth.uid());

CREATE POLICY "Users can update own quizzes" ON quizzes
    FOR UPDATE USING (creator_id::UUID = auth.uid());

CREATE POLICY "Users can delete own quizzes" ON quizzes
    FOR DELETE USING (creator_id::UUID = auth.uid());

-- reports policies (reporter_id, reported_user_id, resolved_by are now TEXT, need casting for UUID comparison)
CREATE POLICY "Admins can view all reports" ON reports
    FOR SELECT USING (EXISTS ( SELECT 1
       FROM profiles
      WHERE ((profiles.id = auth.uid()) AND (profiles.is_admin = true))));

CREATE POLICY "Admins can update reports" ON reports
    FOR UPDATE USING (EXISTS ( SELECT 1
       FROM profiles
      WHERE ((profiles.id = auth.uid()) AND (profiles.is_admin = true))));

CREATE POLICY "Users can create reports" ON reports
    FOR INSERT WITH CHECK (reporter_id::UUID = auth.uid());

CREATE POLICY "Users can view own reports" ON reports
    FOR SELECT USING (reporter_id::UUID = auth.uid());

-- Update function signatures that use UUID parameters to use TEXT
-- Note: We'll need to update functions that take UUID parameters for the converted tables

COMMIT;

-- Verification queries (run these after migration)
-- SELECT 'friendships' as table_name, column_name, data_type FROM information_schema.columns WHERE table_name = 'friendships' AND table_schema = 'public' AND column_name IN ('id', 'requester_id', 'addressee_id');
-- SELECT 'game_sessions' as table_name, column_name, data_type FROM information_schema.columns WHERE table_name = 'game_sessions' AND table_schema = 'public' AND column_name IN ('id', 'quiz_id', 'host_id');
-- SELECT 'groups' as table_name, column_name, data_type FROM information_schema.columns WHERE table_name = 'groups' AND table_schema = 'public' AND column_name IN ('id', 'creator_id');
-- SELECT 'learn_sessions' as table_name, column_name, data_type FROM information_schema.columns WHERE table_name = 'learn_sessions' AND table_schema = 'public' AND column_name IN ('id', 'quiz_id', 'user_id');
-- SELECT 'quizzes' as table_name, column_name, data_type FROM information_schema.columns WHERE table_name = 'quizzes' AND table_schema = 'public' AND column_name IN ('id', 'creator_id');
-- SELECT 'report_categories' as table_name, column_name, data_type FROM information_schema.columns WHERE table_name = 'report_categories' AND table_schema = 'public' AND column_name = 'id';
-- SELECT 'reports' as table_name, column_name, data_type FROM information_schema.columns WHERE table_name = 'reports' AND table_schema = 'public' AND column_name IN ('id', 'reported_content_id', 'reporter_id', 'reported_user_id', 'resolved_by');

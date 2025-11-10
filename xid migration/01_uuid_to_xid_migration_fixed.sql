-- Migration: Convert UUID columns to TEXT (XID) - Including profiles.id
-- Note: This migration converts profiles.id to XID and adds auth_user_id for auth.users reference
-- Updated: Uses XID generation for all ID columns including profiles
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

-- Drop existing XID triggers temporarily to avoid conflicts during migration
DROP TRIGGER IF EXISTS auto_generate_xid_profiles ON profiles;
DROP TRIGGER IF EXISTS auto_generate_xid_friendships ON friendships;
DROP TRIGGER IF EXISTS auto_generate_xid_game_sessions ON game_sessions;
DROP TRIGGER IF EXISTS auto_generate_xid_groups ON groups;
DROP TRIGGER IF EXISTS auto_generate_xid_learn_sessions ON learn_sessions;
DROP TRIGGER IF EXISTS auto_generate_xid_quizzes ON quizzes;
DROP TRIGGER IF EXISTS auto_generate_xid_report_categories ON report_categories;
DROP TRIGGER IF EXISTS auto_generate_xid_reports ON reports;

-- ============================================================================
-- STEP 0: MIGRATE PROFILES TABLE FIRST (since other tables reference it)
-- ============================================================================

-- Step 0.1: Add auth_user_id column to profiles if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'profiles' 
        AND column_name = 'auth_user_id'
    ) THEN
        ALTER TABLE profiles ADD COLUMN auth_user_id UUID;
        RAISE NOTICE 'Added auth_user_id column to profiles table';
    ELSE
        RAISE NOTICE 'auth_user_id column already exists in profiles table';
    END IF;
END $$;

-- Step 0.2: Migrate existing UUID values from id column to auth_user_id column
-- This preserves the connection to auth.users.id
UPDATE profiles 
SET auth_user_id = id::UUID
WHERE auth_user_id IS NULL;

-- Step 0.3: Make auth_user_id NOT NULL after migration
ALTER TABLE profiles ALTER COLUMN auth_user_id SET NOT NULL;

-- Step 0.4: Add unique constraint on auth_user_id
ALTER TABLE profiles ADD CONSTRAINT profiles_auth_user_id_unique UNIQUE (auth_user_id);

-- Step 0.5: Add foreign key constraint to auth.users if auth schema exists
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.schemata WHERE schema_name = 'auth') THEN
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'auth' AND table_name = 'users') THEN
            -- Add foreign key constraint
            ALTER TABLE profiles 
                ADD CONSTRAINT profiles_auth_user_id_fkey 
                FOREIGN KEY (auth_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
            RAISE NOTICE 'Added foreign key constraint: profiles.auth_user_id -> auth.users.id';
        ELSE
            RAISE NOTICE 'auth.users table not found, skipping foreign key constraint';
        END IF;
    ELSE
        RAISE NOTICE 'auth schema not found, skipping foreign key constraint';
    END IF;
EXCEPTION 
    WHEN duplicate_object THEN
        RAISE NOTICE 'Foreign key constraint already exists';
    WHEN OTHERS THEN
        RAISE NOTICE 'Could not create foreign key constraint: %', SQLERRM;
END $$;

-- Step 0.6: Convert profiles.id from UUID to TEXT (XID)
-- Generate new XID for existing profiles
ALTER TABLE profiles ADD COLUMN new_id TEXT DEFAULT generate_xid();

-- Update the new_id column with generated XID values
UPDATE profiles SET new_id = generate_xid() WHERE new_id IS NULL;

-- Drop the old id column and rename new_id to id
ALTER TABLE profiles DROP COLUMN id CASCADE;
ALTER TABLE profiles RENAME COLUMN new_id TO id;

-- Set id as NOT NULL and PRIMARY KEY
ALTER TABLE profiles ALTER COLUMN id SET NOT NULL;
ALTER TABLE profiles ADD PRIMARY KEY (id);

-- Set default value for future inserts
ALTER TABLE profiles ALTER COLUMN id SET DEFAULT generate_xid();

-- Step 0.7: Update profiles RLS policies to use auth_user_id instead of id
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON profiles;

-- Create new policies using auth_user_id
CREATE POLICY "Users can view own profile" ON profiles
    FOR SELECT USING (auth_user_id = auth.uid());

CREATE POLICY "Users can update own profile" ON profiles
    FOR UPDATE USING (auth_user_id = auth.uid());

CREATE POLICY "Users can insert own profile" ON profiles
    FOR INSERT WITH CHECK (auth_user_id = auth.uid());

-- Enable RLS on profiles table
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Step 0.8: Create trigger to automatically set auth_user_id and XID on insert
CREATE OR REPLACE FUNCTION set_profile_ids()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    -- Automatically set auth_user_id to current authenticated user if not provided
    IF NEW.auth_user_id IS NULL THEN
        NEW.auth_user_id := auth.uid();
    END IF;
    
    -- Generate new XID if not provided
    IF NEW.id IS NULL THEN
        NEW.id := generate_xid();
    END IF;
    
    RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_set_ids
    BEFORE INSERT ON profiles
    FOR EACH ROW EXECUTE FUNCTION set_profile_ids();

-- Step 0.9: Create helper functions for user lookups
CREATE OR REPLACE FUNCTION get_profile_by_auth_user_id(p_auth_user_id UUID)
RETURNS SETOF profiles
LANGUAGE sql
STABLE
AS $$
    SELECT * FROM profiles WHERE auth_user_id = p_auth_user_id;
$$;

CREATE OR REPLACE FUNCTION get_profile_id_by_auth_user_id(p_auth_user_id UUID)
RETURNS TEXT
LANGUAGE sql
STABLE
AS $$
    SELECT id FROM profiles WHERE auth_user_id = p_auth_user_id LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION get_auth_user_id_by_profile_id(p_profile_id TEXT)
RETURNS UUID
LANGUAGE sql
STABLE
AS $$
    SELECT auth_user_id FROM profiles WHERE id = p_profile_id LIMIT 1;
$$;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_profiles_auth_user_id ON profiles(auth_user_id);
CREATE INDEX IF NOT EXISTS idx_profiles_id ON profiles(id);

-- ============================================================================
-- STEP 1: CONVERT OTHER TABLES (now that profiles is ready)
-- ============================================================================

-- 1. Convert friendships table
ALTER TABLE friendships 
    ALTER COLUMN id TYPE TEXT USING generate_xid(),
    ALTER COLUMN requester_id TYPE TEXT USING requester_id::TEXT,
    ALTER COLUMN addressee_id TYPE TEXT USING addressee_id::TEXT;

-- Update default value for friendships.id to use XID
ALTER TABLE friendships ALTER COLUMN id SET DEFAULT generate_xid();

-- 2. Convert game_sessions table
ALTER TABLE game_sessions 
    ALTER COLUMN id TYPE TEXT USING generate_xid(),
    ALTER COLUMN quiz_id TYPE TEXT USING quiz_id::TEXT,
    ALTER COLUMN host_id TYPE TEXT USING host_id::TEXT;

-- Update default value for game_sessions.id to use XID
ALTER TABLE game_sessions ALTER COLUMN id SET DEFAULT generate_xid();

-- 3. Convert groups table
ALTER TABLE groups 
    ALTER COLUMN id TYPE TEXT USING generate_xid(),
    ALTER COLUMN creator_id TYPE TEXT USING creator_id::TEXT;

-- Update default value for groups.id to use XID
ALTER TABLE groups ALTER COLUMN id SET DEFAULT generate_xid();

-- 4. Convert learn_sessions table
ALTER TABLE learn_sessions 
    ALTER COLUMN id TYPE TEXT USING generate_xid(),
    ALTER COLUMN quiz_id TYPE TEXT USING quiz_id::TEXT,
    ALTER COLUMN user_id TYPE TEXT USING user_id::TEXT,
    ALTER COLUMN excluded_questions TYPE TEXT[] USING excluded_questions::TEXT[],
    ALTER COLUMN question_order TYPE TEXT[] USING question_order::TEXT[];

-- Update default value for learn_sessions.id to use XID
ALTER TABLE learn_sessions ALTER COLUMN id SET DEFAULT generate_xid();

-- 5. Convert quizzes table
ALTER TABLE quizzes 
    ALTER COLUMN id TYPE TEXT USING generate_xid(),
    ALTER COLUMN creator_id TYPE TEXT USING creator_id::TEXT;

-- Update default value for quizzes.id to use XID
ALTER TABLE quizzes ALTER COLUMN id SET DEFAULT generate_xid();

-- 6. Convert report_categories table
ALTER TABLE report_categories 
    ALTER COLUMN id TYPE TEXT USING generate_xid();

-- Update default value for report_categories.id to use XID
ALTER TABLE report_categories ALTER COLUMN id SET DEFAULT generate_xid();

-- 7. Convert reports table
ALTER TABLE reports 
    ALTER COLUMN id TYPE TEXT USING generate_xid(),
    ALTER COLUMN reported_content_id TYPE TEXT USING reported_content_id::TEXT,
    ALTER COLUMN reporter_id TYPE TEXT USING reporter_id::TEXT,
    ALTER COLUMN reported_user_id TYPE TEXT USING reported_user_id::TEXT,
    ALTER COLUMN resolved_by TYPE TEXT USING resolved_by::TEXT;

-- Update default value for reports.id to use XID
ALTER TABLE reports ALTER COLUMN id SET DEFAULT generate_xid();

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
    
    -- Check if the TEXT value can be cast to UUID and exists in profiles.auth_user_id
    BEGIN
        RETURN EXISTS (
            SELECT 1 FROM profiles 
            WHERE auth_user_id = user_id_text::UUID
        );
    EXCEPTION WHEN invalid_text_representation THEN
        RETURN FALSE; -- Invalid UUID format
    END;
END;
$$;

-- Create validation function for XID format
CREATE OR REPLACE FUNCTION validate_xid_format(xid_text TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
BEGIN
    IF xid_text IS NULL THEN
        RETURN TRUE; -- NULL is allowed for nullable columns
    END IF;
    
    -- XID should be exactly 20 characters and contain only valid base32 characters
    -- Using Crockford Base32: 0123456789abcdefghjkmnpqrstvwxyz
    RETURN LENGTH(xid_text) = 20 AND xid_text ~ '^[0-9a-hjkmnp-tv-z]{20}$';
END;
$$;

-- Create triggers to maintain referential integrity and XID format validation
CREATE OR REPLACE FUNCTION check_user_references_and_xid()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    -- Validate XID format for id column
    IF NOT validate_xid_format(NEW.id) THEN
        RAISE EXCEPTION 'Invalid XID format for id: %', NEW.id;
    END IF;
    
    -- Check the specific table and columns for user references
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
        -- Validate quiz_id XID format
        IF NOT validate_xid_format(NEW.quiz_id) THEN
            RAISE EXCEPTION 'Invalid XID format for quiz_id: %', NEW.quiz_id;
        END IF;
    ELSIF TG_TABLE_NAME = 'groups' THEN
        IF NOT validate_user_reference(NEW.creator_id) THEN
            RAISE EXCEPTION 'Invalid creator_id: user does not exist';
        END IF;
    ELSIF TG_TABLE_NAME = 'learn_sessions' THEN
        IF NOT validate_user_reference(NEW.user_id) THEN
            RAISE EXCEPTION 'Invalid user_id: user does not exist';
        END IF;
        -- Validate quiz_id XID format
        IF NOT validate_xid_format(NEW.quiz_id) THEN
            RAISE EXCEPTION 'Invalid XID format for quiz_id: %', NEW.quiz_id;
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
        -- Validate content_id XID format if provided
        IF NEW.reported_content_id IS NOT NULL AND NOT validate_xid_format(NEW.reported_content_id) THEN
            RAISE EXCEPTION 'Invalid XID format for reported_content_id: %', NEW.reported_content_id;
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$;

-- Create triggers for each table
CREATE TRIGGER friendships_user_reference_check
    BEFORE INSERT OR UPDATE ON friendships
    FOR EACH ROW EXECUTE FUNCTION check_user_references_and_xid();

CREATE TRIGGER game_sessions_user_reference_check
    BEFORE INSERT OR UPDATE ON game_sessions
    FOR EACH ROW EXECUTE FUNCTION check_user_references_and_xid();

CREATE TRIGGER groups_user_reference_check
    BEFORE INSERT OR UPDATE ON groups
    FOR EACH ROW EXECUTE FUNCTION check_user_references_and_xid();

CREATE TRIGGER learn_sessions_user_reference_check
    BEFORE INSERT OR UPDATE ON learn_sessions
    FOR EACH ROW EXECUTE FUNCTION check_user_references_and_xid();

CREATE TRIGGER quizzes_user_reference_check
    BEFORE INSERT OR UPDATE ON quizzes
    FOR EACH ROW EXECUTE FUNCTION check_user_references_and_xid();

CREATE TRIGGER reports_user_reference_check
    BEFORE INSERT OR UPDATE ON reports
    FOR EACH ROW EXECUTE FUNCTION check_user_references_and_xid();

-- Recreate XID generation triggers for all tables (profiles already has its own trigger)
CREATE TRIGGER auto_generate_xid_friendships
    BEFORE INSERT ON friendships
    FOR EACH ROW
    EXECUTE FUNCTION set_xid();

CREATE TRIGGER auto_generate_xid_game_sessions
    BEFORE INSERT ON game_sessions
    FOR EACH ROW
    EXECUTE FUNCTION set_xid();

CREATE TRIGGER auto_generate_xid_groups
    BEFORE INSERT ON groups
    FOR EACH ROW
    EXECUTE FUNCTION set_xid();

CREATE TRIGGER auto_generate_xid_learn_sessions
    BEFORE INSERT ON learn_sessions
    FOR EACH ROW
    EXECUTE FUNCTION set_xid();

CREATE TRIGGER auto_generate_xid_quizzes
    BEFORE INSERT ON quizzes
    FOR EACH ROW
    EXECUTE FUNCTION set_xid();

CREATE TRIGGER auto_generate_xid_report_categories
    BEFORE INSERT ON report_categories
    FOR EACH ROW
    EXECUTE FUNCTION set_xid();

CREATE TRIGGER auto_generate_xid_reports
    BEFORE INSERT ON reports
    FOR EACH ROW
    EXECUTE FUNCTION set_xid();

-- Recreate RLS policies with updated column type handling
-- Note: Columns that reference user IDs are now TEXT but need to be cast to UUID for auth.uid() comparison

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
      WHERE ((profiles.auth_user_id = auth.uid()) AND (profiles.is_admin = true))));

CREATE POLICY "Admins can update reports" ON reports
    FOR UPDATE USING (EXISTS ( SELECT 1
       FROM profiles
      WHERE ((profiles.auth_user_id = auth.uid()) AND (profiles.is_admin = true))));

CREATE POLICY "Users can create reports" ON reports
    FOR INSERT WITH CHECK (reporter_id::UUID = auth.uid());

CREATE POLICY "Users can view own reports" ON reports
    FOR SELECT USING (reporter_id::UUID = auth.uid());

COMMIT;

-- Verification queries (run these after migration)
-- SELECT 'profiles' as table_name, column_name, data_type FROM information_schema.columns WHERE table_name = 'profiles' AND table_schema = 'public' AND column_name IN ('id', 'auth_user_id');
-- SELECT 'friendships' as table_name, column_name, data_type FROM information_schema.columns WHERE table_name = 'friendships' AND table_schema = 'public' AND column_name IN ('id', 'requester_id', 'addressee_id');
-- SELECT 'game_sessions' as table_name, column_name, data_type FROM information_schema.columns WHERE table_name = 'game_sessions' AND table_schema = 'public' AND column_name IN ('id', 'quiz_id', 'host_id');
-- SELECT 'groups' as table_name, column_name, data_type FROM information_schema.columns WHERE table_name = 'groups' AND table_schema = 'public' AND column_name IN ('id', 'creator_id');
-- SELECT 'learn_sessions' as table_name, column_name, data_type FROM information_schema.columns WHERE table_name = 'learn_sessions' AND table_schema = 'public' AND column_name IN ('id', 'quiz_id', 'user_id');
-- SELECT 'quizzes' as table_name, column_name, data_type FROM information_schema.columns WHERE table_name = 'quizzes' AND table_schema = 'public' AND column_name IN ('id', 'creator_id');
-- SELECT 'report_categories' as table_name, column_name, data_type FROM information_schema.columns WHERE table_name = 'report_categories' AND table_schema = 'public' AND column_name = 'id';
-- SELECT 'reports' as table_name, column_name, data_type FROM information_schema.columns WHERE table_name = 'reports' AND table_schema = 'public' AND column_name IN ('id', 'reported_content_id', 'reporter_id', 'reported_user_id', 'resolved_by');

-- Test XID generation
-- SELECT generate_xid() as test_xid_1, generate_xid() as test_xid_2, generate_xid() as test_xid_3;

-- Test helper functions
-- SELECT get_profile_id_by_auth_user_id(auth.uid()) as profile_id;
-- SELECT get_auth_user_id_by_profile_id('some-profile-xid') as auth_user_id;

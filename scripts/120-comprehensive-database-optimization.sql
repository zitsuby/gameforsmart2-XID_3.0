-- ==========================================
-- COMPREHENSIVE DATABASE OPTIMIZATION (Updated)
-- ==========================================
-- Combined migration script that includes:
-- 1. JSON structure optimization for game sessions
-- 2. Friends system schema and enhancements
-- 3. Groups table structure optimization with simplified settings
-- 4. Database functions updates
-- 5. Triggers and constraints
-- 6. Settings structure simplification (integrated from script 121)
-- 
-- Created: 2024-12-19
-- Updated: 2025-09-30 (integrated simplified settings structure)
-- Purpose: Consolidate multiple optimization scripts into one comprehensive migration
-- ==========================================

BEGIN;

-- ==========================================
-- SECTION 1: JSON STRUCTURE OPTIMIZATION
-- ==========================================

-- Add new JSONB column for storing selected questions if not exists
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'game_sessions' AND column_name = 'current_questions'
    ) THEN
        ALTER TABLE game_sessions 
        ADD COLUMN current_questions JSONB DEFAULT '[]'::jsonb;
        RAISE NOTICE 'Added current_questions JSONB column to game_sessions table';
    END IF;
END $$;

-- Function to select and shuffle questions for a game session
CREATE OR REPLACE FUNCTION select_questions_for_session(
    p_quiz_id UUID,
    p_session_id UUID,
    p_question_limit TEXT DEFAULT 'all'
)
RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
    all_questions JSONB;
    selected_questions JSONB := '[]'::jsonb;
    question_count INTEGER;
    limit_number INTEGER;
    session_seed TEXT;
BEGIN
    -- Get all questions from the quiz (new structure)
    SELECT questions INTO all_questions
    FROM quizzes 
    WHERE id = p_quiz_id;
    
    IF all_questions IS NULL THEN
        RETURN '[]'::jsonb;
    END IF;
    
    question_count := jsonb_array_length(all_questions);
    
    -- Handle question limit
    IF p_question_limit = 'all' OR p_question_limit IS NULL THEN
        RETURN all_questions;
    END IF;
    
    -- Parse question limit
    BEGIN
        limit_number := p_question_limit::integer;
    EXCEPTION WHEN OTHERS THEN
        RETURN all_questions;
    END;
    
    -- If limit >= total questions, return all
    IF limit_number >= question_count THEN
        RETURN all_questions;
    END IF;
    
    -- Create session seed for consistent selection
    session_seed := p_session_id::text;
    
    -- Select questions using deterministic random based on session ID
    WITH numbered_questions AS (
        SELECT 
            value as question,
            row_number() OVER () - 1 as original_index
        FROM jsonb_array_elements(all_questions)
    ),
    seeded_random AS (
        SELECT 
            question,
            original_index,
            -- Generate deterministic "random" number based on session_seed + index
            (('x' || substr(md5(session_seed || original_index::text), 1, 8))::bit(32)::int) as random_seed
        FROM numbered_questions
    ),
    selected_indices AS (
        SELECT question, original_index
        FROM seeded_random
        ORDER BY random_seed
        LIMIT limit_number
    )
    SELECT jsonb_agg(question ORDER BY original_index) INTO selected_questions
    FROM selected_indices;
    
    RETURN COALESCE(selected_questions, '[]'::jsonb);
END;
$$;

-- Drop all existing versions of shuffle functions to avoid conflicts
DROP FUNCTION IF EXISTS shuffle_questions_for_player(JSONB, TEXT);
DROP FUNCTION IF EXISTS shuffle_questions_for_player(JSONB, UUID);
DROP FUNCTION IF EXISTS shuffle_answers_for_player(JSONB, TEXT);
DROP FUNCTION IF EXISTS shuffle_answers_for_player(JSONB, UUID);

-- Function to shuffle questions for individual players
CREATE OR REPLACE FUNCTION shuffle_questions_for_player(
    p_questions JSONB,
    p_participant_id TEXT
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    shuffled_questions JSONB := '[]'::jsonb;
    participant_seed TEXT;
BEGIN
    -- Input validation
    IF p_questions IS NULL OR jsonb_array_length(p_questions) = 0 THEN
        RETURN '[]'::jsonb;
    END IF;
    
    IF p_participant_id IS NULL OR trim(p_participant_id) = '' THEN
        RETURN p_questions;
    END IF;
    
    -- Create participant seed for consistent shuffling
    participant_seed := trim(p_participant_id);
    
    -- Shuffle questions using deterministic random based on participant ID
    WITH numbered_questions AS (
        SELECT 
            value as question,
            row_number() OVER () - 1 as original_index
        FROM jsonb_array_elements(p_questions)
    ),
    seeded_random AS (
        SELECT 
            question,
            original_index,
            -- Generate deterministic "random" number for shuffling
            ABS(
                ('x' || substr(
                    md5(participant_seed || '_question_' || original_index::text), 
                    1, 8
                ))::bit(32)::int
            ) as random_seed
        FROM numbered_questions
    )
    SELECT jsonb_agg(question ORDER BY random_seed) INTO shuffled_questions
    FROM seeded_random;
    
    RETURN COALESCE(shuffled_questions, p_questions);
    
EXCEPTION
    WHEN OTHERS THEN
        -- Return original questions if shuffling fails
        RETURN p_questions;
END;
$$;

-- Update existing sessions to have empty current_questions if null
UPDATE game_sessions SET current_questions = '[]'::jsonb WHERE current_questions IS NULL;

-- Make current_questions NOT NULL
ALTER TABLE game_sessions ALTER COLUMN current_questions SET NOT NULL;

-- Add index for better performance
CREATE INDEX IF NOT EXISTS idx_game_sessions_current_questions ON game_sessions USING GIN (current_questions);

-- ==========================================
-- SECTION 2: SCORE CALCULATION FUNCTIONS
-- ==========================================

-- Drop all existing versions of calculate_score function to avoid conflicts
DROP FUNCTION IF EXISTS calculate_score(TEXT, TEXT);
DROP FUNCTION IF EXISTS calculate_score(UUID, UUID);
DROP FUNCTION IF EXISTS calculate_score(TEXT, TEXT, INTEGER);
DROP FUNCTION IF EXISTS calculate_score(UUID, UUID, INTEGER);

-- Updated calculate_score function for simplified responses structure
CREATE OR REPLACE FUNCTION calculate_score(
    session_id_input TEXT,
    participant_id_input TEXT
) RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    total_score INTEGER := 0;
    session_record RECORD;
    response_item JSONB;
    question_item JSONB;
    correct_answer_id TEXT;
    base_points INTEGER;
    participant_responses JSONB[];
    session_questions JSONB[];
    participant_group JSONB;
BEGIN
    -- Get session data
    SELECT responses, current_questions, participants
    INTO session_record
    FROM game_sessions 
    WHERE id = session_id_input::uuid;
    
    IF session_record IS NULL THEN
        RETURN 0;
    END IF;
    
    -- Extract participant responses - handle optimized structure
    IF jsonb_typeof(session_record.responses) = 'array' AND jsonb_array_length(session_record.responses) > 0 THEN
        -- Look for participant in optimized structure
        -- Structure: [{"participant": "uuid", "answers": [...]}]
        SELECT participant INTO participant_group
        FROM jsonb_array_elements(session_record.responses) participant
        WHERE participant->>'participant' = participant_id_input;
        
        IF participant_group IS NOT NULL AND participant_group->'answers' IS NOT NULL THEN
            -- Found optimized structure with 'answers' field
            SELECT ARRAY(
                SELECT value 
                FROM jsonb_array_elements(participant_group->'answers')
            ) INTO participant_responses;
        ELSE
            -- Try legacy structure
            SELECT ARRAY(
                SELECT value 
                FROM jsonb_array_elements(session_record.responses) 
                WHERE value->>'participant_id' = participant_id_input
            ) INTO participant_responses;
        END IF;
    ELSE
        -- Empty or invalid responses
        participant_responses := '{}';
    END IF;
    
    -- Get session questions
    IF session_record.current_questions IS NOT NULL AND jsonb_array_length(session_record.current_questions) > 0 THEN
        SELECT ARRAY(SELECT value FROM jsonb_array_elements(session_record.current_questions)) INTO session_questions;
    ELSE
        -- Fallback to quiz table
        SELECT ARRAY(
            SELECT value 
            FROM quizzes q, jsonb_array_elements(q.questions) 
            WHERE q.id = (SELECT quiz_id FROM game_sessions WHERE id = session_id_input::uuid)
        ) INTO session_questions;
    END IF;
    
    -- Calculate score from responses
    FOREACH response_item IN ARRAY participant_responses
    LOOP
        -- Find corresponding question
        SELECT q INTO question_item
        FROM unnest(session_questions) q
        WHERE q->>'id' = response_item->>'question_id';
        
        IF question_item IS NOT NULL THEN
            -- Get correct answer ID (support both old and new question structures)
            IF question_item->>'correct' IS NOT NULL THEN
                -- New optimized structure
                correct_answer_id := question_item->>'correct';
            ELSE
                -- Old structure - find correct answer
                SELECT answer->>'id' INTO correct_answer_id
                FROM jsonb_array_elements(question_item->'answers') answer
                WHERE (answer->>'is_correct')::boolean = true;
            END IF;
            
            -- Get question points (use actual points from question)
            base_points := COALESCE((question_item->>'points')::INTEGER, 10);
            
            -- Award points for correct answers only (no time bonus since timing is removed)
            IF response_item->>'answer_id' = correct_answer_id THEN
                total_score := total_score + base_points;
            END IF;
        END IF;
    END LOOP;
    
    -- Update participant score in participants JSONB
    UPDATE game_sessions 
    SET participants = (
        SELECT jsonb_agg(
            CASE 
                WHEN participant->>'id' = participant_id_input 
                THEN jsonb_set(participant, '{score}', to_jsonb(total_score))
                ELSE participant
            END
        )
        FROM jsonb_array_elements(participants) participant
    )
    WHERE id = session_id_input::uuid;
    
    RETURN total_score;
    
EXCEPTION
    WHEN OTHERS THEN
        RETURN 0;
END;
$$;

-- Drop all existing versions of get_game_leaderboard function to avoid conflicts
DROP FUNCTION IF EXISTS get_game_leaderboard(TEXT);
DROP FUNCTION IF EXISTS get_game_leaderboard(UUID);
DROP FUNCTION IF EXISTS get_game_leaderboard(TEXT, INTEGER);
DROP FUNCTION IF EXISTS get_game_leaderboard(UUID, INTEGER);

-- Updated get_game_leaderboard function with total completion time
CREATE OR REPLACE FUNCTION get_game_leaderboard(p_session_id TEXT)
RETURNS TABLE (
    participant_id TEXT,
    nickname TEXT,
    score INTEGER,
    rank INTEGER,
    user_id TEXT,
    avatar_url TEXT,
    total_completion_time INTEGER -- in seconds, null if not completed
) 
LANGUAGE plpgsql
AS $$
DECLARE
    session_record RECORD;
    participant_record RECORD;
    current_rank INTEGER := 1;
    previous_score INTEGER := -1;
    previous_time INTEGER := -1;
    rank_counter INTEGER := 0;
BEGIN
    -- Get session data
    SELECT gs.participants 
    INTO session_record
    FROM game_sessions gs 
    WHERE gs.id = p_session_id;
    
    IF session_record IS NULL THEN
        RAISE EXCEPTION 'Session not found: %', p_session_id;
    END IF;

    -- Create temporary table to store participants with calculated total time
    CREATE TEMP TABLE temp_participants AS
    SELECT 
        p.value->>'id' as participant_id,
        p.value->>'nickname' as nickname,
        COALESCE((p.value->>'score')::INTEGER, 0) as score,
        p.value->>'user_id' as user_id,
        p.value->>'started' as started_time,
        p.value->>'ended' as ended_time,
        CASE 
            WHEN p.value->>'started' IS NOT NULL 
                 AND p.value->>'ended' IS NOT NULL 
                 AND p.value->>'started' != 'null' 
                 AND p.value->>'ended' != 'null'
            THEN EXTRACT(EPOCH FROM (
                (p.value->>'ended')::TIMESTAMP - (p.value->>'started')::TIMESTAMP
            ))::INTEGER
            ELSE NULL
        END as total_completion_time
    FROM jsonb_array_elements(session_record.participants) as p;

    -- Return results with proper ranking
    -- Sort by score DESC, then by total_completion_time ASC (faster wins), then by nickname
    FOR participant_record IN 
        SELECT 
            tp.participant_id,
            tp.nickname,
            tp.score,
            tp.user_id,
            tp.total_completion_time,
            -- Get avatar from profiles table if user_id exists
            COALESCE(prof.avatar_url, null) as avatar_url
        FROM temp_participants tp
        LEFT JOIN profiles prof ON tp.user_id = prof.id
        ORDER BY 
            tp.score DESC,
            CASE 
                WHEN tp.total_completion_time IS NULL THEN 1 
                ELSE 0 
            END,
            tp.total_completion_time ASC,
            tp.nickname ASC
    LOOP
        rank_counter := rank_counter + 1;
        
        -- Update rank only if score or time is different from previous participant
        IF participant_record.score != previous_score OR 
           COALESCE(participant_record.total_completion_time, -1) != previous_time THEN
            current_rank := rank_counter;
        END IF;
        
        -- Return the participant data
        participant_id := participant_record.participant_id;
        nickname := participant_record.nickname;
        score := participant_record.score;
        rank := current_rank;
        user_id := participant_record.user_id;
        avatar_url := participant_record.avatar_url;
        total_completion_time := participant_record.total_completion_time;
        
        RETURN NEXT;
        
        -- Update previous values for next iteration
        previous_score := participant_record.score;
        previous_time := COALESCE(participant_record.total_completion_time, -1);
    END LOOP;

    -- Clean up temp table
    DROP TABLE temp_participants;
    
    RETURN;
END;
$$;

-- ==========================================
-- SECTION 3: FRIENDS SYSTEM SCHEMA
-- ==========================================

-- Create friendship status enum
DO $$ BEGIN
    CREATE TYPE friendship_status AS ENUM ('pending', 'accepted', 'blocked', 'declined');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Create friendships table
CREATE TABLE IF NOT EXISTS friendships (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    requester_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    addressee_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    status friendship_status DEFAULT 'pending',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Ensure a user can't send multiple friend requests to the same person
    UNIQUE(requester_id, addressee_id),
    
    -- Ensure a user can't befriend themselves
    CHECK (requester_id != addressee_id)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_friendships_requester_id ON friendships(requester_id);
CREATE INDEX IF NOT EXISTS idx_friendships_addressee_id ON friendships(addressee_id);
CREATE INDEX IF NOT EXISTS idx_friendships_status ON friendships(status);
CREATE INDEX IF NOT EXISTS idx_friendships_created_at ON friendships(created_at);

-- Drop existing friends system functions to avoid conflicts
DROP FUNCTION IF EXISTS get_mutual_friends_count(UUID, UUID);
DROP FUNCTION IF EXISTS get_friendship_status(UUID, UUID);
DROP FUNCTION IF EXISTS get_friends_list(UUID, TEXT, INTEGER, INTEGER);
DROP FUNCTION IF EXISTS get_friend_requests(UUID, TEXT);
DROP FUNCTION IF EXISTS get_friend_suggestions(UUID, INTEGER);
DROP FUNCTION IF EXISTS get_friend_suggestions_enhanced(UUID, INTEGER);
DROP FUNCTION IF EXISTS send_friend_request_safe(UUID, UUID);
DROP FUNCTION IF EXISTS can_send_friend_request(UUID, UUID);

-- Function to get mutual friends count
CREATE OR REPLACE FUNCTION get_mutual_friends_count(user1_id UUID, user2_id UUID)
RETURNS INTEGER AS $$
DECLARE
    mutual_count INTEGER;
BEGIN
    SELECT COUNT(*)
    INTO mutual_count
    FROM (
        -- Get friends of user1
        SELECT CASE 
            WHEN requester_id = user1_id THEN addressee_id 
            ELSE requester_id 
        END as friend_id
        FROM friendships 
        WHERE (requester_id = user1_id OR addressee_id = user1_id) 
        AND status = 'accepted'
        
        INTERSECT
        
        -- Get friends of user2
        SELECT CASE 
            WHEN requester_id = user2_id THEN addressee_id 
            ELSE requester_id 
        END as friend_id
        FROM friendships 
        WHERE (requester_id = user2_id OR addressee_id = user2_id) 
        AND status = 'accepted'
    ) mutual_friends;
    
    RETURN COALESCE(mutual_count, 0);
END;
$$ LANGUAGE plpgsql;

-- Function to check friendship status between two users
CREATE OR REPLACE FUNCTION get_friendship_status(user1_id UUID, user2_id UUID)
RETURNS TABLE(status friendship_status, is_requester BOOLEAN, friendship_id UUID) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        f.status,
        (f.requester_id = user1_id) as is_requester,
        f.id as friendship_id
    FROM friendships f
    WHERE (f.requester_id = user1_id AND f.addressee_id = user2_id)
       OR (f.requester_id = user2_id AND f.addressee_id = user1_id);
END;
$$ LANGUAGE plpgsql;

-- Function to get friends list with pagination (includes friendship_id)
CREATE OR REPLACE FUNCTION get_friends_list(
    user_id UUID,
    search_query TEXT DEFAULT '',
    limit_count INTEGER DEFAULT 20,
    offset_count INTEGER DEFAULT 0
)
RETURNS TABLE(
    friend_id UUID,
    username TEXT,
    fullname TEXT,
    avatar_url TEXT,
    last_active TIMESTAMP WITH TIME ZONE,
    mutual_friends_count INTEGER,
    is_online BOOLEAN,
    friendship_id UUID
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        CASE 
            WHEN f.requester_id = user_id THEN f.addressee_id 
            ELSE f.requester_id 
        END as friend_id,
        p.username,
        p.fullname,
        p.avatar_url,
        p.last_active,
        get_mutual_friends_count(user_id, 
            CASE 
                WHEN f.requester_id = user_id THEN f.addressee_id 
                ELSE f.requester_id 
            END
        ) as mutual_friends_count,
        (p.last_active > NOW() - INTERVAL '15 minutes') as is_online,
        f.id as friendship_id
    FROM friendships f
    JOIN profiles p ON p.id = CASE 
        WHEN f.requester_id = user_id THEN f.addressee_id 
        ELSE f.requester_id 
    END
    WHERE (f.requester_id = user_id OR f.addressee_id = user_id)
    AND f.status = 'accepted'
    AND (
        search_query = '' OR 
        p.username ILIKE '%' || search_query || '%' OR 
        p.fullname ILIKE '%' || search_query || '%'
    )
    ORDER BY p.last_active DESC, p.username ASC
    LIMIT limit_count OFFSET offset_count;
END;
$$ LANGUAGE plpgsql;

-- Function to get friend requests (pending)
CREATE OR REPLACE FUNCTION get_friend_requests(
    user_id UUID,
    request_type TEXT DEFAULT 'received' -- 'received', 'sent'
)
RETURNS TABLE(
    friendship_id UUID,
    user_id_result UUID,
    username TEXT,
    fullname TEXT,
    avatar_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE,
    mutual_friends_count INTEGER
) AS $$
BEGIN
    IF request_type = 'received' THEN
        RETURN QUERY
        SELECT 
            f.id as friendship_id,
            f.requester_id as user_id_result,
            p.username,
            p.fullname,
            p.avatar_url,
            f.created_at,
            get_mutual_friends_count(user_id, f.requester_id) as mutual_friends_count
        FROM friendships f
        JOIN profiles p ON p.id = f.requester_id
        WHERE f.addressee_id = user_id AND f.status = 'pending'
        ORDER BY f.created_at DESC;
    ELSE
        RETURN QUERY
        SELECT 
            f.id as friendship_id,
            f.addressee_id as user_id_result,
            p.username,
            p.fullname,
            p.avatar_url,
            f.created_at,
            get_mutual_friends_count(user_id, f.addressee_id) as mutual_friends_count
        FROM friendships f
        JOIN profiles p ON p.id = f.addressee_id
        WHERE f.requester_id = user_id AND f.status = 'pending'
        ORDER BY f.created_at DESC;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Enhanced function to get friend suggestions (excludes declined)
CREATE OR REPLACE FUNCTION get_friend_suggestions_enhanced(
    user_id UUID,
    limit_count INTEGER DEFAULT 10
)
RETURNS TABLE(
    suggested_user_id UUID,
    username TEXT,
    fullname TEXT,
    avatar_url TEXT,
    mutual_friends_count INTEGER,
    common_groups_count INTEGER
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        p.id as suggested_user_id,
        p.username,
        p.fullname,
        p.avatar_url,
        get_mutual_friends_count(user_id, p.id) as mutual_friends_count,
        0 as common_groups_count
    FROM profiles p
    WHERE p.id != user_id
    AND p.id NOT IN (
        -- Exclude existing friends and pending/blocked (but NOT declined)
        SELECT CASE 
            WHEN f.requester_id = user_id THEN f.addressee_id 
            ELSE f.requester_id 
        END
        FROM friendships f
        WHERE (f.requester_id = user_id OR f.addressee_id = user_id)
        AND f.status IN ('accepted', 'pending', 'blocked')
        -- Note: 'declined' is NOT excluded, so declined users can appear in suggestions
    )
    AND get_mutual_friends_count(user_id, p.id) > 0
    ORDER BY get_mutual_friends_count(user_id, p.id) DESC, p.username ASC
    LIMIT limit_count;
END;
$$ LANGUAGE plpgsql;

-- Function to safely send friend request (handles declined status)
CREATE OR REPLACE FUNCTION send_friend_request_safe(
    requester_id UUID,
    addressee_id UUID
)
RETURNS TABLE(
    success BOOLEAN,
    message TEXT,
    friendship_id UUID
) AS $$
DECLARE
    existing_friendship_id UUID;
    existing_status friendship_status;
    new_friendship_id UUID;
BEGIN
    -- Check for existing friendship
    SELECT id, status INTO existing_friendship_id, existing_status
    FROM friendships
    WHERE (requester_id = requester_id AND addressee_id = addressee_id)
       OR (requester_id = addressee_id AND addressee_id = requester_id);
    
    -- If declined, delete the old record first
    IF existing_status = 'declined' THEN
        DELETE FROM friendships WHERE id = existing_friendship_id;
    ELSIF existing_status IS NOT NULL THEN
        -- Return error for other existing statuses
        RETURN QUERY SELECT FALSE, 
            CASE 
                WHEN existing_status = 'pending' THEN 'Friend request already sent'
                WHEN existing_status = 'accepted' THEN 'You are already friends'
                WHEN existing_status = 'blocked' THEN 'This friendship is blocked'
                ELSE 'Friendship already exists'
            END,
            NULL::UUID;
        RETURN;
    END IF;
    
    -- Create new friendship
    INSERT INTO friendships (requester_id, addressee_id, status)
    VALUES (requester_id, addressee_id, 'pending')
    RETURNING id INTO new_friendship_id;
    
    RETURN QUERY SELECT TRUE, 'Friend request sent successfully', new_friendship_id;
END;
$$ LANGUAGE plpgsql;

-- ==========================================
-- SECTION 4: GROUPS TABLE OPTIMIZATION
-- ==========================================

-- Add JSONB columns to groups table if they don't exist
DO $$ 
BEGIN
    -- Add members column if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'groups' AND column_name = 'members'
    ) THEN
        ALTER TABLE public.groups ADD COLUMN members JSONB DEFAULT '[]'::jsonb;
        RAISE NOTICE 'Added members JSONB column to groups table';
    END IF;
    
    -- Add join_requests column if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'groups' AND column_name = 'join_requests'
    ) THEN
        ALTER TABLE public.groups ADD COLUMN join_requests JSONB DEFAULT '[]'::jsonb;
        RAISE NOTICE 'Added join_requests JSONB column to groups table';
    END IF;
    
    -- Add settings column if missing
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'groups' AND column_name = 'settings'
    ) THEN
        ALTER TABLE public.groups ADD COLUMN settings JSONB DEFAULT '{
            "members_can_invite": false,
            "admins_approval": true,
            "is_public": false,
            "max_members": "50"
        }'::jsonb;
        RAISE NOTICE 'Added settings JSONB column to groups table';
    END IF;
END $$;

-- Function to optimize groups table structure
CREATE OR REPLACE FUNCTION optimize_groups_table_structure()
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
    group_record RECORD;
    new_settings JSONB;
    migrated_count INTEGER := 0;
BEGIN
    RAISE NOTICE 'Starting groups table structure optimization...';
    
    -- First, migrate existing data to new settings structure
    FOR group_record IN 
        SELECT 
            id,
            name,
            max_members,
            is_public,
            settings,
            COALESCE(is_active, true) as is_active
        FROM groups
        WHERE COALESCE(is_active, true) = true -- Include all active groups
    LOOP
        -- Extract current settings values with fallbacks (simplified structure)
        new_settings := jsonb_build_object(
            'members_can_invite', 
            COALESCE((group_record.settings->>'members_can_add_members')::boolean, 
                     (group_record.settings->>'members_can_invite')::boolean, false),
            
            'admins_approval', 
            COALESCE((group_record.settings->>'admins_must_approve_members')::boolean,
                     (group_record.settings->>'admins_approval')::boolean,
                     CASE WHEN group_record.is_public THEN false ELSE true END),
            
            'is_public', 
            COALESCE((group_record.settings->>'is_public')::boolean, group_record.is_public, false),
            
            'max_members', 
            CASE 
                WHEN group_record.settings->>'max_members' IS NOT NULL THEN group_record.settings->>'max_members'
                WHEN group_record.max_members IS NOT NULL THEN group_record.max_members::text
                ELSE '50'
            END
        );
        
        -- Update the group with new settings structure
        UPDATE groups 
        SET settings = new_settings
        WHERE id = group_record.id;
        
        migrated_count := migrated_count + 1;
        
        IF migrated_count % 10 = 0 THEN
            RAISE NOTICE 'Migrated % groups...', migrated_count;
        END IF;
    END LOOP;
    
    RAISE NOTICE 'Successfully migrated % groups to new settings structure', migrated_count;
END;
$$;

-- Execute the groups optimization
SELECT optimize_groups_table_structure();

-- Drop the migration function
DROP FUNCTION optimize_groups_table_structure();

-- ==========================================
-- SECTION 4B: SIMPLIFY EXISTING GROUPS SETTINGS
-- ==========================================

-- Update existing groups to use simplified settings structure (remove members_can_edit_group_info)
-- This ensures compatibility with the new simplified constraint
UPDATE groups 
SET settings = jsonb_build_object(
  'is_public', COALESCE((settings->>'is_public')::boolean, false),
  'max_members', COALESCE(settings->>'max_members', '50'),
  'admins_approval', COALESCE((settings->>'admins_approval')::boolean, true),
  'members_can_invite', COALESCE((settings->>'members_can_invite')::boolean, false)
)
WHERE settings IS NOT NULL;

-- Update groups with NULL settings to use default simplified structure
UPDATE groups 
SET settings = '{"is_public": false, "max_members": "50", "admins_approval": true, "members_can_invite": false}'::jsonb
WHERE settings IS NULL;

-- Update default value for settings column to use simplified structure
ALTER TABLE groups ALTER COLUMN settings SET DEFAULT '{"is_public": false, "max_members": "50", "admins_approval": true, "members_can_invite": false}'::jsonb;

-- Verify data integrity after settings simplification
DO $$
DECLARE
  invalid_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO invalid_count
  FROM groups
  WHERE NOT (
    (settings ? 'members_can_invite'::text)
    and (settings ? 'admins_approval'::text)
    and (settings ? 'is_public'::text)
    and (settings ? 'max_members'::text)
    and (jsonb_typeof((settings -> 'members_can_invite'::text)) = 'boolean'::text)
    and (jsonb_typeof((settings -> 'admins_approval'::text)) = 'boolean'::text)
    and (jsonb_typeof((settings -> 'is_public'::text)) = 'boolean'::text)
    and (jsonb_typeof((settings -> 'max_members'::text)) = 'string'::text)
  );
  
  IF invalid_count > 0 THEN
    RAISE EXCEPTION 'Settings simplification failed: % groups have invalid settings structure', invalid_count;
  END IF;
  
  RAISE NOTICE 'Settings simplification successful: All groups have valid simplified settings structure';
END $$;

-- Remove obsolete columns from groups table
DO $$
BEGIN
    -- Drop columns that are no longer needed (with error handling)
    BEGIN
        ALTER TABLE groups DROP COLUMN IF EXISTS messages;
    EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'Column messages does not exist or cannot be dropped';
    END;
    
    BEGIN
        ALTER TABLE groups DROP COLUMN IF EXISTS kicked_members;
    EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'Column kicked_members does not exist or cannot be dropped';
    END;
    
    BEGIN
        ALTER TABLE groups DROP COLUMN IF EXISTS is_active;
    EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'Column is_active does not exist or cannot be dropped';
    END;
    
    BEGIN
        ALTER TABLE groups DROP COLUMN IF EXISTS max_members;
    EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'Column max_members does not exist or cannot be dropped';
    END;
    
    BEGIN
        ALTER TABLE groups DROP COLUMN IF EXISTS is_public;
    EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'Column is_public does not exist or cannot be dropped';
    END;
END $$;

-- Function to ensure creator is added as owner and default settings are set
CREATE OR REPLACE FUNCTION ensure_creator_as_owner()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    creator_username TEXT;
    creator_member JSONB;
    existing_members JSONB;
BEGIN
    -- Only process if this is a new group creation
    IF TG_OP = 'INSERT' THEN
        -- Get creator's username from profiles table
        SELECT username INTO creator_username
        FROM profiles
        WHERE id = NEW.creator_id;
        
        -- Fallback if username not found
        IF creator_username IS NULL THEN
            -- Try to get email from auth.users table
            SELECT COALESCE(
                SPLIT_PART(email, '@', 1),
                'User'
            ) INTO creator_username
            FROM auth.users
            WHERE id = NEW.creator_id;
            
            -- Final fallback
            IF creator_username IS NULL THEN
                creator_username := 'User';
            END IF;
        END IF;
        
        -- Create creator member object
        creator_member := jsonb_build_object(
            'user_id', NEW.creator_id,
            'username', creator_username,
            'role', 'owner'
        );
        
        -- Check if members array exists and if creator is already in it
        existing_members := COALESCE(NEW.members, '[]'::jsonb);
        
        -- Check if creator is already in members array
        IF NOT EXISTS (
            SELECT 1
            FROM jsonb_array_elements(existing_members) as member
            WHERE member->>'user_id' = NEW.creator_id::text
        ) THEN
            -- Add creator as owner to members array
            NEW.members := existing_members || jsonb_build_array(creator_member);
        END IF;
        
        -- Ensure settings JSONB exists with default values if not provided (simplified structure)
        IF NEW.settings IS NULL THEN
            NEW.settings := jsonb_build_object(
                'members_can_invite', false,
                'admins_approval', true,
                'is_public', false,
                'max_members', '50'
            );
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$;

-- Create trigger to run before insert on groups table
DROP TRIGGER IF EXISTS trigger_ensure_creator_as_owner ON groups;

CREATE TRIGGER trigger_ensure_creator_as_owner
    BEFORE INSERT ON groups
    FOR EACH ROW
    EXECUTE FUNCTION ensure_creator_as_owner();

-- ==========================================
-- SECTION 5: INDEXES AND CONSTRAINTS
-- ==========================================

-- Create indexes on JSONB columns for better performance
CREATE INDEX IF NOT EXISTS idx_groups_members_user_id 
ON groups USING GIN ((members));

CREATE INDEX IF NOT EXISTS idx_groups_join_requests_status 
ON groups USING GIN ((join_requests));

CREATE INDEX IF NOT EXISTS idx_groups_settings_is_public 
ON groups USING GIN ((settings->'is_public'));

CREATE INDEX IF NOT EXISTS idx_groups_settings_admins_approval 
ON groups USING GIN ((settings->'admins_approval'));

-- Add data integrity constraints
DO $$
BEGIN
    -- Add check constraint for max_members values (10-100, multiples of 10)
    BEGIN
        ALTER TABLE groups ADD CONSTRAINT check_max_members_in_settings 
        CHECK (
            settings ? 'max_members' 
            AND (settings->>'max_members')::int >= 10 
            AND (settings->>'max_members')::int <= 100 
            AND (settings->>'max_members')::int % 10 = 0
        );
    EXCEPTION WHEN duplicate_object THEN
        RAISE NOTICE 'Constraint check_max_members_in_settings already exists';
    END;
    
    -- Add check constraint for boolean fields (simplified structure)
    BEGIN
        -- Drop existing constraint first if it exists
        ALTER TABLE groups DROP CONSTRAINT IF EXISTS check_settings_structure;
        
        -- Add simplified constraint without members_can_edit_group_info
        ALTER TABLE groups ADD CONSTRAINT check_settings_structure 
        CHECK (
            settings ? 'members_can_invite'
            AND settings ? 'admins_approval'
            AND settings ? 'is_public'
            AND settings ? 'max_members'
            AND jsonb_typeof(settings->'members_can_invite') = 'boolean'
            AND jsonb_typeof(settings->'admins_approval') = 'boolean'
            AND jsonb_typeof(settings->'is_public') = 'boolean'
            AND jsonb_typeof(settings->'max_members') = 'string'
        );
    EXCEPTION WHEN duplicate_object THEN
        RAISE NOTICE 'Constraint check_settings_structure already exists';
    END;
END $$;

-- ==========================================
-- SECTION 6: ROW LEVEL SECURITY POLICIES
-- ==========================================

-- Enable RLS on friendships table
ALTER TABLE friendships ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist (to recreate them)
DROP POLICY IF EXISTS "Users can view own friendships" ON friendships;
DROP POLICY IF EXISTS "Users can send friend requests" ON friendships;
DROP POLICY IF EXISTS "Users can update own friendships" ON friendships;
DROP POLICY IF EXISTS "Users can delete own friendships" ON friendships;

-- Recreate policies for friendships
CREATE POLICY "Users can view own friendships" ON friendships
    FOR SELECT USING (
        requester_id = auth.uid() OR addressee_id = auth.uid()
    );

CREATE POLICY "Users can send friend requests" ON friendships
    FOR INSERT WITH CHECK (
        requester_id = auth.uid()
    );

CREATE POLICY "Users can update own friendships" ON friendships
    FOR UPDATE USING (
        requester_id = auth.uid() OR addressee_id = auth.uid()
    );

CREATE POLICY "Users can delete own friendships" ON friendships
    FOR DELETE USING (
        requester_id = auth.uid() OR addressee_id = auth.uid()
    );

-- ==========================================
-- SECTION 7: TRIGGERS AND FUNCTIONS
-- ==========================================

-- Create or replace update trigger for friendships
CREATE OR REPLACE FUNCTION update_friendship_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_friendships_updated_at ON friendships;
CREATE TRIGGER update_friendships_updated_at
    BEFORE UPDATE ON friendships
    FOR EACH ROW
    EXECUTE FUNCTION update_friendship_updated_at();

-- ==========================================
-- SECTION 8: GRANT PERMISSIONS
-- ==========================================

-- Grant permissions for game session functions
GRANT EXECUTE ON FUNCTION select_questions_for_session(UUID, UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION select_questions_for_session(UUID, UUID, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION shuffle_questions_for_player(JSONB, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION shuffle_questions_for_player(JSONB, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION calculate_score(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION calculate_score(TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION get_game_leaderboard(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION get_game_leaderboard(TEXT) TO anon;

-- Grant permissions for friends system functions
GRANT EXECUTE ON FUNCTION get_mutual_friends_count(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_friendship_status(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_friends_list(UUID, TEXT, INTEGER, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION get_friend_requests(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION get_friend_suggestions_enhanced(UUID, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION send_friend_request_safe(UUID, UUID) TO authenticated;

-- Grant permissions for groups system functions
GRANT EXECUTE ON FUNCTION ensure_creator_as_owner() TO authenticated;
GRANT EXECUTE ON FUNCTION ensure_creator_as_owner() TO service_role;

-- Grant permissions for trigger functions
GRANT EXECUTE ON FUNCTION update_friendship_updated_at() TO authenticated;
GRANT EXECUTE ON FUNCTION update_friendship_updated_at() TO service_role;

-- ==========================================
-- SECTION 9: HELPFUL COMMENTS
-- ==========================================

-- Add comments for documentation
COMMENT ON COLUMN game_sessions.current_questions IS 'JSONB array containing the selected questions for this game session. Questions are selected from the quiz and stored here to ensure all players get the same set of questions, but shuffled differently per player.';
COMMENT ON FUNCTION select_questions_for_session IS 'Selects a subset of questions from a quiz based on question_limit. Uses session ID as seed to ensure consistent selection across all players in the session.';
COMMENT ON FUNCTION shuffle_questions_for_player IS 'Shuffles the order of questions for a specific player using participant ID as seed. Ensures each player gets questions in different order to prevent cheating.';
COMMENT ON FUNCTION calculate_score IS 'Updated score calculation function for simplified responses structure. Only uses id, question_id, answer_id fields. No timing bonus.';
COMMENT ON FUNCTION get_game_leaderboard IS 'Updated leaderboard function for simplified structure. Returns participant ranking based on score and completion time.';

COMMENT ON TABLE friendships IS 'Stores friendship relationships between users with support for different statuses including declined status that allows re-adding.';
COMMENT ON FUNCTION get_mutual_friends_count IS 'Calculates the number of mutual friends between two users.';
COMMENT ON FUNCTION get_friendship_status IS 'Returns the friendship status between two users including who initiated the request.';
COMMENT ON FUNCTION get_friends_list IS 'Returns paginated list of friends with search capability and includes friendship_id for management.';
COMMENT ON FUNCTION send_friend_request_safe IS 'Safely sends friend requests with proper handling of declined status by allowing re-requests.';

COMMENT ON COLUMN groups.members IS 'JSONB array of group members with user_id, username, role (optimized structure)';
COMMENT ON COLUMN groups.join_requests IS 'JSONB array of join requests with id, user_id, username, status, requested_at, processed_at, processed_by';
COMMENT ON COLUMN groups.settings IS 'JSONB object containing group settings: members_can_invite, admins_approval, is_public, max_members (simplified structure)';
COMMENT ON FUNCTION ensure_creator_as_owner IS 'Automatically adds group creator as owner in members JSONB and sets default settings when a new group is created';
COMMENT ON TRIGGER trigger_ensure_creator_as_owner ON groups IS 'Ensures creator is always added as owner and default settings are set when creating a new group';

-- ==========================================
-- SECTION 10: MIGRATION SUMMARY
-- ==========================================

DO $$
BEGIN
    RAISE NOTICE '========================================';
    RAISE NOTICE 'COMPREHENSIVE DATABASE OPTIMIZATION COMPLETED';
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Applied optimizations:';
    RAISE NOTICE '✓ JSON structure optimization for game sessions';
    RAISE NOTICE '✓ Enhanced score calculation with optimized responses';
    RAISE NOTICE '✓ Leaderboard with completion time ranking';
    RAISE NOTICE '✓ Complete friends system with enhanced features';
    RAISE NOTICE '✓ Groups table optimization with simplified JSONB structure';
    RAISE NOTICE '✓ Simplified settings structure (removed members_can_edit_group_info)';
    RAISE NOTICE '✓ Automatic creator-as-owner functionality';
    RAISE NOTICE '✓ Comprehensive indexes and constraints';
    RAISE NOTICE '✓ Row Level Security policies';
    RAISE NOTICE '✓ Proper permission grants';
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Database is now optimized and ready for use!';
    RAISE NOTICE '========================================';
END;
$$;

COMMIT;

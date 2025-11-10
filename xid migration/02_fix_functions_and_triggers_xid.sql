-- Fix Functions and Triggers after UUID to XID conversion (Including profiles.id)
-- This script updates all functions and triggers to work with the new XID TEXT data types
-- Updated: Uses XID generation, profiles.id is now XID, auth_user_id for auth.users reference
-- Author: Assistant
-- Date: 2024

BEGIN;

-- Drop all existing functions first to avoid signature conflicts
DROP FUNCTION IF EXISTS add_user_notification CASCADE;
DROP FUNCTION IF EXISTS add_user_violation CASCADE;
DROP FUNCTION IF EXISTS add_admin_action CASCADE;
DROP FUNCTION IF EXISTS add_group_message CASCADE;
DROP FUNCTION IF EXISTS add_group_member CASCADE;
DROP FUNCTION IF EXISTS process_game_responses_batch CASCADE;
DROP FUNCTION IF EXISTS validate_answer_submission CASCADE;
DROP FUNCTION IF EXISTS mark_notification_read CASCADE;
DROP FUNCTION IF EXISTS remove_group_member CASCADE;
DROP FUNCTION IF EXISTS add_group_activity CASCADE;
DROP FUNCTION IF EXISTS get_user_groups CASCADE;
DROP FUNCTION IF EXISTS get_mutual_friends_count CASCADE;
DROP FUNCTION IF EXISTS get_friendship_status CASCADE;
DROP FUNCTION IF EXISTS get_friend_requests CASCADE;
DROP FUNCTION IF EXISTS get_friend_suggestions CASCADE;
DROP FUNCTION IF EXISTS get_friend_suggestions_enhanced CASCADE;
DROP FUNCTION IF EXISTS can_send_friend_request CASCADE;
DROP FUNCTION IF EXISTS send_friend_request_safe CASCADE;
DROP FUNCTION IF EXISTS get_friends_list CASCADE;
DROP FUNCTION IF EXISTS select_questions_for_session CASCADE;
DROP FUNCTION IF EXISTS get_leaderboard CASCADE;
DROP FUNCTION IF EXISTS analyze_question_performance CASCADE;
DROP FUNCTION IF EXISTS calculate_score CASCADE;
DROP FUNCTION IF EXISTS get_game_leaderboard CASCADE;
DROP FUNCTION IF EXISTS ensure_creator_as_owner CASCADE;

-- 1. Update process_game_responses_batch function
CREATE OR REPLACE FUNCTION process_game_responses_batch(
    p_session_id TEXT,  -- Now using XID
    p_responses JSONB
)
RETURNS TABLE(
    processed INTEGER,
    success INTEGER,
    error_count INTEGER,
    errors JSONB
)
LANGUAGE plpgsql
AS $function$
DECLARE
    response_item JSONB;
    current_responses JSONB;
    updated_responses JSONB;
    validation_result RECORD;
    errors JSONB := '[]'::jsonb;
    error_item JSONB;
    processed INTEGER := 0;
    success INTEGER := 0;
    error_count INTEGER := 0;
    i INTEGER;
BEGIN
    -- Validate session_id XID format
    IF NOT validate_xid_format(p_session_id) THEN
        RAISE EXCEPTION 'Invalid XID format for session_id: %', p_session_id;
    END IF;
    
    -- Get current responses
    SELECT COALESCE(responses, '[]'::jsonb) INTO current_responses
    FROM game_sessions 
    WHERE id = p_session_id;
    
    IF current_responses IS NULL THEN
        RAISE EXCEPTION 'Game session not found: %', p_session_id;
    END IF;
    
    updated_responses := current_responses;
    
    -- Process each response in batch
    FOR i IN 0..(jsonb_array_length(p_responses) - 1) LOOP
        response_item := p_responses->i;
        processed := processed + 1;
        
        -- Validate response using new structure
        SELECT * INTO validation_result
        FROM validate_answer_submission(
            p_session_id,
            response_item->>'question_id',  -- Now XID TEXT
            response_item->>'answer_id',
            response_item->>'participant_id'  -- Now XID TEXT
        );
        
        IF validation_result.is_valid THEN
            -- Add response to session (new structure format)
            updated_responses := updated_responses || jsonb_build_object(
                'id', COALESCE(response_item->>'id', generate_xid()),
                'question_id', response_item->>'question_id',
                'participant_id', response_item->>'participant_id',
                'answer_id', response_item->>'answer_id',
                'started', response_item->>'started',
                'ended', response_item->>'ended',
                'cumulative_time', COALESCE((response_item->>'cumulative_time')::integer, 0)
            );
            success := success + 1;
        ELSE
            error_item := jsonb_build_object(
                'response_id', response_item->>'id',
                'error', validation_result.error_message,
                'question_id', response_item->>'question_id',
                'participant_id', response_item->>'participant_id'
            );
            errors := errors || error_item;
            error_count := error_count + 1;
        END IF;
    END LOOP;
    
    -- Update session with new responses
    IF success > 0 THEN
        UPDATE game_sessions 
        SET responses = updated_responses,
            updated_at = NOW()
        WHERE id = p_session_id;
    END IF;
    
    RETURN QUERY SELECT processed, success, error_count, errors;
END;
$function$;

-- 2. Update validate_answer_submission function
CREATE OR REPLACE FUNCTION validate_answer_submission(
    p_session_id TEXT,  -- Now using XID
    p_question_id TEXT,  -- Now using XID
    p_answer_id TEXT,
    p_participant_id TEXT  -- Now using XID
)
RETURNS TABLE(
    is_valid BOOLEAN,
    is_correct BOOLEAN,
    points INTEGER,
    correct_answer_id TEXT,
    error_message TEXT
)
LANGUAGE plpgsql
AS $function$
DECLARE
    session_questions JSONB;
    target_question JSONB;
    valid BOOLEAN := false;
    correct BOOLEAN := false;
    points INTEGER := 0;
    correct_id TEXT := '0';
    error_msg TEXT := '';
    i INTEGER;
BEGIN
    -- Validate XID formats
    IF NOT validate_xid_format(p_session_id) THEN
        error_msg := 'Invalid XID format for session_id';
        RETURN QUERY SELECT false, false, 0, '0', error_msg;
        RETURN;
    END IF;
    
    IF NOT validate_xid_format(p_question_id) THEN
        error_msg := 'Invalid XID format for question_id';
        RETURN QUERY SELECT false, false, 0, '0', error_msg;
        RETURN;
    END IF;
    
    IF NOT validate_xid_format(p_participant_id) THEN
        error_msg := 'Invalid XID format for participant_id';
        RETURN QUERY SELECT false, false, 0, '0', error_msg;
        RETURN;
    END IF;
    
    -- Get session questions
    SELECT current_questions INTO session_questions
    FROM game_sessions 
    WHERE id = p_session_id;
    
    -- If no current_questions, fallback to quiz questions
    IF session_questions IS NULL OR jsonb_array_length(session_questions) = 0 THEN
        SELECT questions INTO session_questions
        FROM quizzes q
        JOIN game_sessions gs ON q.id = gs.quiz_id
        WHERE gs.id = p_session_id;
    END IF;
    
    -- Find target question
    FOR i IN 0..(jsonb_array_length(session_questions) - 1) LOOP
        IF (session_questions->i->>'id') = p_question_id THEN
            target_question := session_questions->i;
            EXIT;
        END IF;
    END LOOP;
    
    IF target_question IS NULL THEN
        error_msg := 'Question not found in session';
        RETURN QUERY SELECT false, false, 0, '0', error_msg;
        RETURN;
    END IF;
    
    -- Validate answer ID exists (new structure)
    valid := false;
    FOR i IN 0..(jsonb_array_length(target_question->'answers') - 1) LOOP
        IF ((target_question->'answers')->i->>'id') = p_answer_id THEN
            valid := true;
            EXIT;
        END IF;
    END LOOP;
    
    IF NOT valid THEN
        error_msg := 'Invalid answer ID';
        RETURN QUERY SELECT false, false, 0, target_question->>'correct', error_msg;
        RETURN;
    END IF;
    
    -- Check if answer is correct
    correct_id := target_question->>'correct';
    correct := (p_answer_id = correct_id);
    
    -- Calculate points
    IF correct THEN
        points := COALESCE((target_question->>'points')::integer, 10);
    END IF;
    
    RETURN QUERY SELECT valid, correct, points, correct_id, ''::TEXT;
END;
$function$;

-- 3. Update add_user_notification function
CREATE OR REPLACE FUNCTION add_user_notification(
    p_user_id UUID,  -- UUID for auth.users reference (will lookup profiles.auth_user_id)
    p_type TEXT,
    p_title TEXT,
    p_message TEXT,
    p_data JSONB DEFAULT NULL,
    p_expires_at TIMESTAMP WITH TIME ZONE DEFAULT NULL
)
RETURNS TEXT  -- Now returns XID
LANGUAGE plpgsql
AS $function$
DECLARE
    notification_id TEXT;  -- Now using XID
    notification_obj JSONB;
BEGIN
    notification_id := generate_xid();  -- Generate XID
    notification_obj := jsonb_build_object(
        'id', notification_id,
        'type', p_type,
        'title', p_title,
        'message', p_message,
        'data', p_data,
        'is_read', false,
        'read_at', NULL,
        'created_at', NOW(),
        'expires_at', p_expires_at
    );
    
    UPDATE profiles 
    SET notifications = notifications || notification_obj,
        updated_at = NOW()
    WHERE auth_user_id = p_user_id;  -- Use auth_user_id for lookup
    
    RETURN notification_id;
END;
$function$;

-- 4. Update mark_notification_read function
CREATE OR REPLACE FUNCTION mark_notification_read(
    p_user_id UUID,  -- UUID for auth.users reference (will lookup profiles.auth_user_id)
    p_notification_id TEXT  -- Now using XID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $function$
DECLARE
    updated_notifications JSONB;
BEGIN
    -- Validate XID format
    IF NOT validate_xid_format(p_notification_id) THEN
        RAISE EXCEPTION 'Invalid XID format for notification_id: %', p_notification_id;
    END IF;
    
    -- Update notification dengan mark as read
    UPDATE profiles 
    SET notifications = (
        SELECT jsonb_agg(
            CASE 
                WHEN (notif->>'id') = p_notification_id 
                THEN notif || jsonb_build_object('is_read', true, 'read_at', NOW())
                ELSE notif
            END
        )
        FROM jsonb_array_elements(notifications) AS notif
    ),
    updated_at = NOW()
    WHERE auth_user_id = p_user_id;  -- Use auth_user_id for lookup
    
    RETURN FOUND;
END;
$function$;

-- 5. Update add_user_violation function
CREATE OR REPLACE FUNCTION add_user_violation(
    p_user_id UUID,  -- UUID for auth.users reference (will lookup profiles.auth_user_id)
    p_report_id TEXT,  -- Now using XID
    p_created_by UUID,  -- UUID for auth.users reference
    p_violation_type TEXT,
    p_severity TEXT,
    p_reason TEXT,
    p_description TEXT DEFAULT NULL,
    p_expires_at TIMESTAMP WITH TIME ZONE DEFAULT NULL
)
RETURNS TEXT  -- Now returns XID
LANGUAGE plpgsql
AS $function$
DECLARE
    violation_id TEXT;  -- Now using XID
    violation_obj JSONB;
BEGIN
    -- Validate XID format for report_id
    IF NOT validate_xid_format(p_report_id) THEN
        RAISE EXCEPTION 'Invalid XID format for report_id: %', p_report_id;
    END IF;
    
    violation_id := generate_xid();  -- Generate XID
    violation_obj := jsonb_build_object(
        'id', violation_id,
        'report_id', p_report_id,
        'created_by', p_created_by,
        'violation_type', p_violation_type,
        'severity', p_severity,
        'reason', p_reason,
        'description', p_description,
        'expires_at', p_expires_at,
        'created_at', NOW()
    );
    
    UPDATE profiles 
    SET violations = violations || violation_obj,
        warnings_count = warnings_count + 1,
        updated_at = NOW()
    WHERE auth_user_id = p_user_id;  -- Use auth_user_id for lookup
    
    RETURN violation_id;
END;
$function$;

-- 6. Update add_admin_action function
CREATE OR REPLACE FUNCTION add_admin_action(
    p_admin_id UUID,  -- UUID for auth.users reference (will lookup profiles.auth_user_id)
    p_target_user_id UUID,  -- UUID for auth.users reference
    p_target_username TEXT,
    p_action_type TEXT,
    p_reason TEXT,
    p_target_content_type TEXT DEFAULT NULL,
    p_target_content_id TEXT DEFAULT NULL,  -- Now using XID
    p_description TEXT DEFAULT NULL,
    p_metadata JSONB DEFAULT NULL
)
RETURNS TEXT  -- Now returns XID
LANGUAGE plpgsql
AS $function$
DECLARE
    action_id TEXT;  -- Now using XID
    action_obj JSONB;
BEGIN
    -- Validate XID format for content_id if provided
    IF p_target_content_id IS NOT NULL AND NOT validate_xid_format(p_target_content_id) THEN
        RAISE EXCEPTION 'Invalid XID format for target_content_id: %', p_target_content_id;
    END IF;
    
    action_id := generate_xid();  -- Generate XID
    action_obj := jsonb_build_object(
        'id', action_id,
        'target_user_id', p_target_user_id,
        'target_username', p_target_username,
        'target_content_type', p_target_content_type,
        'target_content_id', p_target_content_id,
        'action_type', p_action_type,
        'reason', p_reason,
        'description', p_description,
        'metadata', p_metadata,
        'created_at', NOW()
    );
    
    UPDATE profiles 
    SET admin_actions = admin_actions || action_obj,
        updated_at = NOW()
    WHERE auth_user_id = p_admin_id;  -- Use auth_user_id for lookup
    
    RETURN action_id;
END;
$function$;

-- 7. Update add_group_member function
CREATE OR REPLACE FUNCTION add_group_member(
    p_group_id TEXT,  -- Now using XID
    p_user_id UUID,  -- UUID for auth.users reference (stored in JSONB as UUID)
    p_username TEXT,
    p_fullname TEXT DEFAULT NULL,
    p_avatar_url TEXT DEFAULT NULL,
    p_role TEXT DEFAULT 'member'
)
RETURNS TEXT  -- Now returns XID
LANGUAGE plpgsql
AS $function$
DECLARE
    member_id TEXT;  -- Now using XID
    member_obj JSONB;
BEGIN
    -- Validate XID format for group_id
    IF NOT validate_xid_format(p_group_id) THEN
        RAISE EXCEPTION 'Invalid XID format for group_id: %', p_group_id;
    END IF;
    
    member_id := generate_xid();  -- Generate XID
    member_obj := jsonb_build_object(
        'id', member_id,
        'user_id', p_user_id,  -- Store UUID in JSONB for auth.users reference
        'username', p_username,
        'fullname', p_fullname,
        'avatar_url', p_avatar_url,
        'role', p_role,
        'joined_at', NOW()
    );
    
    UPDATE groups 
    SET members = members || member_obj,
        updated_at = NOW()
    WHERE id = p_group_id;
    
    RETURN member_id;
END;
$function$;

-- 8. Update remove_group_member function
CREATE OR REPLACE FUNCTION remove_group_member(
    p_group_id TEXT,  -- Now using XID
    p_user_id UUID  -- UUID for auth.users reference (matches JSONB user_id)
)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $function$
BEGIN
    -- Validate XID format for group_id
    IF NOT validate_xid_format(p_group_id) THEN
        RAISE EXCEPTION 'Invalid XID format for group_id: %', p_group_id;
    END IF;
    
    UPDATE groups 
    SET members = (
        SELECT jsonb_agg(member)
        FROM jsonb_array_elements(members) AS member
        WHERE (member->>'user_id')::UUID != p_user_id
    ),
    updated_at = NOW()
    WHERE id = p_group_id;
    
    RETURN FOUND;
END;
$function$;

-- 9. Update add_group_message function
CREATE OR REPLACE FUNCTION add_group_message(
    p_group_id TEXT,  -- Now using XID
    p_user_id UUID,  -- UUID for auth.users reference (stored in JSONB as UUID)
    p_username TEXT,
    p_message_text TEXT,
    p_avatar_url TEXT DEFAULT NULL,
    p_message_type TEXT DEFAULT 'text'
)
RETURNS TEXT  -- Now returns XID
LANGUAGE plpgsql
AS $function$
DECLARE
    message_id TEXT;  -- Now using XID
    message_obj JSONB;
BEGIN
    -- Validate XID format for group_id
    IF NOT validate_xid_format(p_group_id) THEN
        RAISE EXCEPTION 'Invalid XID format for group_id: %', p_group_id;
    END IF;
    
    message_id := generate_xid();  -- Generate XID
    message_obj := jsonb_build_object(
        'id', message_id,
        'user_id', p_user_id,  -- Store UUID in JSONB for auth.users reference
        'username', p_username,
        'avatar_url', p_avatar_url,
        'message_text', p_message_text,
        'message_type', p_message_type,
        'created_at', NOW(),
        'updated_at', NOW(),
        'read_by', '[]'::jsonb
    );
    
    UPDATE groups 
    SET messages = messages || message_obj,
        updated_at = NOW()
    WHERE id = p_group_id;
    
    RETURN message_id;
END;
$function$;

-- 10. Update add_group_activity function
CREATE OR REPLACE FUNCTION add_group_activity(
    p_group_id TEXT,  -- Now using XID
    p_user_id UUID,  -- UUID for auth.users reference (stored in JSONB as UUID)
    p_username TEXT,
    p_activity_type TEXT,
    p_description TEXT,
    p_metadata JSONB DEFAULT NULL
)
RETURNS TEXT  -- Now returns XID
LANGUAGE plpgsql
AS $function$
DECLARE
    activity_id TEXT;  -- Now using XID
    activity_obj JSONB;
BEGIN
    -- Validate XID format for group_id
    IF NOT validate_xid_format(p_group_id) THEN
        RAISE EXCEPTION 'Invalid XID format for group_id: %', p_group_id;
    END IF;
    
    activity_id := generate_xid();  -- Generate XID
    activity_obj := jsonb_build_object(
        'id', activity_id,
        'user_id', p_user_id,  -- Store UUID in JSONB for auth.users reference
        'username', p_username,
        'activity_type', p_activity_type,
        'description', p_description,
        'metadata', p_metadata,
        'created_at', NOW()
    );
    
    UPDATE groups 
    SET activities = activities || activity_obj,
        updated_at = NOW()
    WHERE id = p_group_id;
    
    RETURN activity_id;
END;
$function$;

-- 11. Update get_user_groups function
CREATE OR REPLACE FUNCTION get_user_groups(
    p_user_id UUID  -- UUID for auth.users reference (matches JSONB user_id)
)
RETURNS TABLE(
    id TEXT,  -- Now using XID
    name TEXT,
    description TEXT,
    avatar_url TEXT,
    cover_url TEXT,
    creator_id UUID,  -- UUID for auth.users reference
    invite_code TEXT,
    max_members INTEGER,
    is_active BOOLEAN,
    is_public BOOLEAN,
    user_role TEXT,
    member_count BIGINT,
    created_at TIMESTAMP WITH TIME ZONE,
    updated_at TIMESTAMP WITH TIME ZONE
)
LANGUAGE plpgsql
AS $function$
BEGIN
    RETURN QUERY
    SELECT 
        g.id,
        g.name,
        g.description,
        g.avatar_url,
        g.cover_url,
        g.creator_id::UUID,  -- Cast to UUID for compatibility
        g.invite_code,
        COALESCE((g.settings->>'max_members')::INTEGER, 50) as max_members,
        COALESCE(g.is_active, true) as is_active,
        COALESCE((g.settings->>'is_public')::BOOLEAN, false) as is_public,
        (
            SELECT member->>'role'
            FROM jsonb_array_elements(g.members) AS member
            WHERE (member->>'user_id')::UUID = p_user_id
            LIMIT 1
        ) as user_role,
        jsonb_array_length(g.members) as member_count,
        g.created_at,
        g.updated_at
    FROM groups g
    WHERE EXISTS (
        SELECT 1 
        FROM jsonb_array_elements(g.members) AS member
        WHERE (member->>'user_id')::UUID = p_user_id
    );
END;
$function$;

-- 12. Update get_mutual_friends_count function
CREATE OR REPLACE FUNCTION get_mutual_friends_count(
    user1_id UUID,  -- UUID for auth.users reference
    user2_id UUID   -- UUID for auth.users reference
)
RETURNS INTEGER
LANGUAGE plpgsql
AS $function$
DECLARE
    mutual_count INTEGER;
BEGIN
    SELECT COUNT(*)
    INTO mutual_count
    FROM (
        -- Get friends of user1 (requester_id and addressee_id are now TEXT but contain UUID values)
        SELECT CASE 
            WHEN requester_id::UUID = user1_id THEN addressee_id::UUID
            ELSE requester_id::UUID
        END as friend_id
        FROM friendships 
        WHERE (requester_id::UUID = user1_id OR addressee_id::UUID = user1_id) 
        AND status = 'accepted'
        
        INTERSECT
        
        -- Get friends of user2
        SELECT CASE 
            WHEN requester_id::UUID = user2_id THEN addressee_id::UUID
            ELSE requester_id::UUID
        END as friend_id
        FROM friendships 
        WHERE (requester_id::UUID = user2_id OR addressee_id::UUID = user2_id) 
        AND status = 'accepted'
    ) mutual_friends;
    
    RETURN COALESCE(mutual_count, 0);
END;
$function$;

-- 13. Update get_friendship_status function
CREATE OR REPLACE FUNCTION get_friendship_status(
    user1_id UUID,  -- UUID for auth.users reference
    user2_id UUID   -- UUID for auth.users reference
)
RETURNS TABLE(
    status friendship_status,
    is_requester BOOLEAN,
    friendship_id TEXT  -- Now using XID
)
LANGUAGE plpgsql
AS $function$
BEGIN
    RETURN QUERY
    SELECT 
        f.status,
        (f.requester_id::UUID = user1_id) as is_requester,
        f.id as friendship_id
    FROM friendships f
    WHERE (f.requester_id::UUID = user1_id AND f.addressee_id::UUID = user2_id)
       OR (f.requester_id::UUID = user2_id AND f.addressee_id::UUID = user1_id);
END;
$function$;

-- 14. Update get_friend_requests function
CREATE OR REPLACE FUNCTION get_friend_requests(
    user_id UUID,  -- UUID for auth.users reference
    request_type TEXT DEFAULT 'received'
)
RETURNS TABLE(
    friendship_id TEXT,  -- Now using XID
    user_id_result UUID,  -- UUID for auth.users reference
    username TEXT,
    fullname TEXT,
    avatar_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE,
    mutual_friends_count INTEGER
)
LANGUAGE plpgsql
AS $function$
BEGIN
    IF request_type = 'received' THEN
        RETURN QUERY
        SELECT 
            f.id as friendship_id,
            f.requester_id::UUID as user_id_result,
            p.username,
            p.fullname,
            p.avatar_url,
            f.created_at,
            get_mutual_friends_count(user_id, f.requester_id::UUID) as mutual_friends_count
        FROM friendships f
        JOIN profiles p ON p.auth_user_id = f.requester_id::UUID  -- Join on auth_user_id
        WHERE f.addressee_id::UUID = user_id AND f.status = 'pending'
        ORDER BY f.created_at DESC;
    ELSE
        RETURN QUERY
        SELECT 
            f.id as friendship_id,
            f.addressee_id::UUID as user_id_result,
            p.username,
            p.fullname,
            p.avatar_url,
            f.created_at,
            get_mutual_friends_count(user_id, f.addressee_id::UUID) as mutual_friends_count
        FROM friendships f
        JOIN profiles p ON p.auth_user_id = f.addressee_id::UUID  -- Join on auth_user_id
        WHERE f.requester_id::UUID = user_id AND f.status = 'pending'
        ORDER BY f.created_at DESC;
    END IF;
END;
$function$;

-- 15. Update get_friend_suggestions function
CREATE OR REPLACE FUNCTION get_friend_suggestions(
    user_id UUID,  -- UUID for auth.users reference
    limit_count INTEGER DEFAULT 10
)
RETURNS TABLE(
    suggested_user_id UUID,  -- UUID for auth.users reference
    username TEXT,
    fullname TEXT,
    avatar_url TEXT,
    mutual_friends_count INTEGER,
    common_groups_count INTEGER
)
LANGUAGE plpgsql
AS $function$
BEGIN
    RETURN QUERY
    SELECT 
        p.auth_user_id as suggested_user_id,  -- Return auth_user_id for consistency
        p.username,
        p.fullname,
        p.avatar_url,
        get_mutual_friends_count(user_id, p.auth_user_id) as mutual_friends_count,
        0 as common_groups_count -- TODO: implement groups count if needed
    FROM profiles p
    WHERE p.auth_user_id != user_id
    AND p.auth_user_id NOT IN (
        -- Exclude existing friends (requester_id and addressee_id are now TEXT but contain UUID values)
        SELECT CASE 
            WHEN f.requester_id::UUID = user_id THEN f.addressee_id::UUID
            ELSE f.requester_id::UUID
        END
        FROM friendships f
        WHERE (f.requester_id::UUID = user_id OR f.addressee_id::UUID = user_id)
        AND f.status IN ('accepted', 'pending', 'blocked')
    )
    AND get_mutual_friends_count(user_id, p.auth_user_id) > 0
    ORDER BY get_mutual_friends_count(user_id, p.auth_user_id) DESC, p.username ASC
    LIMIT limit_count;
END;
$function$;

-- 16. Update get_friend_suggestions_enhanced function
CREATE OR REPLACE FUNCTION get_friend_suggestions_enhanced(
    user_id UUID,  -- UUID for auth.users reference
    limit_count INTEGER DEFAULT 10
)
RETURNS TABLE(
    suggested_user_id UUID,  -- UUID for auth.users reference
    username TEXT,
    fullname TEXT,
    avatar_url TEXT,
    mutual_friends_count INTEGER,
    common_groups_count INTEGER
)
LANGUAGE plpgsql
AS $function$
BEGIN
    RETURN QUERY
    SELECT 
        p.auth_user_id as suggested_user_id,  -- Return auth_user_id for consistency
        p.username,
        p.fullname,
        p.avatar_url,
        get_mutual_friends_count(user_id, p.auth_user_id) as mutual_friends_count,
        0 as common_groups_count
    FROM profiles p
    WHERE p.auth_user_id != user_id
    AND p.auth_user_id NOT IN (
        -- Exclude existing friends and pending/blocked (but NOT declined)
        SELECT CASE 
            WHEN f.requester_id::UUID = user_id THEN f.addressee_id::UUID
            ELSE f.requester_id::UUID
        END
        FROM friendships f
        WHERE (f.requester_id::UUID = user_id OR f.addressee_id::UUID = user_id)
        AND f.status IN ('accepted', 'pending', 'blocked')
        -- Note: 'declined' is NOT excluded, so declined users can appear in suggestions
    )
    AND get_mutual_friends_count(user_id, p.auth_user_id) > 0
    ORDER BY get_mutual_friends_count(user_id, p.auth_user_id) DESC, p.username ASC
    LIMIT limit_count;
END;
$function$;

-- 17. Update can_send_friend_request function
CREATE OR REPLACE FUNCTION can_send_friend_request(
    requester_id UUID,  -- UUID for auth.users reference
    addressee_id UUID   -- UUID for auth.users reference
)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $function$
DECLARE
    existing_status friendship_status;
BEGIN
    -- Check if there's an existing friendship (requester_id and addressee_id are now TEXT but contain UUID values)
    SELECT status INTO existing_status
    FROM friendships
    WHERE (requester_id::UUID = requester_id AND addressee_id::UUID = addressee_id)
       OR (requester_id::UUID = addressee_id AND addressee_id::UUID = requester_id);
    
    -- If no existing friendship or if it was declined, allow request
    IF existing_status IS NULL OR existing_status = 'declined' THEN
        RETURN TRUE;
    END IF;
    
    -- For all other statuses (pending, accepted, blocked), don't allow
    RETURN FALSE;
END;
$function$;

-- 18. Update send_friend_request_safe function
CREATE OR REPLACE FUNCTION send_friend_request_safe(
    requester_id UUID,  -- UUID for auth.users reference
    addressee_id UUID   -- UUID for auth.users reference
)
RETURNS TABLE(
    success BOOLEAN,
    message TEXT,
    friendship_id TEXT  -- Now using XID
)
LANGUAGE plpgsql
AS $function$
DECLARE
    existing_friendship_id TEXT;  -- Now using XID
    existing_status friendship_status;
    new_friendship_id TEXT;  -- Now using XID
BEGIN
    -- Check for existing friendship (requester_id and addressee_id are now TEXT but contain UUID values)
    SELECT id, status INTO existing_friendship_id, existing_status
    FROM friendships
    WHERE (requester_id::UUID = requester_id AND addressee_id::UUID = addressee_id)
       OR (requester_id::UUID = addressee_id AND addressee_id::UUID = requester_id);
    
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
            NULL::TEXT;
        RETURN;
    END IF;
    
    -- Create new friendship (requester_id and addressee_id will be stored as TEXT containing UUID values)
    INSERT INTO friendships (requester_id, addressee_id, status)
    VALUES (requester_id::TEXT, addressee_id::TEXT, 'pending')
    RETURNING id INTO new_friendship_id;
    
    RETURN QUERY SELECT TRUE, 'Friend request sent successfully', new_friendship_id;
END;
$function$;

-- 19. Update get_friends_list function
CREATE OR REPLACE FUNCTION get_friends_list(
    user_id UUID,  -- UUID for auth.users reference
    search_query TEXT DEFAULT '',
    limit_count INTEGER DEFAULT 50,
    offset_count INTEGER DEFAULT 0
)
RETURNS TABLE(
    friend_id UUID,  -- UUID for auth.users reference
    username TEXT,
    fullname TEXT,
    avatar_url TEXT,
    last_active TIMESTAMP WITH TIME ZONE,
    mutual_friends_count INTEGER,
    is_online BOOLEAN,
    friendship_id TEXT  -- Now using XID
)
LANGUAGE plpgsql
AS $function$
BEGIN
    RETURN QUERY
    SELECT 
        CASE 
            WHEN f.requester_id::UUID = user_id THEN f.addressee_id::UUID
            ELSE f.requester_id::UUID
        END as friend_id,
        p.username,
        p.fullname,
        p.avatar_url,
        p.last_active,
        get_mutual_friends_count(user_id, 
            CASE 
                WHEN f.requester_id::UUID = user_id THEN f.addressee_id::UUID
                ELSE f.requester_id::UUID
            END
        ) as mutual_friends_count,
        (p.last_active > NOW() - INTERVAL '15 minutes') as is_online,
        f.id as friendship_id
    FROM friendships f
    JOIN profiles p ON p.auth_user_id = CASE   -- Join on auth_user_id
        WHEN f.requester_id::UUID = user_id THEN f.addressee_id::UUID
        ELSE f.requester_id::UUID
    END
    WHERE (f.requester_id::UUID = user_id OR f.addressee_id::UUID = user_id)
    AND f.status = 'accepted'
    AND (
        search_query = '' OR 
        p.username ILIKE '%' || search_query || '%' OR 
        p.fullname ILIKE '%' || search_query || '%'
    )
    ORDER BY p.last_active DESC, p.username ASC
    LIMIT limit_count OFFSET offset_count;
END;
$function$;

-- 20. Update select_questions_for_session function
CREATE OR REPLACE FUNCTION select_questions_for_session(
    p_quiz_id TEXT,  -- Now using XID
    p_session_id TEXT,  -- Now using XID
    p_question_limit TEXT DEFAULT 'all'
)
RETURNS JSONB
LANGUAGE plpgsql
AS $function$
DECLARE
    all_questions JSONB;
    selected_questions JSONB := '[]'::jsonb;
    question_count INTEGER;
    limit_number INTEGER;
    session_seed TEXT;
    question_item JSONB;
BEGIN
    -- Validate XID formats
    IF NOT validate_xid_format(p_quiz_id) THEN
        RAISE EXCEPTION 'Invalid XID format for quiz_id: %', p_quiz_id;
    END IF;
    
    IF NOT validate_xid_format(p_session_id) THEN
        RAISE EXCEPTION 'Invalid XID format for session_id: %', p_session_id;
    END IF;
    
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
    session_seed := p_session_id;
    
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
$function$;

-- 21. Update get_leaderboard function
CREATE OR REPLACE FUNCTION get_leaderboard(
    p_session_id TEXT  -- Now using XID
)
RETURNS TABLE(
    participant_id TEXT,  -- Now using XID
    nickname TEXT,
    total_score INTEGER,
    correct_answers INTEGER,
    total_questions INTEGER,
    average_response_time NUMERIC,
    rank_position INTEGER
)
LANGUAGE plpgsql
AS $function$
BEGIN
    -- Validate XID format
    IF NOT validate_xid_format(p_session_id) THEN
        RAISE EXCEPTION 'Invalid XID format for session_id: %', p_session_id;
    END IF;
    
    RETURN QUERY
    WITH participant_scores AS (
        SELECT 
            cs.participant_id,
            cs.total_score,
            cs.correct_answers,
            cs.total_questions,
            cs.average_response_time
        FROM calculate_score(p_session_id, NULL) cs  -- This will need to be updated to handle all participants
    ),
    session_participants AS (
        SELECT 
            value->>'id' as participant_id,  -- Now XID TEXT
            value->>'nickname' as nickname
        FROM game_sessions gs,
        jsonb_array_elements(gs.participants) 
        WHERE gs.id = p_session_id
    )
    SELECT 
        sp.participant_id,
        sp.nickname,
        COALESCE(ps.total_score, 0) as total_score,
        COALESCE(ps.correct_answers, 0) as correct_answers,
        COALESCE(ps.total_questions, 0) as total_questions,
        COALESCE(ps.average_response_time, 0) as average_response_time,
        ROW_NUMBER() OVER (
            ORDER BY 
                COALESCE(ps.total_score, 0) DESC,
                COALESCE(ps.average_response_time, 999999) ASC
        )::INTEGER as rank_position
    FROM session_participants sp
    LEFT JOIN participant_scores ps ON sp.participant_id = ps.participant_id
    ORDER BY rank_position;
END;
$function$;

-- 22. Update analyze_question_performance function
CREATE OR REPLACE FUNCTION analyze_question_performance(
    p_session_id TEXT,  -- Now using XID
    p_question_id TEXT  -- Now using XID
)
RETURNS TABLE(
    question_id TEXT,  -- Now using XID
    question_text TEXT,
    total_responses INTEGER,
    correct_responses INTEGER,
    accuracy_percentage NUMERIC,
    average_response_time NUMERIC,
    answer_distribution JSONB
)
LANGUAGE plpgsql
AS $function$
DECLARE
    session_responses JSONB;
    session_questions JSONB;
    question_responses JSONB := '[]'::jsonb;
    target_question JSONB;
    response_item JSONB;
    answer_stats JSONB := '{}'::jsonb;
    total_resp INTEGER := 0;
    correct_resp INTEGER := 0;
    total_time NUMERIC := 0;
    avg_time NUMERIC := 0;
    accuracy NUMERIC := 0;
    i INTEGER;
    j INTEGER;
    answer_id TEXT;
    answer_count INTEGER;
    started_time TIMESTAMP;
    ended_time TIMESTAMP;
    response_time_ms NUMERIC;
BEGIN
    -- Validate XID formats
    IF NOT validate_xid_format(p_session_id) THEN
        RAISE EXCEPTION 'Invalid XID format for session_id: %', p_session_id;
    END IF;
    
    IF NOT validate_xid_format(p_question_id) THEN
        RAISE EXCEPTION 'Invalid XID format for question_id: %', p_question_id;
    END IF;
    
    -- Get session data
    SELECT responses, current_questions 
    INTO session_responses, session_questions
    FROM game_sessions 
    WHERE id = p_session_id;
    
    -- If no current_questions, fallback to quiz questions
    IF session_questions IS NULL OR jsonb_array_length(session_questions) = 0 THEN
        SELECT questions INTO session_questions
        FROM quizzes q
        JOIN game_sessions gs ON q.id = gs.quiz_id
        WHERE gs.id = p_session_id;
    END IF;
    
    -- Find target question (new structure)
    FOR i IN 0..(jsonb_array_length(session_questions) - 1) LOOP
        IF (session_questions->i->>'id') = p_question_id THEN
            target_question := session_questions->i;
            EXIT;
        END IF;
    END LOOP;
    
    IF target_question IS NULL THEN
        RETURN;
    END IF;
    
    -- Filter responses for this question (new structure)
    IF session_responses IS NOT NULL THEN
        FOR i IN 0..(jsonb_array_length(session_responses) - 1) LOOP
            response_item := session_responses->i;
            IF (response_item->>'question_id') = p_question_id THEN
                question_responses := question_responses || response_item;
                total_resp := total_resp + 1;
                
                -- Check if correct
                IF (response_item->>'answer_id') = (target_question->>'correct') THEN
                    correct_resp := correct_resp + 1;
                END IF;
                
                -- Calculate response time
                started_time := (response_item->>'started')::timestamp;
                ended_time := (response_item->>'ended')::timestamp;
                response_time_ms := EXTRACT(EPOCH FROM (ended_time - started_time)) * 1000;
                total_time := total_time + response_time_ms;
                
                -- Count answer selections
                answer_id := response_item->>'answer_id';
                answer_count := COALESCE((answer_stats->>answer_id)::integer, 0) + 1;
                answer_stats := jsonb_set(answer_stats, ARRAY[answer_id], to_jsonb(answer_count));
            END IF;
        END LOOP;
    END IF;
    
    -- Calculate metrics
    IF total_resp > 0 THEN
        accuracy := (correct_resp::NUMERIC / total_resp) * 100;
        avg_time := total_time / total_resp;
    END IF;
    
    RETURN QUERY SELECT 
        p_question_id,
        target_question->>'question',
        total_resp,
        correct_resp,
        accuracy,
        avg_time,
        answer_stats;
END;
$function$;

-- 23. Update calculate_score function
CREATE OR REPLACE FUNCTION calculate_score(
    session_id_input TEXT,  -- Now using XID
    participant_id_input TEXT  -- Now using XID
)
RETURNS INTEGER
LANGUAGE plpgsql
AS $function$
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
    -- Validate XID formats
    IF NOT validate_xid_format(session_id_input) THEN
        RAISE EXCEPTION 'Invalid XID format for session_id: %', session_id_input;
    END IF;
    
    IF NOT validate_xid_format(participant_id_input) THEN
        RAISE EXCEPTION 'Invalid XID format for participant_id: %', participant_id_input;
    END IF;
    
    -- Get session data
    SELECT responses, current_questions, participants
    INTO session_record
    FROM game_sessions 
    WHERE id = session_id_input;
    
    IF session_record IS NULL THEN
        RAISE NOTICE 'Session not found: %', session_id_input;
        RETURN 0;
    END IF;
    
    -- Extract participant responses - handle optimized structure
    IF jsonb_typeof(session_record.responses) = 'array' AND jsonb_array_length(session_record.responses) > 0 THEN
        -- Look for participant in optimized structure
        -- Structure: [{"participant": "text", "answers": [...]}]
        SELECT participant INTO participant_group
        FROM jsonb_array_elements(session_record.responses) participant
        WHERE participant->>'participant' = participant_id_input;
        
        IF participant_group IS NOT NULL AND participant_group->'answers' IS NOT NULL THEN
            -- Found optimized structure with 'answers' field
            SELECT ARRAY(
                SELECT value 
                FROM jsonb_array_elements(participant_group->'answers')
            ) INTO participant_responses;
            RAISE NOTICE 'Found optimized structure: % responses for participant %', 
                array_length(participant_responses, 1), participant_id_input;
        ELSE
            -- Try legacy structure
            SELECT ARRAY(
                SELECT value 
                FROM jsonb_array_elements(session_record.responses) 
                WHERE value->>'participant_id' = participant_id_input
            ) INTO participant_responses;
            RAISE NOTICE 'Using legacy structure: % responses found', array_length(participant_responses, 1);
        END IF;
    ELSE
        -- Empty or invalid responses
        participant_responses := '{}';
        RAISE NOTICE 'No responses found for participant: %', participant_id_input;
    END IF;
    
    -- Get session questions
    IF session_record.current_questions IS NOT NULL AND jsonb_array_length(session_record.current_questions) > 0 THEN
        SELECT ARRAY(SELECT value FROM jsonb_array_elements(session_record.current_questions)) INTO session_questions;
        RAISE NOTICE 'Using current_questions: % questions found', array_length(session_questions, 1);
    ELSE
        -- Fallback to quiz table
        SELECT ARRAY(
            SELECT value 
            FROM quizzes q, jsonb_array_elements(q.questions) 
            WHERE q.id = (SELECT quiz_id FROM game_sessions WHERE id = session_id_input)
        ) INTO session_questions;
        RAISE NOTICE 'Using quiz questions: % questions found', array_length(session_questions, 1);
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
                RAISE NOTICE 'CORRECT! Question: %, Selected: %, Points: %, Total: %', 
                    question_item->>'id', response_item->>'answer_id', base_points, total_score;
            ELSE
                RAISE NOTICE 'Wrong. Question: %, Selected: %, Correct: %', 
                    question_item->>'id', response_item->>'answer_id', correct_answer_id;
            END IF;
        ELSE
            RAISE NOTICE 'Question not found for response: %', response_item->>'question_id';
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
    WHERE id = session_id_input;
    
    RAISE NOTICE 'FINAL SCORE for participant %: %', participant_id_input, total_score;
    RETURN total_score;
    
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'ERROR in calculate_score: %', SQLERRM;
        RETURN 0;
END;
$function$;

-- 24. Update get_game_leaderboard function
CREATE OR REPLACE FUNCTION get_game_leaderboard(
    p_session_id TEXT  -- Now using XID
)
RETURNS TABLE(
    participant_id TEXT,  -- Now using XID
    nickname TEXT,
    score INTEGER,
    rank INTEGER,
    user_id UUID,  -- Keep as UUID since it references profiles.id
    avatar_url TEXT,
    total_completion_time INTEGER
)
LANGUAGE plpgsql
AS $function$
DECLARE
    session_record RECORD;
    participant_record RECORD;
    current_rank INTEGER := 1;
    previous_score INTEGER := -1;
    previous_time INTEGER := -1;
    rank_counter INTEGER := 0;
BEGIN
    -- Validate XID format
    IF NOT validate_xid_format(p_session_id) THEN
        RAISE EXCEPTION 'Invalid XID format for session_id: %', p_session_id;
    END IF;
    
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
        (p.value->>'user_id')::UUID as user_id,  -- Cast to UUID since it references profiles.id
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
$function$;

-- 25. Update ensure_creator_as_owner trigger function
CREATE OR REPLACE FUNCTION ensure_creator_as_owner()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $function$
DECLARE
    creator_username TEXT;
    creator_member JSONB;
    existing_members JSONB;
BEGIN
    -- Only process if this is a new group creation
    IF TG_OP = 'INSERT' THEN
        -- Get creator's username from profiles table (creator_id is now TEXT containing UUID)
        SELECT username INTO creator_username
        FROM profiles
        WHERE auth_user_id = NEW.creator_id::UUID;  -- Use auth_user_id for lookup
        
        -- Fallback if username not found
        IF creator_username IS NULL THEN
            -- Try to get email from auth.users table
            SELECT COALESCE(
                SPLIT_PART(email, '@', 1),
                'User'
            ) INTO creator_username
            FROM auth.users
            WHERE id = NEW.creator_id::UUID;
            
            -- Final fallback
            IF creator_username IS NULL THEN
                creator_username := 'User';
            END IF;
        END IF;
        
        -- Create creator member object
        creator_member := jsonb_build_object(
            'user_id', NEW.creator_id::UUID,  -- Store as UUID in JSONB for auth.users reference
            'username', creator_username,
            'role', 'owner'
        );
        
        -- Check if members array exists and if creator is already in it
        existing_members := COALESCE(NEW.members, '[]'::jsonb);
        
        -- Check if creator is already in members array
        IF NOT EXISTS (
            SELECT 1
            FROM jsonb_array_elements(existing_members) as member
            WHERE (member->>'user_id')::UUID = NEW.creator_id::UUID
        ) THEN
            -- Add creator as owner to members array
            NEW.members := existing_members || jsonb_build_array(creator_member);
            
            RAISE NOTICE 'Added creator % as owner to group %', creator_username, NEW.name;
        ELSE
            RAISE NOTICE 'Creator % already exists in members for group %', creator_username, NEW.name;
        END IF;
        
        -- Ensure settings JSONB exists with default values if not provided (simplified structure)
        IF NEW.settings IS NULL THEN
            NEW.settings := jsonb_build_object(
                'members_can_invite', false,
                'admins_approval', true, -- Default to requiring approval for new groups
                'is_public', false, -- Default to private groups
                'max_members', '50' -- Default to 50 members
            );
            
            RAISE NOTICE 'Added default settings to group %', NEW.name;
        END IF;
    END IF;
    
    RETURN NEW;
END;
$function$;

COMMIT;

-- Verification: Check that functions have been updated
-- SELECT proname, prosrc FROM pg_proc WHERE proname LIKE '%game%' OR proname LIKE '%friendship%' OR proname LIKE '%group%';

-- Test XID validation
-- SELECT validate_xid_format('c9iqk5m6ed4lbcr11bfg') as valid_xid;
-- SELECT validate_xid_format('invalid-xid-format') as invalid_xid;

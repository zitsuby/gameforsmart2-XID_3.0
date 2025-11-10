-- ===================================
-- QUIZ PLATFORM - SCHEMA TEROPTIMASI
-- ===================================
-- Schema database yang dioptimalkan dengan menggabungkan beberapa table
-- menggunakan JSONB untuk meningkatkan performance dan mengurangi kompleksitas

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ===================================
-- CUSTOM TYPES
-- ===================================
CREATE TYPE user_status AS ENUM ('active', 'banned', 'suspended');
CREATE TYPE session_status AS ENUM ('waiting', 'active', 'completed', 'cancelled');
CREATE TYPE question_type AS ENUM ('multiple_choice', 'true_false', 'fill_blank');
CREATE TYPE report_status AS ENUM ('pending', 'investigating', 'resolved', 'dismissed');
CREATE TYPE violation_severity AS ENUM ('low', 'medium', 'high', 'critical');
CREATE TYPE notification_type AS ENUM ('system', 'game_invite', 'achievement', 'warning', 'ban_notice', 'group_invitation', 'group_request_approved', 'group_request_rejected', 'group_member_joined', 'group_member_left');

-- ===================================
-- TABLE UTAMA: PROFILES
-- ===================================
-- Menggabungkan semua data user, notifications, violations, dan admin actions dalam JSONB
CREATE TABLE profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    fullname TEXT,
    avatar_url TEXT,
    phone TEXT,
    address TEXT,
    organization TEXT,
    country TEXT,
    location TEXT,
    birthdate DATE,
    latitude NUMERIC(10, 8),
    longitude NUMERIC(11, 8),
    language VARCHAR(10) DEFAULT 'id',
    role TEXT DEFAULT 'student',
    
    -- Status dan moderasi
    is_admin BOOLEAN DEFAULT FALSE,
    is_banned BOOLEAN DEFAULT FALSE,
    is_suspended BOOLEAN DEFAULT FALSE,
    warnings_count INTEGER DEFAULT 0,
    threat_level TEXT DEFAULT 'low',
    
    -- Timestamps moderasi
    banned_at TIMESTAMP WITH TIME ZONE,
    banned_by UUID REFERENCES profiles(id),
    banned_reason TEXT,
    suspended_at TIMESTAMP WITH TIME ZONE,
    suspended_by UUID REFERENCES profiles(id),
    suspended_reason TEXT,
    
    -- JSONB: Violations
    -- Format: [{"id": "uuid", "report_id": "uuid", "created_by": "uuid", "violation_type": "text", "severity": "low|medium|high|critical", "reason": "text", "description": "text", "expires_at": "timestamp", "created_at": "timestamp"}]
    violations JSONB DEFAULT '[]'::jsonb,
    
    -- JSONB: Admin Actions (untuk admin users)
    -- Format: [{"id": "uuid", "target_user_id": "uuid", "target_username": "text", "target_content_type": "text", "target_content_id": "uuid", "action_type": "text", "reason": "text", "description": "text", "metadata": {}, "created_at": "timestamp"}]
    admin_actions JSONB DEFAULT '[]'::jsonb,
    
    -- JSONB: Notifications
    -- Format: [{"id": "uuid", "type": "system|game_invite|achievement|warning|ban_notice|group_invitation", "title": "text", "message": "text", "data": {}, "is_read": boolean, "read_at": "timestamp", "created_at": "timestamp", "expires_at": "timestamp"}]
    notifications JSONB DEFAULT '[]'::jsonb,
    
    -- Activity tracking
    last_active TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT valid_coordinates CHECK (
        (latitude IS NULL AND longitude IS NULL) OR 
        (latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)
    ),
    CONSTRAINT valid_birthdate CHECK (birthdate <= CURRENT_DATE),
    CONSTRAINT valid_warnings CHECK (warnings_count >= 0)
);

-- ===================================
-- TABLE UTAMA: QUIZZES
-- ===================================
-- Menggabungkan questions dan answers dalam JSONB
CREATE TABLE quizzes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL,
    description TEXT,
    category TEXT,
    language TEXT DEFAULT 'id',
    image_url TEXT,
    cover_image TEXT,
    is_public BOOLEAN DEFAULT TRUE,
    creator_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    
    -- JSONB: Questions dengan answers
    -- Format: [{"id": "uuid", "question_text": "text", "question_type": "multiple_choice|true_false|fill_blank", "image_url": "text", "points": 1000, "time_limit": 20, "order_index": 0, "answers": [{"id": "uuid", "answer_text": "text", "color": "#e74c3c", "image_url": "text", "order_index": 0, "is_correct": boolean}], "created_at": "timestamp"}]
    questions JSONB DEFAULT '[]'::jsonb,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ===================================
-- TABLE UTAMA: GAME_SESSIONS
-- ===================================
-- Menggabungkan participants, responses, dan chat messages dalam JSONB
CREATE TABLE game_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    quiz_id UUID NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
    host_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    game_pin TEXT NOT NULL UNIQUE,
    status TEXT DEFAULT 'waiting',
    current_question INTEGER DEFAULT 0,
    total_time_minutes INTEGER DEFAULT 60,
    question_limit TEXT DEFAULT 'all',
    game_end_mode TEXT DEFAULT 'manual',
    allow_join_after_start BOOLEAN DEFAULT FALSE,
    
    -- JSONB: Participants
    -- Format: [{"id": "uuid", "user_id": "uuid", "nickname": "text", "avatar_url": "text", "score": 0, "joined_at": "timestamp"}]
    participants JSONB DEFAULT '[]'::jsonb,
    
    -- JSONB: Game Responses
    -- Format: [{"id": "uuid", "participant_id": "uuid", "question_id": "uuid", "answer_id": "uuid", "response_time": 0, "points_earned": 0, "cumulative_time": 0, "started_at": "timestamp", "answered_at": "timestamp", "ended_at": "timestamp"}]
    responses JSONB DEFAULT '[]'::jsonb,
    
    -- JSONB: Chat Messages
    -- Format: [{"id": "uuid", "user_id": "uuid", "nickname": "text", "avatar_url": "text", "message": "text", "message_type": "text", "is_important": false, "read_by": {"user_id": "timestamp"}, "read_receipts": [{"id": "uuid", "user_id": "uuid", "nickname": "text", "avatar_url": "text", "read_at": "timestamp"}], "created_at": "timestamp", "updated_at": "timestamp"}]
    chat_messages JSONB DEFAULT '[]'::jsonb,
    
    -- Timing fields
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    countdown_started_at TIMESTAMP WITH TIME ZONE,
    started_at TIMESTAMP WITH TIME ZONE,
    ended_at TIMESTAMP WITH TIME ZONE,
    
    CONSTRAINT valid_total_time CHECK (total_time_minutes > 0),
    CONSTRAINT valid_session_timing CHECK (
        (started_at IS NULL OR ended_at IS NULL) OR 
        (ended_at >= started_at)
    )
);

-- ===================================
-- TABLE UTAMA: LEARN_SESSIONS
-- ===================================
-- Individual learning sessions dengan responses dalam JSONB
CREATE TABLE learn_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    quiz_id UUID NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    status TEXT DEFAULT 'active',
    total_time_minutes INTEGER DEFAULT 60,
    question_limit TEXT DEFAULT 'all',
    excluded_questions UUID[],
    question_order UUID[],
    is_randomized BOOLEAN DEFAULT FALSE,
    
    -- JSONB: Learn Responses
    -- Format: [{"id": "uuid", "question_id": "uuid", "answer_id": "uuid", "is_correct": false, "points": 0, "cumulative_time": 0, "started_at": "timestamp", "ended_at": "timestamp", "created_at": "timestamp", "updated_at": "timestamp"}]
    responses JSONB DEFAULT '[]'::jsonb,
    
    -- Timing fields
    started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    ended_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    CONSTRAINT valid_learn_time CHECK (total_time_minutes > 0),
    CONSTRAINT valid_learn_timing CHECK (
        (ended_at IS NULL) OR (ended_at >= started_at)
    )
);

-- ===================================
-- TABLE UTAMA: GROUPS
-- ===================================
-- Groups dengan members, messages, activities, dan settings dalam JSONB
CREATE TABLE groups (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    description TEXT,
    avatar_url TEXT,
    cover_url TEXT,
    creator_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    invite_code TEXT UNIQUE NOT NULL,
    max_members INTEGER DEFAULT 5,
    is_active BOOLEAN DEFAULT TRUE,
    is_public BOOLEAN DEFAULT FALSE,
    
    -- JSONB: Group Members
    -- Format: [{"id": "uuid", "user_id": "uuid", "username": "text", "fullname": "text", "avatar_url": "text", "role": "owner|admin|moderator|member", "joined_at": "timestamp"}]
    members JSONB DEFAULT '[]'::jsonb,
    
    -- JSONB: Group Messages
    -- Format: [{"id": "uuid", "user_id": "uuid", "username": "text", "avatar_url": "text", "message_text": "text", "message_type": "text|image|system", "created_at": "timestamp", "updated_at": "timestamp", "read_by": [{"user_id": "uuid", "read_at": "timestamp"}]}]
    messages JSONB DEFAULT '[]'::jsonb,
    
    -- JSONB: Group Activities
    -- Format: [{"id": "uuid", "user_id": "uuid", "username": "text", "activity_type": "member_joined|member_left|quiz_shared|message_sent", "description": "text", "metadata": {}, "created_at": "timestamp"}]
    activities JSONB DEFAULT '[]'::jsonb,
    
    -- JSONB: Join Requests
    -- Format: [{"id": "uuid", "user_id": "uuid", "username": "text", "fullname": "text", "avatar_url": "text", "status": "pending|approved|rejected", "requested_at": "timestamp", "processed_at": "timestamp", "processed_by": "uuid"}]
    join_requests JSONB DEFAULT '[]'::jsonb,
    
    -- JSONB: Kicked Members (untuk tracking)
    -- Format: [{"id": "uuid", "user_id": "uuid", "username": "text", "kicked_by": "uuid", "kicked_by_username": "text", "reason": "text", "kicked_at": "timestamp"}]
    kicked_members JSONB DEFAULT '[]'::jsonb,
    
    -- JSONB: Group Settings
    -- Format: {"allow_member_invite": false, "require_approval": true, "auto_accept_quiz": false, "max_quiz_per_day": 5, "allow_chat": true, "chat_moderation": false}
    settings JSONB DEFAULT '{"allow_member_invite": false, "require_approval": true, "auto_accept_quiz": false, "max_quiz_per_day": 5, "allow_chat": true, "chat_moderation": false}'::jsonb,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ===================================
-- TABLE TERPISAH: REPORTS & REPORT_CATEGORIES
-- ===================================
-- Tetap terpisah karena digunakan untuk investigasi admin
CREATE TABLE report_categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE reports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    reporter_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    reported_user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    reported_content_type TEXT, -- 'quiz', 'question', 'message', 'profile', 'group'
    reported_content_id UUID,
    report_type TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    evidence_url TEXT,
    status TEXT DEFAULT 'pending',
    admin_notes TEXT,
    resolved_by UUID REFERENCES profiles(id),
    resolved_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ===================================
-- INDEXES UNTUK PERFORMANCE
-- ===================================

-- Profiles indexes
CREATE INDEX idx_profiles_username ON profiles(username);
CREATE INDEX idx_profiles_email ON profiles(email);
CREATE INDEX idx_profiles_is_banned ON profiles(is_banned);
CREATE INDEX idx_profiles_is_suspended ON profiles(is_suspended);
CREATE INDEX idx_profiles_last_active ON profiles(last_active);
CREATE INDEX idx_profiles_role ON profiles(role);

-- JSONB indexes untuk profiles
CREATE INDEX idx_profiles_violations ON profiles USING GIN (violations);
CREATE INDEX idx_profiles_admin_actions ON profiles USING GIN (admin_actions);
CREATE INDEX idx_profiles_notifications ON profiles USING GIN (notifications);

-- Quizzes indexes
CREATE INDEX idx_quizzes_creator ON quizzes(creator_id);
CREATE INDEX idx_quizzes_category ON quizzes(category);
CREATE INDEX idx_quizzes_is_public ON quizzes(is_public);
CREATE INDEX idx_quizzes_language ON quizzes(language);
CREATE INDEX idx_quizzes_questions ON quizzes USING GIN (questions);

-- Game sessions indexes
CREATE INDEX idx_game_sessions_host ON game_sessions(host_id);
CREATE INDEX idx_game_sessions_quiz ON game_sessions(quiz_id);
CREATE INDEX idx_game_sessions_pin ON game_sessions(game_pin);
CREATE INDEX idx_game_sessions_status ON game_sessions(status);
CREATE INDEX idx_game_sessions_participants ON game_sessions USING GIN (participants);
CREATE INDEX idx_game_sessions_responses ON game_sessions USING GIN (responses);
CREATE INDEX idx_game_sessions_chat ON game_sessions USING GIN (chat_messages);

-- Learn sessions indexes
CREATE INDEX idx_learn_sessions_user ON learn_sessions(user_id);
CREATE INDEX idx_learn_sessions_quiz ON learn_sessions(quiz_id);
CREATE INDEX idx_learn_sessions_status ON learn_sessions(status);
CREATE INDEX idx_learn_sessions_responses ON learn_sessions USING GIN (responses);

-- Groups indexes
CREATE INDEX idx_groups_creator ON groups(creator_id);
CREATE INDEX idx_groups_invite_code ON groups(invite_code);
CREATE INDEX idx_groups_is_active ON groups(is_active);
CREATE INDEX idx_groups_is_public ON groups(is_public);
CREATE INDEX idx_groups_members ON groups USING GIN (members);
CREATE INDEX idx_groups_messages ON groups USING GIN (messages);
CREATE INDEX idx_groups_activities ON groups USING GIN (activities);
CREATE INDEX idx_groups_join_requests ON groups USING GIN (join_requests);

-- Reports indexes
CREATE INDEX idx_reports_reporter ON reports(reporter_id);
CREATE INDEX idx_reports_reported_user ON reports(reported_user_id);
CREATE INDEX idx_reports_status ON reports(status);
CREATE INDEX idx_reports_type ON reports(report_type);

-- ===================================
-- HELPER FUNCTIONS UNTUK JSONB OPERATIONS
-- ===================================

-- Function untuk generate game PIN
CREATE OR REPLACE FUNCTION generate_game_pin()
RETURNS TEXT AS $$
DECLARE
    pin TEXT;
    exists BOOLEAN;
BEGIN
    LOOP
        pin := LPAD(FLOOR(RANDOM() * 1000000)::TEXT, 6, '0');
        SELECT EXISTS(SELECT 1 FROM game_sessions WHERE game_pin = pin AND status != 'completed') INTO exists;
        IF NOT exists THEN
            EXIT;
        END IF;
    END LOOP;
    RETURN pin;
END;
$$ LANGUAGE plpgsql;

-- Function untuk generate invite code
CREATE OR REPLACE FUNCTION generate_invite_code()
RETURNS TEXT AS $$
DECLARE
    code TEXT;
    exists BOOLEAN;
BEGIN
    LOOP
        code := UPPER(SUBSTRING(MD5(RANDOM()::TEXT) FROM 1 FOR 8));
        SELECT EXISTS(SELECT 1 FROM groups WHERE invite_code = code) INTO exists;
        IF NOT exists THEN
            EXIT;
        END IF;
    END LOOP;
    RETURN code;
END;
$$ LANGUAGE plpgsql;

-- Function untuk calculate points berdasarkan response time
CREATE OR REPLACE FUNCTION calculate_points(base_points INTEGER, response_time INTEGER, time_limit INTEGER)
RETURNS INTEGER AS $$
BEGIN
    -- Points berkurang berdasarkan waktu response
    -- Minimum 50% dari base points, maksimum 100%
    RETURN GREATEST(
        FLOOR(base_points * 0.5),
        FLOOR(base_points * (1 - (response_time::FLOAT / (time_limit * 1000) * 0.5)))
    );
END;
$$ LANGUAGE plpgsql;

-- Function untuk add notification ke user
CREATE OR REPLACE FUNCTION add_user_notification(
    p_user_id UUID,
    p_type TEXT,
    p_title TEXT,
    p_message TEXT,
    p_data JSONB DEFAULT '{}'::jsonb,
    p_expires_at TIMESTAMP WITH TIME ZONE DEFAULT NULL
) RETURNS UUID AS $$
DECLARE
    notification_id UUID;
    notification_obj JSONB;
BEGIN
    notification_id := uuid_generate_v4();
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
    WHERE id = p_user_id;
    
    RETURN notification_id;
END;
$$ LANGUAGE plpgsql;

-- Function untuk mark notification as read
CREATE OR REPLACE FUNCTION mark_notification_read(
    p_user_id UUID,
    p_notification_id UUID
) RETURNS BOOLEAN AS $$
DECLARE
    updated_notifications JSONB;
BEGIN
    -- Update notification dengan mark as read
    UPDATE profiles 
    SET notifications = (
        SELECT jsonb_agg(
            CASE 
                WHEN (notif->>'id')::UUID = p_notification_id 
                THEN notif || jsonb_build_object('is_read', true, 'read_at', NOW())
                ELSE notif
            END
        )
        FROM jsonb_array_elements(notifications) AS notif
    ),
    updated_at = NOW()
    WHERE id = p_user_id;
    
    RETURN FOUND;
END;
$$ LANGUAGE plpgsql;

-- Function untuk add violation ke user
CREATE OR REPLACE FUNCTION add_user_violation(
    p_user_id UUID,
    p_report_id UUID,
    p_created_by UUID,
    p_violation_type TEXT,
    p_severity TEXT,
    p_reason TEXT,
    p_description TEXT DEFAULT NULL,
    p_expires_at TIMESTAMP WITH TIME ZONE DEFAULT NULL
) RETURNS UUID AS $$
DECLARE
    violation_id UUID;
    violation_obj JSONB;
BEGIN
    violation_id := uuid_generate_v4();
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
    WHERE id = p_user_id;
    
    RETURN violation_id;
END;
$$ LANGUAGE plpgsql;

-- Function untuk add admin action
CREATE OR REPLACE FUNCTION add_admin_action(
    p_admin_id UUID,
    p_target_user_id UUID,
    p_target_username TEXT,
    p_target_content_type TEXT,
    p_target_content_id UUID,
    p_action_type TEXT,
    p_reason TEXT,
    p_description TEXT DEFAULT NULL,
    p_metadata JSONB DEFAULT '{}'::jsonb
) RETURNS UUID AS $$
DECLARE
    action_id UUID;
    action_obj JSONB;
BEGIN
    action_id := uuid_generate_v4();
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
    WHERE id = p_admin_id;
    
    RETURN action_id;
END;
$$ LANGUAGE plpgsql;

-- Function untuk add member ke group
CREATE OR REPLACE FUNCTION add_group_member(
    p_group_id UUID,
    p_user_id UUID,
    p_username TEXT,
    p_fullname TEXT,
    p_avatar_url TEXT,
    p_role TEXT DEFAULT 'member'
) RETURNS UUID AS $$
DECLARE
    member_id UUID;
    member_obj JSONB;
BEGIN
    member_id := uuid_generate_v4();
    member_obj := jsonb_build_object(
        'id', member_id,
        'user_id', p_user_id,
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
$$ LANGUAGE plpgsql;

-- Function untuk remove member dari group
CREATE OR REPLACE FUNCTION remove_group_member(
    p_group_id UUID,
    p_user_id UUID
) RETURNS BOOLEAN AS $$
BEGIN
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
$$ LANGUAGE plpgsql;

-- Function untuk add group message
CREATE OR REPLACE FUNCTION add_group_message(
    p_group_id UUID,
    p_user_id UUID,
    p_username TEXT,
    p_avatar_url TEXT,
    p_message_text TEXT,
    p_message_type TEXT DEFAULT 'text'
) RETURNS UUID AS $$
DECLARE
    message_id UUID;
    message_obj JSONB;
BEGIN
    message_id := uuid_generate_v4();
    message_obj := jsonb_build_object(
        'id', message_id,
        'user_id', p_user_id,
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
$$ LANGUAGE plpgsql;

-- Function untuk add group activity
CREATE OR REPLACE FUNCTION add_group_activity(
    p_group_id UUID,
    p_user_id UUID,
    p_username TEXT,
    p_activity_type TEXT,
    p_description TEXT,
    p_metadata JSONB DEFAULT '{}'::jsonb
) RETURNS UUID AS $$
DECLARE
    activity_id UUID;
    activity_obj JSONB;
BEGIN
    activity_id := uuid_generate_v4();
    activity_obj := jsonb_build_object(
        'id', activity_id,
        'user_id', p_user_id,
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
$$ LANGUAGE plpgsql;

-- Function untuk get user groups
CREATE OR REPLACE FUNCTION get_user_groups(p_user_id UUID)
RETURNS TABLE (
    group_id UUID,
    group_name TEXT,
    group_description TEXT,
    group_avatar_url TEXT,
    group_cover_url TEXT,
    creator_id UUID,
    invite_code TEXT,
    max_members INTEGER,
    is_active BOOLEAN,
    is_public BOOLEAN,
    user_role TEXT,
    member_count INTEGER,
    created_at TIMESTAMP WITH TIME ZONE,
    updated_at TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        g.id,
        g.name,
        g.description,
        g.avatar_url,
        g.cover_url,
        g.creator_id,
        g.invite_code,
        g.max_members,
        g.is_active,
        g.is_public,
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
$$ LANGUAGE plpgsql;

-- Function untuk get game leaderboard
CREATE OR REPLACE FUNCTION get_game_leaderboard(p_session_id UUID)
RETURNS TABLE (
    participant_id UUID,
    user_id UUID,
    nickname TEXT,
    avatar_url TEXT,
    score INTEGER,
    rank INTEGER
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        (participant->>'id')::UUID,
        (participant->>'user_id')::UUID,
        participant->>'nickname',
        participant->>'avatar_url',
        (participant->>'score')::INTEGER,
        ROW_NUMBER() OVER (ORDER BY (participant->>'score')::INTEGER DESC)::INTEGER as rank
    FROM game_sessions gs,
         jsonb_array_elements(gs.participants) AS participant
    WHERE gs.id = p_session_id
    ORDER BY (participant->>'score')::INTEGER DESC;
END;
$$ LANGUAGE plpgsql;

-- ===================================
-- TRIGGERS UNTUK AUTO-UPDATE TIMESTAMPS
-- ===================================

-- Function untuk update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply triggers ke table yang relevan
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON profiles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_quizzes_updated_at BEFORE UPDATE ON quizzes
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_learn_sessions_updated_at BEFORE UPDATE ON learn_sessions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_groups_updated_at BEFORE UPDATE ON groups
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_reports_updated_at BEFORE UPDATE ON reports
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ===================================
-- ENABLE ROW LEVEL SECURITY
-- ===================================

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE game_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE learn_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE report_categories ENABLE ROW LEVEL SECURITY;

-- ===================================
-- RLS POLICIES - PROFILES
-- ===================================

-- Users can view their own profile
CREATE POLICY "Users can view own profile" ON profiles
    FOR SELECT USING (auth.uid() = id);

-- Users can update their own profile
CREATE POLICY "Users can update own profile" ON profiles
    FOR UPDATE USING (auth.uid() = id);

-- Admins can view all profiles
CREATE POLICY "Admins can view all profiles" ON profiles
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM profiles 
            WHERE id = auth.uid() AND is_admin = true
        )
    );

-- Admins can update all profiles
CREATE POLICY "Admins can update all profiles" ON profiles
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM profiles 
            WHERE id = auth.uid() AND is_admin = true
        )
    );

-- ===================================
-- RLS POLICIES - QUIZZES
-- ===================================

-- Users can view public quizzes
CREATE POLICY "Users can view public quizzes" ON quizzes
    FOR SELECT USING (is_public = true OR creator_id = auth.uid());

-- Users can create quizzes
CREATE POLICY "Users can create quizzes" ON quizzes
    FOR INSERT WITH CHECK (creator_id = auth.uid());

-- Users can update their own quizzes
CREATE POLICY "Users can update own quizzes" ON quizzes
    FOR UPDATE USING (creator_id = auth.uid());

-- Users can delete their own quizzes
CREATE POLICY "Users can delete own quizzes" ON quizzes
    FOR DELETE USING (creator_id = auth.uid());

-- ===================================
-- RLS POLICIES - GAME SESSIONS
-- ===================================

-- Users can view game sessions they participate in or host
CREATE POLICY "Users can view relevant game sessions" ON game_sessions
    FOR SELECT USING (
        host_id = auth.uid() OR 
        EXISTS (
            SELECT 1 
            FROM jsonb_array_elements(participants) AS participant
            WHERE (participant->>'user_id')::UUID = auth.uid()
        )
    );

-- Users can create game sessions
CREATE POLICY "Users can create game sessions" ON game_sessions
    FOR INSERT WITH CHECK (host_id = auth.uid());

-- Hosts can update their game sessions
CREATE POLICY "Hosts can update own game sessions" ON game_sessions
    FOR UPDATE USING (host_id = auth.uid());

-- ===================================
-- RLS POLICIES - LEARN SESSIONS
-- ===================================

-- Users can only access their own learn sessions
CREATE POLICY "Users can manage own learn sessions" ON learn_sessions
    FOR ALL USING (user_id = auth.uid());

-- ===================================
-- RLS POLICIES - GROUPS
-- ===================================

-- Users can view groups they are members of
CREATE POLICY "Users can view member groups" ON groups
    FOR SELECT USING (
        EXISTS (
            SELECT 1 
            FROM jsonb_array_elements(members) AS member
            WHERE (member->>'user_id')::UUID = auth.uid()
        )
    );

-- Users can create groups
CREATE POLICY "Users can create groups" ON groups
    FOR INSERT WITH CHECK (creator_id = auth.uid());

-- Group owners and admins can update groups
CREATE POLICY "Group owners can update groups" ON groups
    FOR UPDATE USING (
        creator_id = auth.uid() OR
        EXISTS (
            SELECT 1 
            FROM jsonb_array_elements(members) AS member
            WHERE (member->>'user_id')::UUID = auth.uid() 
            AND member->>'role' IN ('owner', 'admin')
        )
    );

-- ===================================
-- RLS POLICIES - REPORTS
-- ===================================

-- Users can view their own reports
CREATE POLICY "Users can view own reports" ON reports
    FOR SELECT USING (reporter_id = auth.uid());

-- Users can create reports
CREATE POLICY "Users can create reports" ON reports
    FOR INSERT WITH CHECK (reporter_id = auth.uid());

-- Admins can view all reports
CREATE POLICY "Admins can view all reports" ON reports
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM profiles 
            WHERE id = auth.uid() AND is_admin = true
        )
    );

-- Admins can update reports
CREATE POLICY "Admins can update reports" ON reports
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM profiles 
            WHERE id = auth.uid() AND is_admin = true
        )
    );

-- ===================================
-- SAMPLE DATA
-- ===================================

-- Insert sample report categories
INSERT INTO report_categories (name, description) VALUES
('Inappropriate Content', 'Konten yang melanggar pedoman komunitas'),
('Spam', 'Konten berulang atau tidak diinginkan'),
('Harassment', 'Perilaku bullying atau pelecehan'),
('Copyright Violation', 'Penggunaan materi berhak cipta tanpa izin'),
('Technical Issue', 'Bug platform atau masalah teknis'),
('Cheating', 'Kecurangan dalam quiz atau permainan'),
('Offensive Language', 'Penggunaan bahasa yang menyinggung');

-- Success message
SELECT 'Quiz Platform Optimized Database berhasil dibuat!' as message,
       'Total Tables: 7 (Profiles, Quizzes, Game_Sessions, Learn_Sessions, Groups, Reports, Report_Categories)' as info,
       'JSONB digunakan untuk: Notifications, Violations, Admin_Actions, Questions+Answers, Participants+Responses+Chat, Group_Members+Messages+Activities' as optimization;


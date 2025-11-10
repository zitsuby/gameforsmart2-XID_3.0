-- Quiz Platform PostgreSQL Database - Denormalized Version
-- Optimized database with JSONB columns for better performance and flexibility

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create custom types for better data validation
CREATE TYPE user_status AS ENUM ('active', 'banned', 'suspended');
CREATE TYPE session_status AS ENUM ('waiting', 'active', 'completed', 'cancelled');
CREATE TYPE question_type AS ENUM ('multiple_choice', 'true_false', 'fill_blank');
CREATE TYPE report_status AS ENUM ('pending', 'investigating', 'resolved', 'dismissed');
CREATE TYPE violation_severity AS ENUM ('low', 'medium', 'high', 'critical');
CREATE TYPE notification_type AS ENUM ('system', 'game_invite', 'achievement', 'warning', 'ban_notice');

-- ===================================
-- CORE USER MANAGEMENT
-- ===================================

-- Profiles table (main user information) - includes violations and admin actions as JSONB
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
    
    -- Status and moderation fields
    is_admin BOOLEAN DEFAULT FALSE,
    is_banned BOOLEAN DEFAULT FALSE,
    is_suspended BOOLEAN DEFAULT FALSE,
    warnings_count INTEGER DEFAULT 0,
    threat_level TEXT DEFAULT 'low',
    
    -- Moderation timestamps and references
    banned_at TIMESTAMP WITH TIME ZONE,
    banned_by UUID REFERENCES profiles(id),
    banned_reason TEXT,
    suspended_at TIMESTAMP WITH TIME ZONE,
    suspended_by UUID REFERENCES profiles(id),
    suspended_reason TEXT,
    
    -- Denormalized violations as JSONB array
    -- Format: [{"id": "uuid", "report_id": "uuid", "created_by": "uuid", "violation_type": "text", "severity": "low|medium|high|critical", "reason": "text", "description": "text", "expires_at": "timestamp", "created_at": "timestamp"}]
    violations JSONB DEFAULT '[]'::jsonb,
    
    -- Denormalized admin actions taken by this admin as JSONB array (only for admin users)
    -- Format: [{"id": "uuid", "target_user_id": "uuid", "target_username": "text", "target_content_type": "text", "target_content_id": "uuid", "action_type": "text", "reason": "text", "description": "text", "metadata": {}, "created_at": "timestamp"}]
    admin_actions JSONB DEFAULT '[]'::jsonb,
    
    -- Denormalized notifications as JSONB array
    -- Format: [{"id": "uuid", "type": "system|game_invite|achievement|warning|ban_notice", "title": "text", "message": "text", "data": {}, "is_read": boolean, "created_at": "timestamp", "updated_at": "timestamp"}]
    notifications JSONB DEFAULT '[]'::jsonb,
    
    -- Activity tracking
    last_active TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT valid_coordinates CHECK (
        (latitude IS NULL AND longitude IS NULL) OR 
        (latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)
    ),
    CONSTRAINT valid_birthdate CHECK (birthdate <= CURRENT_DATE),
    CONSTRAINT valid_warnings CHECK (warnings_count >= 0)
);

-- ===================================
-- QUIZ CONTENT MANAGEMENT
-- ===================================

-- Quizzes table with embedded questions and answers as JSONB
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
    
    -- Denormalized questions with their answers as JSONB array
    -- Format: [{"id": "uuid", "question_text": "text", "question_type": "multiple_choice|true_false|fill_blank", "image_url": "text", "points": 100, "order_index": 0, "answers": [{"id": "uuid", "answer_text": "text", "color": "text", "image_url": "text", "order_index": 0, "is_correct": boolean}], "created_at": "timestamp"}]
    questions JSONB DEFAULT '[]'::jsonb,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ===================================
-- GAME SESSION MANAGEMENT
-- ===================================

-- Game sessions table with embedded participants, responses, and chat messages
CREATE TABLE game_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    quiz_id UUID NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
    host_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    game_pin TEXT NOT NULL UNIQUE,
    status TEXT DEFAULT 'waiting',
    total_time_minutes INTEGER DEFAULT 60,
    question_limit TEXT, -- can be "all" or number
    game_end_mode TEXT DEFAULT 'manual',
    allow_join_after_start BOOLEAN DEFAULT FALSE,
    
    -- Denormalized participants as JSONB array
    -- Format: [{"id": "uuid", "user_id": "uuid", "nickname": "text", "score": 0, "joined_at": "timestamp"}]
    participants JSONB DEFAULT '[]'::jsonb,
    
    -- Denormalized game responses as JSONB array
    -- Format: [{"id": "uuid", "participant_id": "uuid", "question_id": "uuid", "answer_id": "uuid", "cumulative_time": 0, "started_at": "timestamp", "answered_at": "timestamp", "ended_at": "timestamp"}]
    responses JSONB DEFAULT '[]'::jsonb,
    
    -- Denormalized chat messages as JSONB array
    -- Format: [{"id": "uuid", "user_id": "uuid", "nickname": "text", "avatar_url": "text", "message": "text", "is_important": false, "read_by": {"user_id": "timestamp"}, "read_receipts": [{"id": "uuid", "user_id": "uuid", "nickname": "text", "avatar_url": "text", "read_at": "timestamp"}], "created_at": "timestamp", "updated_at": "timestamp"}]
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
-- INDIVIDUAL LEARNING SESSIONS
-- ===================================

-- Learn sessions table with embedded responses
CREATE TABLE learn_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    quiz_id UUID NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    status TEXT DEFAULT 'active',
    total_time_minutes INTEGER DEFAULT 60,
    question_limit TEXT, -- can be "all" or number
    excluded_questions UUID[], -- array of question IDs to exclude
    question_order UUID[], -- array defining question order
    is_randomized BOOLEAN DEFAULT FALSE,
    
    -- Denormalized learn responses as JSONB array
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
-- REPORTING AND MODERATION SYSTEM
-- ===================================

-- Report categories table (kept separate as reference data)
CREATE TABLE report_categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Reports table (kept separate as it's used for admin investigation)
CREATE TABLE reports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    reporter_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    reported_user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    reported_content_type TEXT, -- 'quiz', 'question', 'message', 'profile', etc.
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
-- INDEXES FOR PERFORMANCE
-- ===================================

-- Profile indexes
CREATE INDEX idx_profiles_username ON profiles(username);
CREATE INDEX idx_profiles_email ON profiles(email);
CREATE INDEX idx_profiles_is_banned ON profiles(is_banned);
CREATE INDEX idx_profiles_is_suspended ON profiles(is_suspended);
CREATE INDEX idx_profiles_last_active ON profiles(last_active);

-- JSONB indexes for profiles
CREATE INDEX idx_profiles_violations ON profiles USING GIN (violations);
CREATE INDEX idx_profiles_admin_actions ON profiles USING GIN (admin_actions);
CREATE INDEX idx_profiles_notifications ON profiles USING GIN (notifications);

-- Quiz indexes
CREATE INDEX idx_quizzes_creator ON quizzes(creator_id);
CREATE INDEX idx_quizzes_category ON quizzes(category);
CREATE INDEX idx_quizzes_is_public ON quizzes(is_public);
CREATE INDEX idx_quizzes_questions ON quizzes USING GIN (questions);

-- Game session indexes
CREATE INDEX idx_game_sessions_host ON game_sessions(host_id);
CREATE INDEX idx_game_sessions_quiz ON game_sessions(quiz_id);
CREATE INDEX idx_game_sessions_pin ON game_sessions(game_pin);
CREATE INDEX idx_game_sessions_status ON game_sessions(status);
CREATE INDEX idx_game_sessions_participants ON game_sessions USING GIN (participants);
CREATE INDEX idx_game_sessions_responses ON game_sessions USING GIN (responses);
CREATE INDEX idx_game_sessions_chat ON game_sessions USING GIN (chat_messages);

-- Learn session indexes
CREATE INDEX idx_learn_sessions_user ON learn_sessions(user_id);
CREATE INDEX idx_learn_sessions_quiz ON learn_sessions(quiz_id);
CREATE INDEX idx_learn_sessions_responses ON learn_sessions USING GIN (responses);

-- Reporting indexes
CREATE INDEX idx_reports_reporter ON reports(reporter_id);
CREATE INDEX idx_reports_reported_user ON reports(reported_user_id);
CREATE INDEX idx_reports_status ON reports(status);

-- ===================================
-- HELPER FUNCTIONS FOR JSONB OPERATIONS
-- ===================================

-- Function to add notification to user
CREATE OR REPLACE FUNCTION add_user_notification(
    p_user_id UUID,
    p_type TEXT,
    p_title TEXT,
    p_message TEXT,
    p_data JSONB DEFAULT '{}'::jsonb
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
        'created_at', NOW(),
        'updated_at', NOW()
    );
    
    UPDATE profiles 
    SET notifications = notifications || notification_obj
    WHERE id = p_user_id;
    
    RETURN notification_id;
END;
$$ LANGUAGE plpgsql;

-- Function to add violation to user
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
    SET violations = violations || violation_obj
    WHERE id = p_user_id;
    
    RETURN violation_id;
END;
$$ LANGUAGE plpgsql;

-- Function to add admin action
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
    SET admin_actions = admin_actions || action_obj
    WHERE id = p_admin_id;
    
    RETURN action_id;
END;
$$ LANGUAGE plpgsql;

-- ===================================
-- TRIGGERS FOR AUTO-UPDATING TIMESTAMPS
-- ===================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply trigger to relevant tables
CREATE TRIGGER update_quizzes_updated_at BEFORE UPDATE ON quizzes
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_learn_sessions_updated_at BEFORE UPDATE ON learn_sessions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_reports_updated_at BEFORE UPDATE ON reports
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ===================================
-- SAMPLE DATA FOR TESTING
-- ===================================

-- Insert sample report categories
INSERT INTO report_categories (name, description) VALUES
('Inappropriate Content', 'Content that violates community guidelines'),
('Spam', 'Repetitive or unwanted content'),
('Harassment', 'Bullying or harassment behavior'),
('Copyright Violation', 'Unauthorized use of copyrighted material'),
('Technical Issue', 'Platform bugs or technical problems');

-- Insert sample admin user
INSERT INTO profiles (username, email, fullname, is_admin, role) VALUES
('admin', 'admin@quizplatform.com', 'System Administrator', true, 'admin');

-- Success message
SELECT 'Quiz Platform Denormalized Database created successfully!' as message;
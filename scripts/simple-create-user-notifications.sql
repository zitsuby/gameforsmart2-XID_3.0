-- Simple creation of user_notifications table
-- Run this first, then check if it works

CREATE TABLE IF NOT EXISTS public.user_notifications (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    message TEXT,
    data JSONB,
    read_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.user_notifications ENABLE ROW LEVEL SECURITY;

-- Basic policies
CREATE POLICY "Users view own" ON public.user_notifications FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Users update own" ON public.user_notifications FOR UPDATE USING (user_id = auth.uid());  
CREATE POLICY "Service insert" ON public.user_notifications FOR INSERT WITH CHECK (true);


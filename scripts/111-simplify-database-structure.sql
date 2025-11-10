-- Simplify Database Structure for Game Sessions
-- File: scripts/111-simplify-database-structure.sql
-- Purpose: Simplify responses and update participants structure in game_sessions table
-- Date: 2024-12-19

-- This script will:
-- 1. Remove ended, started, cumulative_time from responses objects
-- 2. Change joined_at to started in participants objects
-- 3. Add ended field to participants objects

-- Function to migrate responses structure
CREATE OR REPLACE FUNCTION migrate_responses_structure()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    session_record RECORD;
    responses_array JSONB;
    new_responses JSONB[];
    response_item JSONB;
    participant_group JSONB;
    simplified_response JSONB;
    answers_array JSONB[];
    answer_item JSONB;
    updated_count INTEGER := 0;
BEGIN
    RAISE NOTICE '=== Starting responses structure migration ===';
    
    -- Process each game session
    FOR session_record IN 
        SELECT id, responses 
        FROM game_sessions 
        WHERE responses IS NOT NULL AND jsonb_array_length(responses) > 0
    LOOP
        RAISE NOTICE 'Processing session: %', session_record.id;
        
        responses_array := session_record.responses;
        new_responses := '{}';
        
        -- Check if this is optimized structure (grouped by participant)
        IF jsonb_typeof(responses_array) = 'array' AND jsonb_array_length(responses_array) > 0 THEN
            -- Check first item to determine structure
            SELECT responses_array->0 INTO participant_group;
            
            IF participant_group ? 'participant' OR participant_group ? 'answers' THEN
                -- This is optimized structure: [{"participant": "uuid", "answers": [...]}]
                RAISE NOTICE 'Found optimized responses structure';
                
                -- Process each participant group
                FOR participant_group IN SELECT value FROM jsonb_array_elements(responses_array)
                LOOP
                    answers_array := '{}';
                    
                    -- Process answers for this participant
                    IF participant_group ? 'answers' THEN
                        FOR answer_item IN SELECT value FROM jsonb_array_elements(participant_group->'answers')
                        LOOP
                            -- Create simplified response with only id, answer_id, question_id
                            simplified_response := jsonb_build_object(
                                'id', COALESCE(answer_item->>'id', gen_random_uuid()::text),
                                'answer_id', answer_item->>'answer_id',
                                'question_id', answer_item->>'question_id'
                            );
                            
                            answers_array := answers_array || simplified_response;
                        END LOOP;
                    END IF;
                    
                    -- Rebuild participant group with simplified answers
                    participant_group := jsonb_build_object(
                        'participant', participant_group->>'participant',
                        'answers', answers_array
                    );
                    
                    new_responses := new_responses || participant_group;
                END LOOP;
                
            ELSE
                -- This is legacy flat structure
                RAISE NOTICE 'Found legacy flat responses structure';
                
                -- Group by participant first, then simplify
                -- This is more complex, so we'll create a temporary structure
                DECLARE
                    participant_responses JSONB := '{}';
                    participant_id TEXT;
                    participant_answers JSONB[];
                BEGIN
                    -- Group responses by participant
                    FOR response_item IN SELECT value FROM jsonb_array_elements(responses_array)
                    LOOP
                        participant_id := response_item->>'participant_id';
                        
                        IF participant_id IS NOT NULL THEN
                            simplified_response := jsonb_build_object(
                                'id', COALESCE(response_item->>'id', gen_random_uuid()::text),
                                'answer_id', response_item->>'answer_id',
                                'question_id', response_item->>'question_id'
                            );
                            
                            -- Add to participant's responses
                            IF participant_responses ? participant_id THEN
                                participant_responses := jsonb_set(
                                    participant_responses,
                                    ARRAY[participant_id],
                                    (participant_responses->participant_id) || simplified_response
                                );
                            ELSE
                                participant_responses := jsonb_set(
                                    participant_responses,
                                    ARRAY[participant_id],
                                    jsonb_build_array(simplified_response)
                                );
                            END IF;
                        END IF;
                    END LOOP;
                    
                    -- Convert grouped responses to optimized structure
                    FOR participant_id IN SELECT jsonb_object_keys(participant_responses)
                    LOOP
                        participant_group := jsonb_build_object(
                            'participant', participant_id,
                            'answers', participant_responses->participant_id
                        );
                        
                        new_responses := new_responses || participant_group;
                    END LOOP;
                END;
            END IF;
            
            -- Update the session with new simplified structure
            UPDATE game_sessions 
            SET responses = array_to_json(new_responses)::jsonb
            WHERE id = session_record.id;
            
            updated_count := updated_count + 1;
            RAISE NOTICE 'Updated session % with % participant groups', 
                session_record.id, jsonb_array_length(new_responses);
        END IF;
    END LOOP;
    
    RAISE NOTICE '=== Responses migration completed. Updated % sessions ===', updated_count;
    RETURN updated_count;
END;
$$;

-- Function to migrate participants structure
CREATE OR REPLACE FUNCTION migrate_participants_structure()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    session_record RECORD;
    participants_array JSONB;
    new_participants JSONB[];
    participant_item JSONB;
    updated_participant JSONB;
    updated_count INTEGER := 0;
BEGIN
    RAISE NOTICE '=== Starting participants structure migration ===';
    
    -- Process each game session
    FOR session_record IN 
        SELECT id, participants 
        FROM game_sessions 
        WHERE participants IS NOT NULL AND jsonb_array_length(participants) > 0
    LOOP
        RAISE NOTICE 'Processing session participants: %', session_record.id;
        
        participants_array := session_record.participants;
        new_participants := '{}';
        
        -- Process each participant
        FOR participant_item IN SELECT value FROM jsonb_array_elements(participants_array)
        LOOP
            -- Create updated participant structure
            updated_participant := jsonb_build_object(
                'id', participant_item->>'id',
                'score', COALESCE((participant_item->>'score')::integer, 0),
                'user_id', participant_item->>'user_id',
                'nickname', participant_item->>'nickname',
                'started', participant_item->>'joined_at', -- Change joined_at to started
                'ended', NULL -- Add ended field (initially null)
            );
            
            new_participants := new_participants || updated_participant;
        END LOOP;
        
        -- Update the session with new participants structure
        UPDATE game_sessions 
        SET participants = array_to_json(new_participants)::jsonb
        WHERE id = session_record.id;
        
        updated_count := updated_count + 1;
        RAISE NOTICE 'Updated session % with % participants', 
            session_record.id, jsonb_array_length(new_participants);
    END LOOP;
    
    RAISE NOTICE '=== Participants migration completed. Updated % sessions ===', updated_count;
    RETURN updated_count;
END;
$$;

-- Execute migrations
DO $$
DECLARE
    responses_updated INTEGER;
    participants_updated INTEGER;
BEGIN
    RAISE NOTICE '=== Starting database structure simplification ===';
    
    -- Migrate responses structure
    SELECT migrate_responses_structure() INTO responses_updated;
    
    -- Migrate participants structure  
    SELECT migrate_participants_structure() INTO participants_updated;
    
    RAISE NOTICE '=== Migration Summary ===';
    RAISE NOTICE 'Responses updated: % sessions', responses_updated;
    RAISE NOTICE 'Participants updated: % sessions', participants_updated;
    RAISE NOTICE '=== Migration completed successfully ===';
    
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Migration error: %', SQLERRM;
        RAISE;
END;
$$;

-- Clean up migration functions
DROP FUNCTION IF EXISTS migrate_responses_structure();
DROP FUNCTION IF EXISTS migrate_participants_structure();

-- Grant necessary permissions
GRANT SELECT, UPDATE ON game_sessions TO authenticated;
GRANT SELECT, UPDATE ON game_sessions TO anon;

-- Add helpful comment
COMMENT ON TABLE game_sessions IS 
'Updated structure: responses only contain id/answer_id/question_id, participants use started/ended instead of joined_at';

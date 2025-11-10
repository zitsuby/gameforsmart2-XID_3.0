"use client";

import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/auth-context';
import { queryKeys } from '@/lib/query-config';
import { useToast } from '@/hooks/use-toast';

/**
 * Groups Data Fetching Hooks with React Query
 * 
 * Smart caching for groups data
 */

export interface GroupMember {
  id: string;
  user_id: string;
  role: string;
  joined_at: string;
  username?: string;
  avatar_url?: string | null;
}

export interface Group {
  id: string;
  name: string;
  description: string;
  avatar_url: string;
  cover_url?: string;
  invite_code: string;
  member_count: number;
  member_role: string;
  created_at: string;
  creator_id?: string;
  members?: GroupMember[];
  settings: {
    members_can_invite: boolean;
    admins_approval: boolean;
    is_public: boolean;
    max_members: string;
  };
}

/**
 * Hook for fetching user's groups
 */
export function useMyGroups() {
  const { user } = useAuth();

  return useQuery({
    queryKey: queryKeys.myGroups(user?.id || ''),
    queryFn: async () => {
      if (!user?.id) return [];

      console.log('🔄 Fetching my groups...');

      const { data, error } = await supabase
        .from('group_members')
        .select(`
          group_id,
          role,
          joined_at,
          groups (
            id,
            name,
            description,
            avatar_url,
            cover_url,
            invite_code,
            created_at,
            creator_id,
            settings
          )
        `)
        .eq('user_id', user.id);

      if (error) throw error;

      console.log('✅ My groups loaded');
      return data || [];
    },
    enabled: !!user?.id,
    staleTime: 10 * 60 * 1000, // 10 minutes
    cacheTime: 30 * 60 * 1000, // 30 minutes
  });
}

/**
 * Hook for fetching public groups
 */
export function usePublicGroups(filters?: { search?: string }) {
  return useQuery({
    queryKey: ['groups', 'public', filters],
    queryFn: async () => {
      console.log('🔄 Fetching public groups...');

      let query = supabase
        .from('groups')
        .select('*')
        .eq('settings->is_public', true);

      if (filters?.search) {
        query = query.or(`name.ilike.%${filters.search}%,description.ilike.%${filters.search}%`);
      }

      const { data, error } = await query
        .order('created_at', { ascending: false })
        .limit(20);

      if (error) throw error;

      console.log('✅ Public groups loaded');
      return data || [];
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

/**
 * Hook for fetching group invitations
 */
export function useGroupInvitations() {
  const { user } = useAuth();

  return useQuery({
    queryKey: queryKeys.groupInvitations(user?.id || ''),
    queryFn: async () => {
      if (!user?.id) return [];

      console.log('🔄 Fetching group invitations...');

      const { data, error } = await supabase
        .from('group_invitations')
        .select(`
          *,
          groups (
            id,
            name,
            description,
            avatar_url
          ),
          inviter:profiles!group_invitations_inviter_id_fkey (
            username,
            avatar_url
          )
        `)
        .eq('invited_user_id', user.id)
        .eq('status', 'pending');

      if (error) throw error;

      console.log('✅ Group invitations loaded');
      return data || [];
    },
    enabled: !!user?.id,
    staleTime: 2 * 60 * 1000, // 2 minutes (more frequent for invitations)
  });
}

/**
 * Hook for creating a group
 */
export function useCreateGroup() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (groupData: {
      name: string;
      description: string;
      avatar_url?: string;
      settings: any;
    }) => {
      console.log('🔄 Creating group...');

      const { data, error } = await supabase
        .from('groups')
        .insert({
          ...groupData,
          creator_id: user?.id,
        })
        .select()
        .single();

      if (error) throw error;

      return data;
    },
    onSuccess: () => {
      // Invalidate groups cache
      queryClient.invalidateQueries({ queryKey: queryKeys.myGroups(user?.id || '') });

      toast({
        title: 'Success',
        description: 'Group created successfully',
      });

      console.log('✅ Group created successfully');
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.message || 'Failed to create group',
        variant: 'destructive',
      });

      console.error('❌ Group creation failed:', error);
    },
  });
}

/**
 * Hook for leaving a group
 */
export function useLeaveGroup() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (groupId: string) => {
      console.log('🔄 Leaving group...');

      const { error } = await supabase
        .from('group_members')
        .delete()
        .eq('group_id', groupId)
        .eq('user_id', user?.id);

      if (error) throw error;

      return groupId;
    },
    onMutate: async (groupId) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: queryKeys.myGroups(user?.id || '') });

      // Snapshot the previous value
      const previousGroups = queryClient.getQueryData(
        queryKeys.myGroups(user?.id || '')
      );

      // Optimistically remove from cache
      queryClient.setQueryData(
        queryKeys.myGroups(user?.id || ''),
        (old: any) => old?.filter((g: any) => g.group_id !== groupId) || []
      );

      console.log('⚡ Group left optimistically');

      return { previousGroups };
    },
    onError: (err, groupId, context) => {
      // Rollback on error
      if (context?.previousGroups) {
        queryClient.setQueryData(
          queryKeys.myGroups(user?.id || ''),
          context.previousGroups
        );
        console.error('❌ Leave group failed, rolled back:', err);
      }

      toast({
        title: 'Error',
        description: 'Failed to leave group',
        variant: 'destructive',
      });
    },
    onSuccess: () => {
      // Invalidate relevant queries
      queryClient.invalidateQueries({ queryKey: queryKeys.myGroups(user?.id || '') });

      toast({
        title: 'Success',
        description: 'Left group successfully',
      });

      console.log('✅ Left group successfully');
    },
  });
}

/**
 * Hook for joining a group
 */
export function useJoinGroup() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (inviteCode: string) => {
      console.log('🔄 Joining group...');

      // First, find the group by invite code
      const { data: group, error: groupError } = await supabase
        .from('groups')
        .select('id, settings')
        .eq('invite_code', inviteCode)
        .single();

      if (groupError) throw new Error('Invalid invite code');

      // Check if already a member
      const { data: existingMember } = await supabase
        .from('group_members')
        .select('id')
        .eq('group_id', group.id)
        .eq('user_id', user?.id)
        .single();

      if (existingMember) {
        throw new Error('Already a member of this group');
      }

      // Join the group
      const { error: joinError } = await supabase
        .from('group_members')
        .insert({
          group_id: group.id,
          user_id: user?.id,
          role: 'member',
        });

      if (joinError) throw joinError;

      return group.id;
    },
    onSuccess: () => {
      // Invalidate groups cache
      queryClient.invalidateQueries({ queryKey: queryKeys.myGroups(user?.id || '') });

      toast({
        title: 'Success',
        description: 'Joined group successfully',
      });

      console.log('✅ Joined group successfully');
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.message || 'Failed to join group',
        variant: 'destructive',
      });

      console.error('❌ Join group failed:', error);
    },
  });
}


"use client";

import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/auth-context';
import { queryKeys } from '@/lib/query-config';
import { useToast } from '@/hooks/use-toast';

/**
 * Friends/Social Data Fetching Hooks with React Query
 * 
 * Smart caching for social connections
 */

export interface Friend {
  id: string;
  username: string;
  avatar_url: string | null;
  country?: string | null;
  created_at: string;
  status?: string;
}

/**
 * Hook for fetching friends list
 */
export function useFriends() {
  const { user } = useAuth();

  return useQuery({
    queryKey: queryKeys.friends(user?.id || ''),
    queryFn: async () => {
      if (!user?.id) return [];

      console.log('🔄 Fetching friends...');

      // Fetch mutual follows (friends)
      const { data, error } = await supabase
        .from('follows')
        .select(`
          id,
          following_id,
          profiles:following_id (
            id,
            username,
            avatar_url,
            country,
            created_at
          )
        `)
        .eq('follower_id', user.id)
        .eq('status', 'accepted');

      if (error) throw error;

      console.log('✅ Friends loaded');
      return data || [];
    },
    enabled: !!user?.id,
    staleTime: 10 * 60 * 1000, // 10 minutes
    cacheTime: 30 * 60 * 1000, // 30 minutes
  });
}

/**
 * Hook for fetching followers
 */
export function useFollowers() {
  const { user } = useAuth();

  return useQuery({
    queryKey: queryKeys.followers(user?.id || ''),
    queryFn: async () => {
      if (!user?.id) return [];

      console.log('🔄 Fetching followers...');

      const { data, error } = await supabase
        .from('follows')
        .select(`
          id,
          follower_id,
          status,
          profiles:follower_id (
            id,
            username,
            avatar_url,
            country,
            created_at
          )
        `)
        .eq('following_id', user.id);

      if (error) throw error;

      console.log('✅ Followers loaded');
      return data || [];
    },
    enabled: !!user?.id,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
}

/**
 * Hook for fetching following list
 */
export function useFollowing() {
  const { user } = useAuth();

  return useQuery({
    queryKey: queryKeys.following(user?.id || ''),
    queryFn: async () => {
      if (!user?.id) return [];

      console.log('🔄 Fetching following...');

      const { data, error } = await supabase
        .from('follows')
        .select(`
          id,
          following_id,
          status,
          profiles:following_id (
            id,
            username,
            avatar_url,
            country,
            created_at
          )
        `)
        .eq('follower_id', user.id);

      if (error) throw error;

      console.log('✅ Following loaded');
      return data || [];
    },
    enabled: !!user?.id,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
}

/**
 * Hook for fetching pending follow requests
 */
export function usePendingRequests() {
  const { user } = useAuth();

  return useQuery({
    queryKey: queryKeys.pendingRequests(user?.id || ''),
    queryFn: async () => {
      if (!user?.id) return [];

      console.log('🔄 Fetching pending requests...');

      const { data, error } = await supabase
        .from('follows')
        .select(`
          id,
          follower_id,
          created_at,
          profiles:follower_id (
            id,
            username,
            avatar_url,
            country
          )
        `)
        .eq('following_id', user.id)
        .eq('status', 'pending');

      if (error) throw error;

      console.log('✅ Pending requests loaded');
      return data || [];
    },
    enabled: !!user?.id,
    staleTime: 2 * 60 * 1000, // 2 minutes (more frequent for pending)
  });
}

/**
 * Hook for following a user
 */
export function useFollowUser() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (userIdToFollow: string) => {
      console.log('🔄 Following user...');

      const { data, error } = await supabase
        .from('follows')
        .insert({
          follower_id: user?.id,
          following_id: userIdToFollow,
          status: 'pending',
        })
        .select()
        .single();

      if (error) throw error;

      return data;
    },
    onSuccess: () => {
      // Invalidate relevant queries
      queryClient.invalidateQueries({ queryKey: queryKeys.following(user?.id || '') });

      toast({
        title: 'Success',
        description: 'Follow request sent',
      });

      console.log('✅ Follow request sent');
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.message || 'Failed to follow user',
        variant: 'destructive',
      });

      console.error('❌ Follow failed:', error);
    },
  });
}

/**
 * Hook for unfollowing a user
 */
export function useUnfollowUser() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (followId: string) => {
      console.log('🔄 Unfollowing user...');

      const { error } = await supabase
        .from('follows')
        .delete()
        .eq('id', followId);

      if (error) throw error;

      return followId;
    },
    onMutate: async (followId) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: queryKeys.following(user?.id || '') });

      // Snapshot the previous value
      const previousFollowing = queryClient.getQueryData(
        queryKeys.following(user?.id || '')
      );

      // Optimistically remove from cache
      queryClient.setQueryData(
        queryKeys.following(user?.id || ''),
        (old: any) => old?.filter((f: any) => f.id !== followId) || []
      );

      console.log('⚡ Unfollowed optimistically');

      return { previousFollowing };
    },
    onError: (err, followId, context) => {
      // Rollback on error
      if (context?.previousFollowing) {
        queryClient.setQueryData(
          queryKeys.following(user?.id || ''),
          context.previousFollowing
        );
        console.error('❌ Unfollow failed, rolled back:', err);
      }

      toast({
        title: 'Error',
        description: 'Failed to unfollow user',
        variant: 'destructive',
      });
    },
    onSuccess: () => {
      // Invalidate relevant queries
      queryClient.invalidateQueries({ queryKey: queryKeys.following(user?.id || '') });
      queryClient.invalidateQueries({ queryKey: queryKeys.friends(user?.id || '') });

      toast({
        title: 'Success',
        description: 'Unfollowed successfully',
      });

      console.log('✅ Unfollowed successfully');
    },
  });
}

/**
 * Hook for accepting a follow request
 */
export function useAcceptFollowRequest() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (followId: string) => {
      console.log('🔄 Accepting follow request...');

      const { error } = await supabase
        .from('follows')
        .update({ status: 'accepted' })
        .eq('id', followId);

      if (error) throw error;

      return followId;
    },
    onSuccess: () => {
      // Invalidate relevant queries
      queryClient.invalidateQueries({ queryKey: queryKeys.pendingRequests(user?.id || '') });
      queryClient.invalidateQueries({ queryKey: queryKeys.followers(user?.id || '') });
      queryClient.invalidateQueries({ queryKey: queryKeys.friends(user?.id || '') });

      toast({
        title: 'Success',
        description: 'Follow request accepted',
      });

      console.log('✅ Follow request accepted');
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.message || 'Failed to accept request',
        variant: 'destructive',
      });

      console.error('❌ Accept request failed:', error);
    },
  });
}

/**
 * Hook for rejecting a follow request
 */
export function useRejectFollowRequest() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (followId: string) => {
      console.log('🔄 Rejecting follow request...');

      const { error } = await supabase
        .from('follows')
        .delete()
        .eq('id', followId);

      if (error) throw error;

      return followId;
    },
    onMutate: async (followId) => {
      // Optimistically remove from pending
      await queryClient.cancelQueries({ queryKey: queryKeys.pendingRequests(user?.id || '') });

      const previousRequests = queryClient.getQueryData(
        queryKeys.pendingRequests(user?.id || '')
      );

      queryClient.setQueryData(
        queryKeys.pendingRequests(user?.id || ''),
        (old: any) => old?.filter((r: any) => r.id !== followId) || []
      );

      console.log('⚡ Request rejected optimistically');

      return { previousRequests };
    },
    onError: (err, followId, context) => {
      if (context?.previousRequests) {
        queryClient.setQueryData(
          queryKeys.pendingRequests(user?.id || ''),
          context.previousRequests
        );
        console.error('❌ Reject request failed, rolled back:', err);
      }

      toast({
        title: 'Error',
        description: 'Failed to reject request',
        variant: 'destructive',
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.pendingRequests(user?.id || '') });

      toast({
        title: 'Success',
        description: 'Follow request rejected',
      });

      console.log('✅ Follow request rejected');
    },
  });
}


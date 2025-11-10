"use client";

import { useEffect } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/auth-context';
import { queryKeys } from '@/lib/query-config';

/**
 * User Profile Hook with Smart Caching
 * 
 * Features:
 * - Shared cache across all components
 * - LocalStorage backup for instant loading
 * - Background revalidation
 * - Optimistic updates
 * 
 * Usage:
 * const { profile, isLoading, updateProfile } = useUserProfile();
 */

export interface UserProfile {
  id: string;
  auth_user_id: string;
  username: string;
  avatar_url: string | null;
  country?: string | null;
  phone?: string | null;
  favorite_quiz?: { favorites: string[] } | null;
  created_at?: string;
  updated_at?: string;
  fullname?: string;
  email?: string;
  organization?: string;
  birthdate?: string;
  address?: string;
  latitude?: number | null;
  longitude?: number | null;
  language?: string | null;
  is_profile_public?: boolean;
}

export function useUserProfile() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  // Setup realtime subscription for profile changes
  useEffect(() => {
    if (!user?.id) return;

    console.log('🔄 Setting up realtime subscription for user profile...');

    const channel = supabase
      .channel(`profile_${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
          filter: `auth_user_id=eq.${user.id}`,
        },
        (payload) => {
          console.log('🔔 Profile updated via realtime:', payload.new);
          
          // Update React Query cache
          queryClient.setQueryData(
            queryKeys.userProfile(user.id),
            payload.new
          );
          
          // Update localStorage
          const cacheKey = `profile_${user.id}`;
          localStorage.setItem(cacheKey, JSON.stringify(payload.new));
        }
      )
      .subscribe();

    return () => {
      console.log('🔄 Cleaning up realtime subscription...');
      supabase.removeChannel(channel);
    };
  }, [user?.id, queryClient]);

  // Fetch user profile with caching
  const {
    data: profile,
    isLoading,
    error,
    refetch
  } = useQuery<UserProfile | null>({
    queryKey: queryKeys.userProfile(user?.id || ''),
    queryFn: async () => {
      if (!user?.id) return null;

      console.log('🔄 Fetching user profile from server...');

      // Fetch from Supabase
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('auth_user_id', user.id)
        .single();

      if (error) {
        console.error('Error fetching profile:', error);
        throw error;
      }

      // Save to localStorage for next time
      if (data) {
        const cacheKey = `profile_${user.id}`;
        localStorage.setItem(cacheKey, JSON.stringify(data));
        console.log('✅ Profile loaded from server & cached');
      }

      return data;
    },
    enabled: !!user?.id,
    staleTime: 1 * 60 * 1000, // 1 minute - reduced for real-time feel
    cacheTime: 60 * 60 * 1000, // 1 hour in memory
    refetchOnMount: true, // Always refetch on mount to get latest data
    refetchOnWindowFocus: true, // Refetch when user comes back
  });

  // Update profile mutation with optimistic updates
  const updateProfileMutation = useMutation({
    mutationFn: async (updates: Partial<UserProfile>) => {
      if (!user?.id) throw new Error('No user ID');

      console.log('🔄 Updating profile...');

      const { data, error } = await supabase
        .from('profiles')
        .update(updates)
        .eq('auth_user_id', user.id)
        .select()
        .single();

      if (error) throw error;

      return data;
    },
    onMutate: async (updates) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ 
        queryKey: queryKeys.userProfile(user?.id || '') 
      });

      // Snapshot the previous value
      const previousProfile = queryClient.getQueryData<UserProfile>(
        queryKeys.userProfile(user?.id || '')
      );

      // Optimistically update to the new value
      if (previousProfile) {
        const optimisticProfile = { ...previousProfile, ...updates };
        
        queryClient.setQueryData(
          queryKeys.userProfile(user?.id || ''),
          optimisticProfile
        );

        // Update localStorage immediately
        const cacheKey = `profile_${user?.id}`;
        localStorage.setItem(cacheKey, JSON.stringify(optimisticProfile));

        console.log('⚡ Profile updated optimistically');
      }

      return { previousProfile };
    },
    onError: (err, updates, context) => {
      // Rollback on error
      if (context?.previousProfile) {
        queryClient.setQueryData(
          queryKeys.userProfile(user?.id || ''),
          context.previousProfile
        );

        // Restore localStorage
        const cacheKey = `profile_${user?.id}`;
        localStorage.setItem(cacheKey, JSON.stringify(context.previousProfile));

        console.error('❌ Profile update failed, rolled back:', err);
      }
    },
    onSuccess: (data) => {
      // Update cache with server response
      queryClient.setQueryData(
        queryKeys.userProfile(user?.id || ''),
        data
      );

      // Update localStorage
      const cacheKey = `profile_${user?.id}`;
      localStorage.setItem(cacheKey, JSON.stringify(data));

      console.log('✅ Profile updated successfully');
    },
  });

  // Clear profile cache (for logout)
  const clearProfileCache = () => {
    if (user?.id) {
      queryClient.removeQueries({ 
        queryKey: queryKeys.userProfile(user.id) 
      });
      localStorage.removeItem(`profile_${user.id}`);
      console.log('🗑️ Profile cache cleared');
    }
  };

  return {
    profile,
    isLoading,
    error,
    refetch,
    updateProfile: updateProfileMutation.mutate,
    updateProfileAsync: updateProfileMutation.mutateAsync,
    isUpdating: updateProfileMutation.isLoading,
    clearProfileCache,
  };
}


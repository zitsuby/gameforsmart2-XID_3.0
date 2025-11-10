"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/lib/supabase";

export interface FollowUser {
  follow_id: string;
  user_id: string;
  username: string;
  fullname: string;
  avatar_url: string;
  last_active: string;
  is_online: boolean;
  followed_at: string;
  is_mutual: boolean;
  is_friend: boolean;
  relationship_status: string;
  blocked_at?: string;
}

export interface SearchUser {
  id: string;
  username: string;
  fullname: string;
  avatar_url: string;
  last_active: string;
  is_online: boolean;
  follow_status: string;
  is_following: boolean;
  is_followed_by: boolean;
  is_blocked: boolean;
  is_blocked_by: boolean;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface UseFollowsOptions {
  type: 'following' | 'followers' | 'blocked' | 'friends';
  search?: string;
  page?: number;
  limit?: number;
  autoRefresh?: boolean;
}

interface ApiError {
  error?: string;
}

export function useFollows(options: UseFollowsOptions) {
  const { user } = useAuth();
  const [data, setData] = useState<FollowUser[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fetchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const fetchFollows = useCallback(async () => {
    if (!user?.id) return;

    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams({
        userId: user.id,
        type: options.type,
        page: (options.page || 1).toString(),
        limit: (options.limit || 20).toString(),
      });

      if (options.search) {
        params.append('search', options.search);
      }

      const response = await fetch(`/api/follows?${params}`);
      
      if (!response.ok) {
        let errorData: ApiError = {};
        try {
          errorData = await response.json();
        } catch {
          // If JSON parsing fails, use default empty object
        }
        let errorMessage = 'API Error';
        if (errorData && errorData.error && typeof errorData.error === 'string') {
          errorMessage = errorData.error;
        } else {
          errorMessage = `HTTP error! status: ${response.status}`;
        }
        throw new Error(errorMessage);
      }

      const result = await response.json();
      setData(result.data || []);
      setPagination(result.pagination || {
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 0,
      });
    } catch (err) {
      console.error('Error fetching follows:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch follows');
      setData([]);
    } finally {
      setLoading(false);
    }
  }, [user?.id, options.type, options.search, options.page, options.limit]);

  useEffect(() => {
    // IMPORTANT: Clear data immediately when tab changes to prevent old data showing
    setData([]);
    setLoading(true);
    
    // Clear existing timeout
    if (fetchTimeoutRef.current) {
      clearTimeout(fetchTimeoutRef.current);
    }
    
    // Debounce fetchFollows to prevent excessive API calls
    fetchTimeoutRef.current = setTimeout(() => {
      fetchFollows();
    }, 300);

    // Setup Realtime subscription
    let realtimeChannel: ReturnType<typeof supabase.channel> | null = null;
    
    const setupRealtime = async () => {
      if (!user?.id) return;

      // Get user's XID for realtime filtering
      const { data: profileData } = await supabase
        .from('profiles')
        .select('id')
        .eq('auth_user_id', user.id)
        .single();

      if (!profileData) return;

      const userXid = profileData.id;

      // Subscribe to friendships changes for this user
      realtimeChannel = supabase
        .channel(`friendships-list-${options.type}`)
        .on(
          'postgres_changes',
          {
            event: '*', // Listen to INSERT, UPDATE, DELETE
            schema: 'public',
            table: 'friendships',
            filter: `requester_id=eq.${userXid}`
          },
          (payload) => {
            console.log(`Realtime: ${options.type} change (as requester)`, payload);
            // Refetch data without debounce for real-time updates
            fetchFollows();
          }
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'friendships',
            filter: `addressee_id=eq.${userXid}`
          },
          (payload) => {
            console.log(`Realtime: ${options.type} change (as addressee)`, payload);
            // Refetch data without debounce for real-time updates
            fetchFollows();
          }
        )
        .subscribe();
    };

    setupRealtime();

    // Cleanup timeout and realtime subscription on unmount
    return () => {
      if (fetchTimeoutRef.current) {
        clearTimeout(fetchTimeoutRef.current);
      }
      if (realtimeChannel) {
        supabase.removeChannel(realtimeChannel);
      }
    };
  }, [fetchFollows, options.type, user?.id]);

  const followUser = useCallback(async (userId: string) => {
    if (!user?.id) throw new Error('User not authenticated');

    const response = await fetch('/api/follows', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        followerId: user.id,
        followingId: userId,
      }),
    });

    if (!response.ok) {
      let errorData: ApiError = {};
      try {
        errorData = await response.json();
      } catch {
        // If JSON parsing fails, use default empty object
      }
      let errorMessage = 'Failed to follow user';
      if (errorData && errorData.error && typeof errorData.error === 'string') {
        errorMessage = errorData.error;
      }
      throw new Error(errorMessage);
    }

    return response.json();
  }, [user?.id]);

  const unfollowUser = useCallback(async (followId: string) => {
    if (!user?.id) throw new Error('User not authenticated');

    const response = await fetch(`/api/follows/${followId}?userId=${user.id}`, {
      method: 'DELETE',
    });

    if (!response.ok) {
      let errorData: ApiError = {};
      try {
        errorData = await response.json();
      } catch {
        // If JSON parsing fails, use default empty object
      }
      let errorMessage = 'Failed to unfollow user';
      if (errorData && errorData.error && typeof errorData.error === 'string') {
        errorMessage = errorData.error;
      }
      throw new Error(errorMessage);
    }

    return response.json();
  }, [user?.id]);

  const blockUser = useCallback(async (followId: string) => {
    if (!user?.id) throw new Error('User not authenticated');

    const response = await fetch(`/api/follows/${followId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        userId: user.id,
        action: 'block',
      }),
    });

    if (!response.ok) {
      let errorData: ApiError = {};
      try {
        errorData = await response.json();
      } catch {
        // If JSON parsing fails, use default empty object
      }
      let errorMessage = 'Failed to block user';
      if (errorData && errorData.error && typeof errorData.error === 'string') {
        errorMessage = errorData.error;
      }
      throw new Error(errorMessage);
    }

    return response.json();
  }, [user?.id]);

  const unblockUser = useCallback(async (followId: string) => {
    if (!user?.id) throw new Error('User not authenticated');

    const response = await fetch(`/api/follows/${followId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        userId: user.id,
        action: 'unblock',
      }),
    });

    if (!response.ok) {
      let errorData: ApiError = {};
      try {
        errorData = await response.json();
      } catch {
        // If JSON parsing fails, use default empty object
      }
      let errorMessage = 'Failed to unblock user';
      if (errorData && errorData.error && typeof errorData.error === 'string') {
        errorMessage = errorData.error;
      }
      throw new Error(errorMessage);
    }

    return response.json();
  }, [user?.id]);

  // Legacy functions for compatibility (no longer used in instant follow system)
  const acceptRequest = useCallback(async (followId: string) => {
    throw new Error('Accept request not available in instant follow system');
  }, []);

  const declineRequest = useCallback(async (followId: string) => {
    throw new Error('Decline request not available in instant follow system');
  }, []);

  return {
    data,
    pagination,
    loading,
    error,
    refetch: fetchFollows,
    followUser,
    unfollowUser,
    blockUser,
    unblockUser,
    acceptRequest,
    declineRequest,
  };
}

export function useUserSearch() {
  const { user } = useAuth();
  const [results, setResults] = useState<SearchUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const searchUsers = useCallback(async (query: string) => {
    if (!user?.id || !query || query.length < 2) {
      setResults([]);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams({
        userId: user.id,
        q: query,
        limit: '20',
      });

      const response = await fetch(`/api/follows/search?${params}`);
      
      if (!response.ok) {
        let errorData: ApiError = {};
        try {
          errorData = await response.json();
        } catch {
          // If JSON parsing fails, use default empty object
        }
        let errorMessage = 'API Error';
        if (errorData && errorData.error && typeof errorData.error === 'string') {
          errorMessage = errorData.error;
        } else {
          errorMessage = `HTTP error! status: ${response.status}`;
        }
        throw new Error(errorMessage);
      }

      const result = await response.json();
      setResults(result.data || []);
    } catch (err) {
      console.error('Error searching users:', err);
      setError(err instanceof Error ? err.message : 'Failed to search users');
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  const clearResults = useCallback(() => {
    setResults([]);
    setError(null);
  }, []);

  const followUser = useCallback(async (userId: string) => {
    if (!user?.id) throw new Error('User not authenticated');

    const response = await fetch('/api/follows', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        followerId: user.id,
        followingId: userId,
      }),
    });

    if (!response.ok) {
      let errorData: ApiError = {};
      try {
        errorData = await response.json();
      } catch {
        // If JSON parsing fails, use default empty object
      }
      let errorMessage = 'Failed to follow user';
      if (errorData && errorData.error && typeof errorData.error === 'string') {
        errorMessage = errorData.error;
      }
      throw new Error(errorMessage);
    }

    return response.json();
  }, [user?.id]);

  return {
    results,
    loading,
    error,
    searchUsers,
    clearResults,
    followUser,
  };
}
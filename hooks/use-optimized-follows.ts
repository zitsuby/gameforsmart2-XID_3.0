"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@/contexts/auth-context";
import { FollowUser, Pagination } from "./use-follows";

interface UseOptimizedFollowsOptions {
  type: 'following' | 'followers' | 'blocked' | 'friends';
  search?: string;
  page?: number;
  limit?: number;
  autoRefresh?: boolean;
  enabled?: boolean; // New: untuk kontrol manual fetching
}

interface ApiError {
  error?: string;
}

export function useOptimizedFollows(options: UseOptimizedFollowsOptions) {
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
  const [counts, setCounts] = useState<{[key: string]: number}>({});
  const [countsLoading, setCountsLoading] = useState(true);
  const fetchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Fetch counts first to determine if we need to fetch data
  const fetchCounts = useCallback(async () => {
    if (!user?.id) return;
    
    try {
      setCountsLoading(true);
      
      // Fetch count for the specific type
      const response = await fetch(`/api/follows?userId=${user.id}&type=${options.type}&limit=1`);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const result = await response.json();
      const count = result.pagination?.total || 0;
      
      setCounts(prev => ({
        ...prev,
        [options.type]: count
      }));
      
      return count;
    } catch (err) {
      console.error('Error fetching count:', err);
      setCounts(prev => ({
        ...prev,
        [options.type]: 0
      }));
      return 0;
    } finally {
      setCountsLoading(false);
    }
  }, [user?.id, options.type]);

  // Fetch actual data only if count > 0
  const fetchFollows = useCallback(async (forceCount?: number) => {
    if (!user?.id) return;

    // Get count first if not provided
    let count = forceCount;
    if (count === undefined) {
      count = counts[options.type];
      if (count === undefined) {
        count = await fetchCounts();
      }
    }

    // Skip fetching data if count is 0
    if (count === 0) {
      // Skipping fetch - no users found
      setData([]);
      setPagination({
        page: 1,
        limit: options.limit || 20,
        total: 0,
        totalPages: 0,
      });
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      // Fetching data for users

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
  }, [user?.id, options.type, options.search, options.page, options.limit, counts, fetchCounts]);

  // Main effect that handles the fetching logic
  useEffect(() => {
    // Skip if disabled
    if (options.enabled === false) {
      return;
    }

    // Clear existing timeout
    if (fetchTimeoutRef.current) {
      clearTimeout(fetchTimeoutRef.current);
    }
    
    // Debounce fetchFollows to prevent excessive API calls
    fetchTimeoutRef.current = setTimeout(async () => {
      // First fetch count, then conditionally fetch data
      const count = await fetchCounts();
      await fetchFollows(count);
    }, 300);

    // Cleanup timeout on unmount
    return () => {
      if (fetchTimeoutRef.current) {
        clearTimeout(fetchTimeoutRef.current);
      }
    };
  }, [fetchFollows, fetchCounts, options.enabled]);

  // Refresh function that forces refetch
  const refetch = useCallback(async () => {
    const count = await fetchCounts();
    await fetchFollows(count);
  }, [fetchCounts, fetchFollows]);

  return {
    data,
    pagination,
    loading: loading || countsLoading,
    error,
    count: counts[options.type] || 0,
    hasUsers: (counts[options.type] || 0) > 0,
    refetch,
  };
}


"use client";

import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/auth-context";
import { queryKeys } from "@/lib/query-config";
import { useToast } from "@/hooks/use-toast";

/**
 * Dashboard Data Fetching Hooks with React Query
 *
 * Centralized data fetching logic for Dashboard with smart caching
 */

export interface NormalizedQuiz {
  id: string;
  title: string;
  description: string | null;
  created_at: string;
  creator_id: string;
  is_public: boolean;
  category: string | null;
  language: string | null;
  image_url: string | null;
  questions: any;
  creator_username?: string;
  creator_avatar?: string | null;
  creator_country?: string | null;
  question_count?: number;
  player_count?: number;
  // Add creator object for backward compatibility
  creator?: {
    username: string;
    avatar_url: string | null;
    country?: string | null;
  };
}

// Helper function to normalize quiz data
function normalizeQuiz(quiz: any): NormalizedQuiz {
  // Handle both nested and flat profile structures
  const profile = quiz.profiles || quiz.profile || {};
  const questions = quiz.questions || [];
  const questionCount = Array.isArray(questions) ? questions.length : 0;

  // Always create creator object with fallback values
  const creatorData = {
    username: profile?.username || quiz.creator_username || "Unknown",
    avatar_url: profile?.avatar_url || quiz.creator_avatar || null,
    country: profile?.country || quiz.creator_country || null,
  };

  return {
    id: quiz.id,
    title: quiz.title,
    description: quiz.description || null,
    created_at: quiz.created_at,
    creator_id: quiz.creator_id,
    is_public: quiz.is_public ?? true,
    category: quiz.category || null,
    language: quiz.language || null,
    image_url: quiz.image_url || null,
    questions: quiz.questions,
    creator_username: creatorData.username,
    creator_avatar: creatorData.avatar_url,
    creator_country: creatorData.country,
    question_count: questionCount,
    // Always provide creator object (never undefined)
    creator: creatorData,
  };
}

// Helper to get profile ID from auth ID
async function getProfileIdFromAuthId(authId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id")
    .eq("auth_user_id", authId)
    .single();

  if (error) {
    console.error("Error fetching profile ID:", error);
    return null;
  }

  return data?.id || null;
}

// Helper to count unique players for a quiz
async function getQuizPlayerCount(quizId: string): Promise<number> {
  try {
    // Get ALL game sessions for this quiz from ALL applications (gameforsmart.com, crazyrace, spacequiz, etc)
    // Only count sessions that have been started
    const { data: sessions, error } = await supabase
      .from("game_sessions")
      .select("participants, status, started_at, application")
      .eq("quiz_id", quizId)
      .not("started_at", "is", null);

    if (error) {
      console.error("Error fetching game sessions:", error);
      return 0;
    }

    if (!sessions || sessions.length === 0) {
      return 0;
    }

    // Count total participants across ALL sessions and ALL applications
    let totalParticipantsCount = 0;

    sessions.forEach((session) => {
      const participants = session.participants || [];
      if (Array.isArray(participants)) {
        totalParticipantsCount += participants.length;
      }
    });

    // Return total play count (including duplicates) to show how many times the quiz was played
    return totalParticipantsCount;
  } catch (error) {
    console.error("Error calculating player count:", error);
    return 0;
  }
}

/**
 * Hook for fetching public quizzes with filters
 */
export function usePublicQuizzes(filters: {
  category?: string;
  language?: string;
  search?: string;
}) {
  return useQuery({
    queryKey: queryKeys.publicQuizzes(filters),
    queryFn: async () => {
      let query = supabase
        .from("quizzes")
        .select(
          `
          id,
          title,
          description,
          created_at,
          creator_id,
          is_public,
          category,
          language,
          image_url,
          questions,
          profiles!quizzes_creator_id_fkey (
            username,
            avatar_url,
            country
          )
        `
        )
        .eq("is_public", true);

      // Apply filters
      if (filters.category && filters.category !== "all") {
        query = query.eq("category", filters.category);
      }

      if (filters.language && filters.language !== "all") {
        query = query.eq("language", filters.language);
      }

      const { data, error } = await query
        .order("created_at", { ascending: false })
        .limit(20);

      if (error) {
        console.error("Error fetching public quizzes:", error);
        throw error;
      }

      if (!data || data.length === 0) {
        return [];
      }

      // Normalize quizzes and add player count
      const normalizedQuizzes = data.map(normalizeQuiz);

      // Fetch player count for each quiz in parallel
      const quizzesWithPlayerCount = await Promise.all(
        normalizedQuizzes.map(async (quiz) => {
          const playerCount = await getQuizPlayerCount(quiz.id);
          return {
            ...quiz,
            player_count: playerCount,
          };
        })
      );

      return quizzesWithPlayerCount;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 30 * 60 * 1000, // 30 minutes (formerly cacheTime)
  });
}

/**
 * Hook for fetching user's own quizzes
 */
export function useMyQuizzes(filters: {
  category?: string;
  language?: string;
}) {
  const { user } = useAuth();

  return useQuery({
    queryKey: queryKeys.myQuizzes(user?.id || ""),
    queryFn: async () => {
      if (!user?.id) return [];

      // Get user's profile XID
      const profileId = await getProfileIdFromAuthId(user.id);
      if (!profileId) {
        console.error("Could not find profile for user:", user.id);
        return [];
      }

      let query = supabase
        .from("quizzes")
        .select(
          `
          id,
          title,
          description,
          created_at,
          creator_id,
          is_public,
          category,
          language,
          image_url,
          questions,
          profiles!quizzes_creator_id_fkey (
            username,
            avatar_url,
            country
          )
        `
        )
        .eq("creator_id", profileId);

      // Apply filters
      if (filters.category && filters.category !== "all") {
        query = query.eq("category", filters.category);
      }

      if (filters.language && filters.language !== "all") {
        query = query.eq("language", filters.language);
      }

      const { data, error } = await query.order("created_at", {
        ascending: false,
      });

      if (error) {
        console.error("Error fetching my quizzes:", error);
        throw error;
      }

      if (!data || data.length === 0) {
        return [];
      }

      // Normalize quizzes and add player count
      const normalizedQuizzes = data.map(normalizeQuiz);

      // Fetch player count for each quiz in parallel
      const quizzesWithPlayerCount = await Promise.all(
        normalizedQuizzes.map(async (quiz) => {
          const playerCount = await getQuizPlayerCount(quiz.id);
          return {
            ...quiz,
            player_count: playerCount,
          };
        })
      );

      return quizzesWithPlayerCount;
    },
    enabled: !!user?.id,
    staleTime: 10 * 60 * 1000, // 10 minutes
    gcTime: 60 * 60 * 1000, // 1 hour (formerly cacheTime)
  });
}

/**
 * Hook for fetching favorite quizzes
 */
export function useFavoriteQuizzes(favoriteIds: string[]) {
  const { user } = useAuth();

  return useQuery({
    queryKey: queryKeys.favoriteQuizzes(favoriteIds),
    queryFn: async () => {
      if (!favoriteIds || favoriteIds.length === 0) {
        return [];
      }

      const { data, error } = await supabase
        .from("quizzes")
        .select(
          `
          id,
          title,
          description,
          created_at,
          creator_id,
          is_public,
          category,
          language,
          image_url,
          questions,
          profiles!quizzes_creator_id_fkey (
            username,
            avatar_url,
            country
          )
        `
        )
        .in("id", favoriteIds)
        .eq("is_public", true)
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching favorite quizzes:", error);
        throw error;
      }

      if (!data || data.length === 0) {
        return [];
      }

      // Normalize quizzes and add player count
      const normalizedQuizzes = data.map(normalizeQuiz);

      // Fetch player count for each quiz in parallel
      const quizzesWithPlayerCount = await Promise.all(
        normalizedQuizzes.map(async (quiz) => {
          const playerCount = await getQuizPlayerCount(quiz.id);
          return {
            ...quiz,
            player_count: playerCount,
          };
        })
      );

      return quizzesWithPlayerCount;
    },
    enabled: !!user?.id, // Fetch if user exists (returns empty array if no favorites)
    staleTime: 30 * 1000, // 30 seconds - short for real-time feel
    refetchOnMount: true, // Always check on mount
    refetchOnWindowFocus: true, // Refetch when tab gains focus
  });
}

/**
 * Hook for deleting a quiz with optimistic update
 */
export function useDeleteQuiz() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (quizId: string) => {
      const { error } = await supabase
        .from("quizzes")
        .delete()
        .eq("id", quizId);

      if (error) throw error;

      return quizId;
    },
    onMutate: async (quizId) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({
        queryKey: queryKeys.myQuizzes(user?.id || ""),
      });

      // Snapshot the previous value
      const previousQuizzes = queryClient.getQueryData<NormalizedQuiz[]>(
        queryKeys.myQuizzes(user?.id || "")
      );

      // Optimistically remove from cache
      if (previousQuizzes) {
        queryClient.setQueryData<NormalizedQuiz[]>(
          queryKeys.myQuizzes(user?.id || ""),
          previousQuizzes.filter((q) => q.id !== quizId)
        );
      }

      return { previousQuizzes };
    },
    onError: (err, quizId, context) => {
      // Rollback on error
      if (context?.previousQuizzes) {
        queryClient.setQueryData(
          queryKeys.myQuizzes(user?.id || ""),
          context.previousQuizzes
        );
        console.error("Quiz deletion failed:", err);
      }

      toast({
        title: "Error",
        description: "Failed to delete quiz",
        variant: "destructive",
      });
    },
    onSuccess: () => {
      // Invalidate relevant queries
      queryClient.invalidateQueries({
        queryKey: queryKeys.myQuizzes(user?.id || ""),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.publicQuizzes() });

      toast({
        title: "Success",
        description: "Quiz deleted successfully",
      });
    },
  });
}

/**
 * Hook for toggling favorite quizzes with optimistic updates
 */
export function useToggleFavoriteQuiz() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({
      quizId,
      isCurrentlyFavorited,
      currentFavorites,
    }: {
      quizId: string;
      isCurrentlyFavorited: boolean;
      currentFavorites: string[];
    }) => {
      if (!user?.id) throw new Error("User not authenticated");

      let newFavorites: string[];
      if (isCurrentlyFavorited) {
        // Remove from favorites
        newFavorites = currentFavorites.filter((id: string) => id !== quizId);
      } else {
        // Add to favorites
        newFavorites = [...currentFavorites, quizId];
      }

      const updatedFavoriteQuiz = { favorites: newFavorites };

      // Update database
      const { error } = await supabase
        .from("profiles")
        .update({ favorite_quiz: updatedFavoriteQuiz })
        .eq("auth_user_id", user.id);

      if (error) throw error;

      return {
        newFavorites,
        isCurrentlyFavorited,
        quizId,
      };
    },
    onMutate: async ({ quizId, isCurrentlyFavorited, currentFavorites }) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({
        queryKey: queryKeys.userProfile(user?.id || ""),
      });

      // Snapshot the previous value
      const previousProfile = queryClient.getQueryData(
        queryKeys.userProfile(user?.id || "")
      );

      // Calculate new favorites
      let newFavorites: string[];
      if (isCurrentlyFavorited) {
        newFavorites = currentFavorites.filter((id: string) => id !== quizId);
      } else {
        newFavorites = [...currentFavorites, quizId];
      }

      // Optimistically update user profile
      if (previousProfile) {
        queryClient.setQueryData(queryKeys.userProfile(user?.id || ""), {
          ...previousProfile,
          favorite_quiz: { favorites: newFavorites },
        });
      }

      return {
        previousProfile,
        currentFavorites,
        newFavorites,
        isCurrentlyFavorited,
      };
    },
    onError: (err, variables, context) => {
      // Rollback on error
      if (context?.previousProfile) {
        queryClient.setQueryData(
          queryKeys.userProfile(user?.id || ""),
          context.previousProfile
        );
        console.error("Favorite toggle failed:", err);
      }

      toast({
        title: "Error",
        description: "Failed to update favorites",
        variant: "destructive",
      });
    },
    onSuccess: async (data) => {
      // Force refetch user profile to get latest data
      await queryClient.refetchQueries({
        queryKey: queryKeys.userProfile(user?.id || ""),
        type: "active",
      });

      // Invalidate ALL favorite quiz queries
      await queryClient.invalidateQueries({
        queryKey: ["quizzes", "favorites"],
        refetchType: "all",
      });

      // Refetch with new favorites
      await queryClient.refetchQueries({
        queryKey: queryKeys.favoriteQuizzes(data.newFavorites),
        type: "active",
      });

      toast({
        title: data.isCurrentlyFavorited
          ? "Removed from Favorites"
          : "Added to Favorites",
        description: data.isCurrentlyFavorited
          ? "Quiz removed from your favorites"
          : "Quiz added to your favorites",
      });
    },
  });
}

/**
 * Hook for game history
 */
export function useGameHistory(application: string) {
  const { user } = useAuth();

  return useQuery({
    queryKey: queryKeys.gameHistory(user?.id || "", { limit: 5 }),
    queryFn: async () => {
      if (!user?.id) return [];

      // Get user's profile XID
      const profileId = await getProfileIdFromAuthId(user.id);
      if (!profileId) {
        console.error("Could not find profile for user:", user.id);
        return [];
      }

      const { data: sessionData, error } = await supabase
        .from("game_sessions")
        .select(
          `
          id,
          quiz_id,
          host_id,
          started_at,
          ended_at,
          status,
          created_at,
          participants,
          application,
          quiz_detail
        `
        )
        .eq("application", application)
        .not("started_at", "is", null)
        .not("ended_at", "is", null)
        .order("ended_at", { ascending: false })
        .limit(5);

      if (error) throw error;

      // Filter and transform the data
      const gameHistory = (sessionData || []).filter((session) => {
        // Include if user is host
        if (session.host_id === profileId) return true;

        // Include if user is in participants
        if (session.participants && Array.isArray(session.participants)) {
          return session.participants.some((p: any) => p.user_id === profileId);
        }

        return false;
      });

      return gameHistory;
    },
    enabled: !!user?.id,
    staleTime: 2 * 60 * 1000, // 2 minutes
  });
}

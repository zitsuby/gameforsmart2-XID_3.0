"use client";

import React, { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Toggle } from "@/components/ui/toggle";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/lib/supabase";
import { useUserProfile, type UserProfile } from "@/hooks/use-user-profile";
import {
  usePublicQuizzes,
  useMyQuizzes,
  useFavoriteQuizzes,
  useDeleteQuiz,
  useGameHistory,
  useToggleFavoriteQuiz,
  type NormalizedQuiz as QueryNormalizedQuiz,
} from "@/hooks/use-dashboard-queries";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-config";
import { formatScore, formatTimeAgo } from "@/lib/utils";
import DashboardLayout from "@/components/dashboard-layout";

// Helper function to get profile XID from auth UUID
const getProfileIdFromAuthId = async (
  authUserId: string
): Promise<string | null> => {
  const { data, error } = await supabase
    .from("profiles")
    .select("id")
    .eq("auth_user_id", authUserId)
    .single();

  if (error) {
    console.error("Error fetching profile ID:", error);
    return null;
  }

  return data?.id || null;
};
import { useI18n } from "@/hooks/use-i18n";
import { useApplicationFilters } from "@/hooks/use-application";
import { useToast } from "@/hooks/use-toast";
import { toast as sonnerToast } from "sonner";
import { redirect } from "next/navigation";
import dynamic from "next/dynamic";
import { DashboardPageWithLoading } from "@/components/ui/page-with-loading";
import { AccountStatusBanner } from "@/components/account-status-banner";
import { useAccountProtection } from "@/hooks/use-account-protection";
import { ProfileCard } from "@/components/ui/profile-card";
import ReportForm from "@/components/user/report-form";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import {
  Plus,
  Play,
  Edit,
  Trash2,
  Users,
  Trophy,
  Clock,
  BookOpen,
  Target,
  Award,
  Search,
  Globe,
  Lock,
  ChevronUp,
  Filter,
  Book,
  Beaker,
  Calculator,
  Dumbbell,
  Film,
  Briefcase,
  Languages,
  Laptop,
  ArrowRight,
  MapPin,
  Check,
  Flag,
  MoreVertical,
  Heart,
  HeartOff,
  BarChart3,
  Crown,
  User,
  ChartBar,
  ReceiptText,
  Copy,
  BookOpenText,
  BookUser,
  NotebookPen,
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

// Import Indonesia Map with dynamic import to avoid SSR error
const IndonesiaMap = dynamic(() => import("@/components/ui/indonesia-map"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-full w-full py-8">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
    </div>
  ),
});

// Removed flag-icons CSS import as we no longer use country flags

interface SupabaseQuizResponse {
  id: string;
  title: string;
  description: string | null;
  created_at: string;
  creator_id: string;
  is_public: boolean;
  category: string;
  language: string;
  image_url: string | null;
  questions: Array<{
    id: string;
  }>;
  profiles: {
    username: string;
    avatar_url: string | null;
  };
}

interface NormalizedQuiz {
  id: string;
  title: string;
  description: string | null;
  created_at: string;
  is_public: boolean;
  creator_id: string;
  category: string | null;
  language: string | null;
  image_url: string | null;
  creator?: {
    username: string;
    avatar_url: string | null;
    country?: string | null;
  };
  questions:
    | Array<{
        id: string;
      }>
    | any;
  question_count?: number;
  player_count?: number;
  creator_username?: string;
  creator_avatar?: string | null;
  creator_country?: string | null;
}

interface GameHistoryEntry {
  id: string;
  session_id: string;
  score?: number; // Optional for host entries
  joined_at?: string; // Optional for host entries
  created_at?: string; // For host entries
  type: "player" | "host";
  game_sessions: {
    id: string;
    quiz_id: string;
    started_at: string | null;
    ended_at: string | null;
    status: string;
    quiz_detail: {
      title: string;
    };
  };
}

// Helper function to normalize quiz data from Supabase
const normalizeQuiz = (quiz: any): NormalizedQuiz => {
  return {
    id: quiz.id,
    title: quiz.title,
    description: quiz.description,
    created_at: quiz.created_at,
    is_public: quiz.is_public,
    creator_id: quiz.creator_id,
    category: quiz.category || "general",
    language: quiz.language || "id",
    image_url: quiz.image_url || null,
    creator: {
      username: quiz.profiles?.username || "Unknown User",
      avatar_url: quiz.profiles?.avatar_url || null,
      country: quiz.profiles?.country || null,
    },
    questions: Array.isArray(quiz.questions) ? quiz.questions : [],
  };
};

// Categories and languages
const categories = [
  {
    value: "all",
    label: "All Categories",
    icon: <Book className="h-4 w-4 text-blue-500" />,
    bgImage:
      "https://images.unsplash.com/photo-1481627834876-b7833e8f5570?w=800&h=600&fit=crop&crop=entropy&auto=format&q=80",
  },
  {
    value: "general",
    label: "General",
    icon: <BookOpen className="h-4 w-4" />,
    bgImage:
      "https://images.unsplash.com/photo-1707926310424-f7b837508c40?q=80&w=1632&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  },
  {
    value: "science",
    label: "Science",
    icon: <Beaker className="h-4 w-4 text-green-500" />,
    bgImage:
      "https://images.unsplash.com/photo-1532094349884-543bc11b234d?q=80&w=2070&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  },
  {
    value: "math",
    label: "Mathematics",
    icon: <Calculator className="h-4 w-4 text-red-500" />,
    bgImage:
      "https://images.unsplash.com/photo-1636466497217-26a8cbeaf0aa?q=80&w=1074&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  },
  {
    value: "history",
    label: "History",
    icon: <Clock className="h-4 w-4 text-yellow-500" />,
    bgImage:
      "https://images.unsplash.com/photo-1461360370896-922624d12aa1?w=800&h=600&fit=crop&crop=entropy&auto=format&q=80",
  },
  {
    value: "geography",
    label: "Geography",
    icon: <Globe className="h-4 w-4 text-teal-500" />,
    bgImage:
      "https://images.unsplash.com/photo-1592252032050-34897f779223?q=80&w=764&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  },
  {
    value: "language",
    label: "Language",
    icon: <Languages className="h-4 w-4 text-purple-500" />,
    bgImage:
      "https://images.unsplash.com/photo-1620969427101-7a2bb6d83273?q=80&w=1171&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  },
  {
    value: "technology",
    label: "Technology",
    icon: <Laptop className="h-4 w-4 text-blue-500" />,
    bgImage:
      "https://plus.unsplash.com/premium_photo-1661963874418-df1110ee39c1?q=80&w=1086&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  },
  {
    value: "sports",
    label: "Sports",
    icon: <Dumbbell className="h-4 w-4 text-orange-500" />,
    bgImage:
      "https://images.unsplash.com/photo-1556817411-31ae72fa3ea0?q=80&w=1170&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  },
  {
    value: "entertainment",
    label: "Entertainment",
    icon: <Film className="h-4 w-4 text-pink-500" />,
    bgImage:
      "https://images.unsplash.com/photo-1470020618177-f49a96241ae7?q=80&w=688&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  },
  {
    value: "business",
    label: "Business",
    icon: <Briefcase className="h-4 w-4 text-indigo-500" />,
    bgImage:
      "https://images.unsplash.com/photo-1507679799987-c73779587ccf?w=800&h=600&fit=crop&crop=entropy&auto=format&q=80",
  },
];

const languages = [
  { value: "all", label: "All Languages" },
  { value: "id", label: "Indonesian" },
  { value: "en", label: "English" },
];

// Type guard for UserProfile (moved outside component to avoid hoisting issues)
const isUserProfile = (profile: any): profile is UserProfile => {
  return profile && typeof profile === "object";
};

function DashboardContent() {
  const { user, loading, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { t } = useI18n();
  const applicationFilters = useApplicationFilters();

  // Helper function to get translated text with fallback
  const getTranslated = (key: string, fallback: string) => {
    try {
      return t(key);
    } catch {
      return fallback;
    }
  };
  const { canAccessFeature, protectRoute, isBlocked } = useAccountProtection();

  // React Query hooks for data fetching with smart caching
  const { profile: userProfile, isLoading: profileLoading } = useUserProfile();

  const [activeTab, setActiveTab] = useState("public");
  const [searchTerm, setSearchTerm] = useState("");
  const [searchQuery, setSearchQuery] = useState(""); // Actual search query used for filtering
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [languageFilter, setLanguageFilter] = useState("all");
  const [showCategoryFilter, setShowCategoryFilter] = useState(false);

  // Use React Query hooks for quiz data with caching
  const { data: publicQuizzes = [], isLoading: loadingPublicQuizzes } =
    usePublicQuizzes({
      category: categoryFilter,
      language: languageFilter,
      search: searchQuery,
    }) as { data: QueryNormalizedQuiz[]; isLoading: boolean };

  const { data: myQuizzes = [], isLoading: loadingMyQuizzes } = useMyQuizzes({
    category: categoryFilter,
    language: languageFilter,
  }) as { data: QueryNormalizedQuiz[]; isLoading: boolean };

  // Get favorite IDs from user profile
  const favoriteIds = React.useMemo(() => {
    if (!userProfile || !isUserProfile(userProfile)) return [];
    const favorites = (userProfile as UserProfile).favorite_quiz?.favorites;
    return favorites || [];
  }, [userProfile]);

  const { data: favoriteQuizzes = [], isLoading: loadingFavoriteQuizzes } =
    useFavoriteQuizzes(favoriteIds) as {
      data: QueryNormalizedQuiz[];
      isLoading: boolean;
    };

  const { data: gameHistory = [], isLoading: loadingGameHistory } =
    useGameHistory(applicationFilters.application) as {
      data: any[];
      isLoading: boolean;
    };

  // Delete quiz mutation
  const deleteQuizMutation = useDeleteQuiz();

  // Toggle favorite mutation
  const toggleFavoriteMutation = useToggleFavoriteQuiz();

  // Pagination states
  const [publicQuizPage, setPublicQuizPage] = useState(1);
  const [privateQuizPage, setPrivateQuizPage] = useState(1);
  const [favoriteQuizPage, setFavoriteQuizPage] = useState(1);
  const ITEMS_PER_PAGE = 6;

  // Delete confirmation states
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [quizToDelete, setQuizToDelete] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [deleteConfirmationInput, setDeleteConfirmationInput] = useState("");

  // Get translated categories and languages
  const getTranslatedCategories = () => {
    return [
      {
        value: "all",
        label: t("dashboard.categories.all"),
        icon: <Book className="h-4 w-4 text-blue-500" />,
        bgImage:
          "https://images.unsplash.com/photo-1481627834876-b7833e8f5570?w=800&h=600&fit=crop&crop=entropy&auto=format&q=80",
      },
      {
        value: "general",
        label: t("dashboard.categories.general"),
        icon: <BookOpen className="h-4 w-4text-gray-500" />,
        bgImage:
          "https://images.unsplash.com/photo-1707926310424-f7b837508c40?q=80&w=1632&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
      },
      {
        value: "science",
        label: t("dashboard.categories.science"),
        icon: <Beaker className="h-4 w-4 text-green-500" />,
        bgImage:
          "https://images.unsplash.com/photo-1532094349884-543bc11b234d?q=80&w=2070&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
      },
      {
        value: "math",
        label: t("dashboard.categories.math"),
        icon: <Calculator className="h-4 w-4 text-red-500" />,
        bgImage:
          "https://images.unsplash.com/photo-1636466497217-26a8cbeaf0aa?q=80&w=1074&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
      },
      {
        value: "history",
        label: t("dashboard.categories.history"),
        icon: <Clock className="h-4 w-4 text-yellow-500" />,
        bgImage:
          "https://images.unsplash.com/photo-1461360370896-922624d12aa1?w=800&h=600&fit=crop&crop=entropy&auto=format&q=80",
      },
      {
        value: "geography",
        label: t("dashboard.categories.geography"),
        icon: <Globe className="h-4 w-4 text-teal-500" />,
        bgImage:
          "https://images.unsplash.com/photo-1592252032050-34897f779223?q=80&w=764&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
      },
      {
        value: "language",
        label: t("dashboard.categories.language"),
        icon: <Languages className="h-4 w-4 text-purple-500" />,
        bgImage:
          "https://images.unsplash.com/photo-1620969427101-7a2bb6d83273?q=80&w=1171&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
      },
      {
        value: "technology",
        label: t("dashboard.categories.technology"),
        icon: <Laptop className="h-4 w-4 text-blue-500" />,
        bgImage:
          "https://plus.unsplash.com/premium_photo-1661963874418-df1110ee39c1?q=80&w=1086&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
      },
      {
        value: "sports",
        label: t("dashboard.categories.sports"),
        icon: <Dumbbell className="h-4 w-4 text-orange-500" />,
        bgImage:
          "https://images.unsplash.com/photo-1556817411-31ae72fa3ea0?q=80&w=1170&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
      },
      {
        value: "entertainment",
        label: t("dashboard.categories.entertainment"),
        icon: <Film className="h-4 w-4 text-pink-500" />,
        bgImage:
          "https://images.unsplash.com/photo-1470020618177-f49a96241ae7?q=80&w=688&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
      },
      {
        value: "business",
        label: t("dashboard.categories.business"),
        icon: <Briefcase className="h-4 w-4 text-indigo-500" />,
        bgImage:
          "https://images.unsplash.com/photo-1507679799987-c73779587ccf?w=800&h=600&fit=crop&crop=entropy&auto=format&q=80",
      },
    ];
  };

  const getTranslatedLanguages = () => {
    return [
      { value: "all", label: t("dashboard.languages.all") },
      { value: "id", label: t("dashboard.languages.indonesia") },
      { value: "en", label: t("dashboard.languages.english") },
    ];
  };

  const categories = getTranslatedCategories();
  const languages = getTranslatedLanguages();

  useEffect(() => {
    if (!loading && !user) {
      router.push("/auth/login");
      return;
    }
    // React Query handles data fetching automatically
    // No need to manually fetch data
  }, [user, loading, router]);

  // Check if player was kicked and show notification
  useEffect(() => {
    if (typeof window !== "undefined") {
      const wasKicked = localStorage.getItem("player_kicked");
      if (wasKicked === "true") {
        toast({
          title: "You have been removed from the room",
          variant: "destructive",
          duration: 5000,
        });
        localStorage.removeItem("player_kicked");
      }

      // Check for access blocked parameters from middleware
      const urlParams = new URLSearchParams(window.location.search);
      const blocked = urlParams.get("blocked");
      const reason = urlParams.get("reason");

      if (blocked && reason) {
        let title = "Access Denied";
        let description = reason;

        switch (blocked) {
          case "banned":
            title = "🚫 Account Blocked";
            description = `Access denied: ${reason}`;
            break;
          case "suspended":
            title = "⏸️ Account Suspended";
            description = `Access limited: ${reason}`;
            break;
          case "warning":
            title = "⚠️ Access Limited";
            description = reason;
            break;
        }

        toast({
          title,
          description,
          variant: "destructive",
          duration: 10000,
        });

        // Clean the URL
        const newUrl = window.location.pathname;
        window.history.replaceState({}, "", newUrl);
      }
    }
  }, [toast]);

  // Removed: fetchUserProfile - now handled by useUserProfile hook with caching

  // Removed: createBasicUserProfile - profile creation now handled by useUserProfile hook

  // All fetch functions removed - now handled by React Query hooks with caching:
  // - fetchUserProfile → useUserProfile hook
  // - fetchPublicQuizzes → usePublicQuizzes hook
  // - fetchMyQuizzes → useMyQuizzes hook
  // - fetchFavoriteQuizzes → useFavoriteQuizzes hook
  // - fetchGameHistory → useGameHistory hook

  const handleDeleteClick = (quiz: NormalizedQuiz) => {
    setQuizToDelete({
      id: quiz.id,
      title: quiz.title,
    });
    setIsDeleteDialogOpen(true);
  };

  const confirmDeleteQuiz = async () => {
    if (!quizToDelete) return;

    // Use React Query mutation for optimistic updates
    deleteQuizMutation.mutate(quizToDelete.id, {
      onSuccess: () => {
        setIsDeleteDialogOpen(false);
        setQuizToDelete(null);
        setDeleteConfirmationInput(""); // Reset input
      },
    });
  };

  // const handleLogout = async () => {
  //   try {
  //     await signOut();
  //     router.push("/");
  //   } catch (error) {
  //     console.error("Error signing out:", error);
  //     toast({
  //       title: "Error",
  //       description: "Failed to sign out",
  //       variant: "destructive",
  //     });
  //   }
  // };
  const handleSignOut = async () => {
    try {
      await signOut();
      router.push("../");
    } catch (error) {
      console.error("Error signing out:", error);
      toast({
        title: "Error",
        description: "Failed to sign out",
        variant: "destructive",
      });
    }
  };

  // Favorite quiz functions
  const isQuizFavorited = (quizId: string): boolean => {
    if (!isUserProfile(userProfile)) return false;
    return (
      (userProfile as UserProfile).favorite_quiz?.favorites?.includes(quizId) ||
      false
    );
  };

  const toggleFavoriteQuiz = (quizId: string) => {
    if (!user || !userProfile || !isUserProfile(userProfile)) return;

    const currentFavorites =
      (userProfile as UserProfile).favorite_quiz?.favorites || [];
    const isCurrentlyFavorited = currentFavorites.includes(quizId);

    toggleFavoriteMutation.mutate({
      quizId,
      isCurrentlyFavorited,
      currentFavorites,
    });
  };

  // Effect to refetch quizzes when filters change
  useEffect(() => {
    if (user) {
      // React Query handles fetching automatically based on filter changes
      // Reset pagination when filters change
      setPublicQuizPage(1);
      setPrivateQuizPage(1);
    }
  }, [categoryFilter, languageFilter]);

  // Filter quizzes based on search query (not searchTerm)
  const filteredPublicQuizzes: QueryNormalizedQuiz[] = publicQuizzes.filter(
    (quiz: QueryNormalizedQuiz) =>
      quiz.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      quiz.creator?.username
        ?.toLowerCase()
        .includes(searchQuery.toLowerCase()) ||
      (quiz.description &&
        quiz.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const filteredMyQuizzes: QueryNormalizedQuiz[] = myQuizzes.filter(
    (quiz: QueryNormalizedQuiz) =>
      quiz.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (quiz.description &&
        quiz.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const filteredFavoriteQuizzes: QueryNormalizedQuiz[] = favoriteQuizzes.filter(
    (quiz: QueryNormalizedQuiz) =>
      quiz.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      quiz.creator?.username
        ?.toLowerCase()
        .includes(searchQuery.toLowerCase()) ||
      (quiz.description &&
        quiz.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  // Calculate pagination for public quizzes
  const totalPublicPages = Math.ceil(
    filteredPublicQuizzes.length / ITEMS_PER_PAGE
  );
  const paginatedPublicQuizzes = filteredPublicQuizzes.slice(
    (publicQuizPage - 1) * ITEMS_PER_PAGE,
    publicQuizPage * ITEMS_PER_PAGE
  );

  // Calculate pagination for private quizzes
  const totalPrivatePages = Math.ceil(
    filteredMyQuizzes.length / ITEMS_PER_PAGE
  );
  const paginatedPrivateQuizzes = filteredMyQuizzes.slice(
    (privateQuizPage - 1) * ITEMS_PER_PAGE,
    privateQuizPage * ITEMS_PER_PAGE
  );

  // Calculate pagination for favorite quizzes
  const totalFavoritePages = Math.ceil(
    filteredFavoriteQuizzes.length / ITEMS_PER_PAGE
  );
  const paginatedFavoriteQuizzes = filteredFavoriteQuizzes.slice(
    (favoriteQuizPage - 1) * ITEMS_PER_PAGE,
    favoriteQuizPage * ITEMS_PER_PAGE
  );

  // Handle search execution
  const executeSearch = () => {
    setSearchQuery(searchTerm);
    // Reset to first page when searching
    setPublicQuizPage(1);
    setPrivateQuizPage(1);
    setFavoriteQuizPage(1);
  };

  // Handle Enter key press for search
  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      executeSearch();
    }
  };

  // Pagination component
  const renderPagination = (
    currentPage: number,
    totalPages: number,
    onPageChange: (page: number) => void
  ) => {
    if (totalPages <= 1) return null;

    return (
      <div className="flex justify-center mt-6">
        <Pagination>
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious
                onClick={() => onPageChange(Math.max(1, currentPage - 1))}
                className={
                  currentPage === 1
                    ? "pointer-events-none opacity-50"
                    : "cursor-pointer"
                }
              />
            </PaginationItem>

            {[...Array(totalPages)].map((_, i) => {
              const page = i + 1;
              if (
                page === 1 ||
                page === totalPages ||
                (page >= currentPage - 1 && page <= currentPage + 1)
              ) {
                return (
                  <PaginationItem key={page}>
                    <PaginationLink
                      onClick={() => onPageChange(page)}
                      isActive={currentPage === page}
                      className="cursor-pointer"
                    >
                      {page}
                    </PaginationLink>
                  </PaginationItem>
                );
              } else if (page === currentPage - 2 || page === currentPage + 2) {
                return (
                  <PaginationItem key={page}>
                    <PaginationEllipsis />
                  </PaginationItem>
                );
              }
              return null;
            })}

            <PaginationItem>
              <PaginationNext
                onClick={() =>
                  onPageChange(Math.min(totalPages, currentPage + 1))
                }
                className={
                  currentPage === totalPages
                    ? "pointer-events-none opacity-50"
                    : "cursor-pointer"
                }
              />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      </div>
    );
  };

  // Protected navigation functions
  const handleHostClick = (quizId: string) => {
    const access = canAccessFeature("host");
    if (!access.allowed && access.reason) {
      toast({
        title: "Akses Ditolak",
        description: access.reason,
        variant: "destructive",
        duration: 8000,
      });
      return;
    }
    router.push(`/host/${quizId}/settings`);
  };

  const handleTryoutClick = () => {
    const access = canAccessFeature("tryout");
    if (!access.allowed && access.reason) {
      toast({
        title: "Akses Ditolak",
        description: access.reason,
        variant: "destructive",
        duration: 8000,
      });
      return;
    }
    router.push("/learn");
  };

  const handleCreateClick = () => {
    // Blocked users can't create quizzes
    if (isBlocked) {
      toast({
        title: "Access Denied",
        description: "Blocked accounts cannot create new quizzes.",
        variant: "destructive",
        duration: 8000,
      });
      return;
    }
    router.push("/create");
  };
  const totalGamesPlayed = gameHistory.length;
  const playerGamesCount = gameHistory.filter(
    (g) => g.type === "player"
  ).length;
  const hostGamesCount = gameHistory.filter((g) => g.type === "host").length;

  const playerScores = gameHistory
    .filter((g) => g.type === "player")
    .map((g) => g.score || 0);

  const bestGameScore = playerScores.length > 0 ? Math.max(...playerScores) : 0;

  // Wait for auth check to complete before redirecting
  // DashboardPageWithLoading wrapper shows loading overlay during this time
  if (loading) {
    // Don't show additional loading - wrapper handles it
    return null;
  }

  if (!user) {
    redirect("/");
  }

  const displayName =
    (isUserProfile(userProfile) ? userProfile.username : null) ||
    user?.email?.split("@")[0] ||
    getTranslated("common.user", "User");

  // Render category badge with icon
  const renderCategoryBadge = (category: string) => {
    const categoryObj = categories.find((c) => c.value === category);
    if (!categoryObj) return null;

    return (
      <Badge
        variant="outline"
        className="bg-blue-50 text-blue-700 border-blue-200 flex items-center gap-1"
      >
        {categoryObj.icon}
        {categoryObj.label}
      </Badge>
    );
  };

  const renderLanguageBadge = (language: string) => {
    const languageObj = languages.find((l) => l.value === language);
    return (
      <Badge
        variant="outline"
        className="bg-purple-50 text-purple-700 border-purple-200"
      >
        {languageObj?.label || "Indonesian"}
      </Badge>
    );
  };

  // Function untuk render quiz image dengan fallback ke category image dan gradient
  const renderQuizImage = (quiz: NormalizedQuiz) => {
    const categoryObj = categories.find((c) => c.value === quiz.category);

    // Generate gradient background berdasarkan kategori jika gambar tidak tersedia
    const getCategoryGradient = (category: string) => {
      const gradients = {
        science: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
        math: "linear-gradient(135deg, #f093fb 0%, #f5576c 100%)",
        history: "linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%)",
        geography: "linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)",
        language: "linear-gradient(135deg, #d299c2 0%, #fef9d7 100%)",
        technology: "linear-gradient(135deg, #89f7fe 0%, #66a6ff 100%)",
        sports: "linear-gradient(135deg, #fdbb2d 0%, #22c1c3 100%)",
        entertainment: "linear-gradient(135deg, #ff9a9e 0%, #fecfef 100%)",
        business: "linear-gradient(135deg, #a8caba 0%, #5d4e75 100%)",
        general: "linear-gradient(135deg, #74b9ff 0%, #0984e3 100%)",
      };
      return gradients[category as keyof typeof gradients] || gradients.general;
    };

    const fallbackImage = categoryObj?.bgImage;
    const categoryGradient = getCategoryGradient(quiz.category ?? "general");

    // Priority: quiz.image_url -> category image -> gradient only
    let imageUrl = null;
    if (quiz.image_url) {
      imageUrl = quiz.image_url;
    } else if (fallbackImage) {
      imageUrl = fallbackImage;
    }
    // Jika tidak ada image URL, hanya gunakan gradient

    return (
      <div className="absolute inset-0 overflow-hidden">
        {/* Background gradient sebagai base */}
        <div
          className="absolute inset-0"
          style={{ background: categoryGradient }}
        />

        {/* Image overlay jika tersedia */}
        {imageUrl && (
          <img
            src={imageUrl}
            alt={quiz.title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 opacity-80"
            loading="lazy"
            onError={(e) => {
              const target = e.currentTarget;
              if (quiz.image_url && target.src === quiz.image_url) {
                // Fallback ke category image
                if (fallbackImage) target.src = fallbackImage;
                else target.style.display = "none";
              } else {
                // Hide image, show gradient only
                target.style.display = "none";
              }
            }}
          />
        )}

        {/* Pattern overlay untuk texture */}
        <div className="absolute inset-0 opacity-10">
          <svg
            width="60"
            height="60"
            viewBox="0 0 60 60"
            xmlns="http://www.w3.org/2000/svg"
            className="w-full h-full"
          >
            <g fill="none" fillRule="evenodd">
              <g fill="white" fillOpacity="0.1">
                <circle cx="30" cy="30" r="2" />
                <circle cx="10" cy="10" r="1" />
                <circle cx="50" cy="10" r="1" />
                <circle cx="10" cy="50" r="1" />
                <circle cx="50" cy="50" r="1" />
              </g>
            </g>
          </svg>
        </div>

        {/* Gradient overlay untuk readability */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent"></div>

        {/* Wave overlay untuk styling bergelombang - responsive */}
        {/* <div className="absolute bottom-0 left-0 right-0 h-24 sm:h-28 md:h-32">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 320" className="absolute bottom-0 left-0 w-full h-full">
            <path 
              fill="rgba(255,255,255,0.96)" 
              fillOpacity="1" 
              d="M0,224L60,229.3C120,235,240,245,360,234.7C480,224,600,192,720,197.3C840,203,960,245,1080,245.3C1200,245,1320,203,1380,181.3L1440,160L1440,320L1380,320C1320,320,1200,320,1080,320C960,320,840,320,720,320C600,320,480,320,360,320C240,320,120,320,60,320L0,320Z"
            />
          </svg>
        </div> */}
      </div>
    );
  };

  return (
    <DashboardLayout>
      <main className="mx-2 sm:mx-8 px-3 py-4">
        <motion.div
          className="space-y-2 md:space-y-4"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          {/* Account Status Banner */}
          <AccountStatusBanner />

          {/* Search Bar with Categories */}
          <motion.div
            className="mb-1 md:mb-2"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.2 }}
          >
            <div className="bg-transparent p-1 md:p-2">
              <div className="flex flex-col sm:flex-row gap-2 md:gap-3 w-full">
                {/* Search Bar with Button */}
                <div className="flex-1">
                  <div className="space-y-2">
              
                    <div className="relative flex">
                      <div className="relative flex-1">
                        <Search className="absolute left-3 top-3 md:top-4 h-4 w-4text-gray-400" />
                        <Input
                          type="text"
                          placeholder={t("dashboard.search.placeholder")}
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          onKeyDown={handleSearchKeyDown}
                          className="pl-10 pr-4 h-10 md:h-12 text-base border-2 border-r-0 border-gray-200 focus:border-blue-500 rounded-l-xl rounded-r-none transition-all duration-300"
                        />
                      </div>
                      <Button
                        onClick={executeSearch}
                        className="h-10 md:h-12 px-4 md:px-6 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white rounded-r-xl rounded-l-none border-2 border-l-0 border-blue-500 hover:border-blue-600 transition-all duration-300"
                      >
                        <Search className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Category Selector - Desktop Only (Hidden on Mobile) */}
                <div className="hidden md:block w-fit min-w-[200px]">
                  <div className="space-y-2">
                  
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="outline"
                          className="w-full h-12 justify-between border-2 border-gray-200 hover:border-blue-500 rounded-xl transition-all duration-300"
                        >
                          <div className="flex items-center gap-2">
                            {categoryFilter !== "all" ? (
                              categories.find((c) => c.value === categoryFilter)
                                ?.icon
                            ) : (
                              <Filter className="h-4 w-4 text-blue-500" />
                            )}
                            <span className="text-sm font-medium">
                              {categoryFilter !== "all"
                                ? categories.find(
                                    (c) => c.value === categoryFilter
                                  )?.label
                                : t("dashboard.search.allCategories")}
                            </span>
                          </div>
                          <ChevronUp className="h-4 w-4 opacity-50" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent className="w-56">
                        <DropdownMenuLabel>
                          {t("dashboard.search.selectCategory")}
                        </DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        {categories.map((category) => (
                          <DropdownMenuItem
                            key={category.value}
                            onClick={() => setCategoryFilter(category.value)}
                            className={`flex items-center gap-2 cursor-pointer ${
                              categoryFilter === category.value
                                ? "bg-blue-50 text-blue-600"
                                : ""
                            }`}
                          >
                            {category.icon}
                            <span>{category.label}</span>
                            {categoryFilter === category.value && (
                              <Check className="h-4 w-4 ml-auto" />
                            )}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Mobile: Join Group and Create Group Buttons */}
          <motion.div
            className="flex md:hidden items-center justify-center gap-2 max-w-3xl mx-auto px-4"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.6 }}
          >
            {/* Join Group Button - Mobile Only */}
            <motion.div
              className="flex-1"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <Button
                onClick={() => router.push("/join")}
                variant="outline"
                className="w-full border-2 border-blue-500 text-blue-600 hover:bg-blue-50 hover:border-blue-600 shadow-md hover:shadow-lg transition-all duration-300 rounded-xl px-4 py-2.5 font-semibold"
                size="sm"
                disabled={isBlocked}
              >
                <Play className="w-3 h-3 mr-0 sm:mr-1" />
                <span className="">{t("dashboard.navigation.joinGame")}</span>
                {/* <span className="sm:hidden">
                  {t("dashboard.navigation.join")}
                </span> */}
              </Button>
            </motion.div>

            {/* Create Group Button - Mobile Only */}
            <motion.div
              className="flex-1"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <Button
                onClick={handleCreateClick}
                className="w-full bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 px-4 py-2.5 rounded-xl font-semibold relative overflow-hidden group"
                size="sm"
                disabled={isBlocked}
              >
                <Plus className="w-3 h-3 mr-0 sm:mr-1" />
                <span className="">{t("dashboard.navigation.createQuiz")}</span>
              </Button>
            </motion.div>
          </motion.div>

          {/* Main Content Tabs */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.8 }}
          >
            <div className="relative">
              <div className="relative bg-white/90 backdrop-blur-xl rounded-2xl shadow-2xl border border-white/50 overflow-hidden">
                <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between p-1.5 md:p-2 gap-1.5 md:gap-2">
                  {/* Left side - Modern Tabs */}
                  <Tabs
                    value={activeTab}
                    onValueChange={setActiveTab}
                    className="flex-1"
                  >
                    <TabsList className="bg-gray-100/50 backdrop-blur-sm p-1 h-auto w-full md:w-auto rounded-xl border border-gray-200/50">
                      <TabsTrigger
                        value="public"
                        className="rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:to-purple-600 data-[state=active]:!text-white data-[state=active]:shadow-lg text-gray-600 py-2 md:py-3 px-3 sm:px-4 md:px-6 font-semibold transition-all duration-300 text-xs sm:text-sm md:text-base flex-1 md:flex-none data-[state=active]:[&>svg]:text-white"
                      >
                        <BookOpenText className="w-4 h-4 mr-2" />
                        {t("dashboard.tabs.publicQuiz")}
                      </TabsTrigger>
                      <TabsTrigger
                        value="my-quizzes"
                        className="rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:to-purple-600 data-[state=active]:!text-white data-[state=active]:shadow-lg text-gray-600 py-2 md:py-3 px-3 sm:px-4 md:px-6 font-semibold transition-all duration-300 text-xs sm:text-sm md:text-base flex-1 md:flex-none data-[state=active]:[&>svg]:text-white"
                      >
                        <NotebookPen className="w-4 h-4 mr-2" />
                        {t("dashboard.tabs.myQuizzes")}
                      </TabsTrigger>
                      <TabsTrigger
                        value="favorite-quizzes"
                        className="rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:to-purple-600 data-[state=active]:!text-white data-[state=active]:shadow-lg text-gray-600 py-2 md:py-3 px-3 sm:px-4 md:px-6 font-semibold transition-all duration-300 text-xs sm:text-sm md:text-base flex-1 md:flex-none data-[state=active]:[&>svg]:text-white"
                      >
                        <Heart className="w-4 h-4 mr-2" />
                        Favorite
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>

                  {/* Right side - Action Buttons (Desktop Only) */}
                  <div className="hidden md:flex items-center space-x-3">
                    {/* Join group via code button */}
                    <motion.div
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                    >
                      <Button
                        onClick={handleCreateClick}
                        className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 px-6 py-2.5 rounded-xl font-semibold relative overflow-hidden group"
                        size="sm"
                        disabled={isBlocked}
                      >
                        <Plus className="w-3 h-3 mr-0 sm:mr-1" />
                        <span className="hidden sm:inline">
                          {t("dashboard.navigation.createQuiz")}
                        </span>
                      </Button>
                    </motion.div>

                    {/* Create Group Button */}
                    <motion.div
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                    >
                      <Button
                        onClick={() => router.push("/join")}
                        variant="outline"
                        className="border-2 border-blue-500 text-blue-600 hover:bg-blue-50 hover:border-blue-600 shadow-md hover:shadow-lg transition-all duration-300 rounded-xl px-4 py-2.5 font-semibold"
                        size="sm"
                        disabled={isBlocked}
                      >
                        <Play className="w-3 h-3 mr-0 sm:mr-1" />
                        <span className="hidden sm:inline">
                          {t("dashboard.navigation.joinGame")}
                        </span>
                        <span className="sm:hidden">
                          {t("dashboard.navigation.join")}
                        </span>
                      </Button>
                    </motion.div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>

          <motion.div
            className="space-y-6"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            <div className="flex gap-6">
              {/* Main Content Area */}
              <div className="flex-1">
                <div className="space-y-6">
                  <Tabs
                    value={activeTab}
                    onValueChange={setActiveTab}
                    className="w-full"
                  >
                    {/* Public Quizzes Tab */}
                    <TabsContent value="public" className="space-y-6">
                      <div className="flex justify-between items-center flex-wrap gap-2">
                        <p className="text-sm text-gray-600 font-medium">
                          {filteredPublicQuizzes.length}{" "}
                          {t("dashboard.results.quizzesFound")}
                          {totalPublicPages > 1 && (
                            <span className="ml-1">
                              ({t("dashboard.results.page")} {publicQuizPage}{" "}
                              {t("dashboard.results.of")} {totalPublicPages})
                            </span>
                          )}
                        </p>

                        {/* Filter Category Button - Mobile Only */}
                        <div className="md:hidden">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="outline"
                                className="h-12 justify-between border-2 border-gray-200 hover:border-blue-500 rounded-xl transition-all duration-300"
                              >
                                <div className="flex items-center gap-2">
                                  {categoryFilter !== "all" ? (
                                    categories.find(
                                      (c) => c.value === categoryFilter
                                    )?.icon
                                  ) : (
                                    <Filter className="h-4 w-4 text-blue-500" />
                                  )}
                                  <span className="text-sm font-medium">
                                    {categoryFilter !== "all"
                                      ? categories.find(
                                          (c) => c.value === categoryFilter
                                        )?.label
                                      : t("dashboard.search.allCategories")}
                                  </span>
                                </div>
                                <ChevronUp className="h-4 w-4 opacity-50" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent className="w-56" align="end">
                              <DropdownMenuLabel>
                                {t("dashboard.search.selectCategory")}
                              </DropdownMenuLabel>
                              <DropdownMenuSeparator />
                              {categories.map((category) => (
                                <DropdownMenuItem
                                  key={category.value}
                                  onClick={() =>
                                    setCategoryFilter(category.value)
                                  }
                                  className={`flex items-center gap-2 cursor-pointer ${
                                    categoryFilter === category.value
                                      ? "bg-blue-50 text-blue-600"
                                      : ""
                                  }`}
                                >
                                  {category.icon}
                                  <span>{category.label}</span>
                                  {categoryFilter === category.value && (
                                    <Check className="h-4 w-4 ml-auto" />
                                  )}
                                </DropdownMenuItem>
                              ))}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>
                      {loadingPublicQuizzes ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                          {[...Array(6)].map((_, i) => (
                            <Card
                              key={i}
                              className="overflow-hidden bg-white border border-gray-100 shadow-lg rounded-2xl"
                            >
                              {/* Image Skeleton */}
                              <div className="relative h-48 bg-gradient-to-br from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%]"></div>

                              <CardHeader className="space-y-3">
                                {/* Title Skeleton */}
                                <div className="space-y-2">
                                  <div className="h-5 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-md w-4/5"></div>
                                  <div className="h-5 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-md w-3/5"></div>
                                </div>

                                {/* Subtitle/Description Skeleton */}
                                <div className="flex gap-2 items-center">
                                  <div className="h-3 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-full w-20"></div>
                                  <div className="h-3 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-full w-24"></div>
                                </div>
                              </CardHeader>

                              <CardContent className="space-y-4">
                                {/* Description Lines Skeleton */}
                                <div className="space-y-2">
                                  <div className="h-3 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-md w-full"></div>
                                  <div className="h-3 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-md w-5/6"></div>
                                  <div className="h-3 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-md w-4/6"></div>
                                </div>

                                {/* Stats Skeleton */}
                                <div className="flex gap-4 pt-2">
                                  <div className="flex items-center gap-2">
                                    <div className="h-4 w-4 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-full"></div>
                                    <div className="h-3 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-md w-12"></div>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <div className="h-4 w-4 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-full"></div>
                                    <div className="h-3 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-md w-16"></div>
                                  </div>
                                </div>

                                {/* Button Skeleton */}
                                <div className="h-10 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-xl w-full mt-4"></div>
                              </CardContent>
                            </Card>
                          ))}
                        </div>
                      ) : filteredPublicQuizzes.length === 0 ? (
                        <Card className="bg-white border border-gray-100 shadow-lg rounded-2xl">
                          <CardContent className="flex flex-col items-center justify-center py-16">
                            <div className="w-20 h-20 bg-gradient-to-br from-blue-50 to-purple-50 rounded-2xl flex items-center justify-center mb-6">
                              <Globe className="h-10 w-10 text-gray-400" />
                            </div>
                            <h3 className="text-xl font-semibold text-gray-900 mb-2">
                              {searchQuery
                                ? t("dashboard.results.noQuizzesFound")
                                : t("dashboard.results.noPublicQuizzes")}
                            </h3>
                            <p className="text-gray-600 text-center max-w-md">
                              {searchQuery
                                ? t(
                                    "dashboard.results.noQuizzesFoundDescription"
                                  )
                                : t(
                                    "dashboard.results.noPublicQuizzesDescription"
                                  )}
                            </p>
                          </CardContent>
                        </Card>
                      ) : (
                        <>
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {paginatedPublicQuizzes.map((quiz, index) => (
                              <motion.div
                                key={quiz.id}
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{
                                  duration: 0.3,
                                  delay: index * 0.1,
                                }}
                                whileHover={{ y: -4, scale: 1.02 }}
                                className="h-full"
                              >
                                <Card className="bg-white hover:shadow-2xl transition-all duration-500 border-0 shadow-lg rounded-3xl overflow-hidden group relative h-full flex flex-col">
                                  {/* Background Image Section */}
                                  <div className="relative h-48 overflow-hidden flex-shrink-0">
                                    {renderQuizImage(quiz)}

                                    {/* More Options Dropdown */}
                                    <div className="absolute top-4 right-4">
                                      <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                          <Button
                                            variant="ghost"
                                            size="sm"
                                            className="bg-white/90 w-8 h-8 backdrop-blur-smtext-gray-600 hover:bg-gray-50 hover:text-gray-700 rounded-full p-2 shadow-lg"
                                          >
                                            <MoreVertical className="w-4 h-4" />
                                          </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent
                                          align="end"
                                          className="w-48"
                                        >
                                          <DropdownMenuItem
                                            onClick={() =>
                                              toggleFavoriteQuiz(quiz.id)
                                            }
                                            className="flex items-center gap-2 cursor-pointer"
                                          >
                                            {isQuizFavorited(quiz.id) ? (
                                              <>
                                                <HeartOff className="w-4 h-4 text-red-500" />
                                                <span>Remove</span>
                                              </>
                                            ) : (
                                              <>
                                                <Heart className="w-4 h-4 text-red-500" />
                                                <span>Add to Favorites</span>
                                              </>
                                            )}
                                          </DropdownMenuItem>
                                          <DropdownMenuItem
                                            onClick={() => {
                                              navigator.clipboard.writeText(
                                                quiz.id
                                              );
                                              sonnerToast(
                                                "Copied to clipboard",
                                                {
                                                  position: "bottom-center",
                                                  duration: 2000,
                                                  icon: (
                                                    <Check className="w-4 h-4 text-white" />
                                                  ),
                                                  style: {
                                                    background: "#0DB133",
                                                    color: "white",
                                                    padding: "12px 20px",
                                                  },
                                                }
                                              );
                                            }}
                                            className="flex items-center gap-2 cursor-pointer"
                                          >
                                            <Copy className="w-4 h-4" />
                                            <span>Copy ID</span>
                                          </DropdownMenuItem>
                                          <DropdownMenuItem
                                            onClick={() =>
                                              router.push(`/quiz/${quiz.id}`)
                                            }
                                            className="flex items-center gap-2 cursor-pointer"
                                          >
                                            <ReceiptText className="w-4 h-4" />
                                            <span>Detail</span>
                                          </DropdownMenuItem>
                                          <DropdownMenuSeparator />
                                          <ReportForm
                                            trigger={
                                              <DropdownMenuItem
                                                className="flex items-center gap-2 cursor-pointer text-red-600 focus:text-red-600 focus:bg-red-50"
                                                onSelect={(e) =>
                                                  e.preventDefault()
                                                }
                                              >
                                                <Flag className="w-4 h-4" />
                                                <span>Report Quiz</span>
                                              </DropdownMenuItem>
                                            }
                                            reportedUserId={quiz.creator_id}
                                            reportedContentType="quiz"
                                            reportedContentId={quiz.id}
                                          />
                                        </DropdownMenuContent>
                                      </DropdownMenu>
                                    </div>
                                  </div>

                                  {/* White Content Section */}
                                  <CardContent className="p-6 bg-white relative -mt-6 rounded-t-3xl z-30 flex-1 flex flex-col">
                                    {/* Avatar - Clickable */}
                                    <motion.div
                                      className="absolute -top-10 left-6 z-40 cursor-pointer group"
                                      initial={{ scale: 0 }}
                                      animate={{ scale: 1 }}
                                      transition={{ delay: 0.2 }}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (quiz.creator?.username) {
                                          router.push(
                                            `/profile/${quiz.creator.username}`
                                          );
                                        }
                                      }}
                                      title={`View ${
                                        quiz.creator?.username || "creator"
                                      }'s profile`}
                                    >
                                      <Avatar className="w-16 h-16 border-4 border-white shadow-xl ring-4 ring-blue-100 group-hover:ring-blue-200 group-hover:ring-6 transition-all">
                                        <AvatarImage
                                          src={
                                            quiz.creator?.avatar_url ||
                                            undefined
                                          }
                                          className="object-cover w-full h-full"
                                        />
                                        <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-600 text-white font-bold">
                                          {(quiz.creator?.username || "U")
                                            .charAt(0)
                                            .toUpperCase()}
                                        </AvatarFallback>
                                      </Avatar>
                                    </motion.div>

                                    {/* Content */}
                                    <div className="pt-8 flex-1 flex flex-col">
                                      <motion.h3
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        transition={{ delay: 0.3 }}
                                        className="text-xl font-bold text-gray-900 mb-2 line-clamp-2"
                                      >
                                        {quiz.title}
                                      </motion.h3>

                                      <motion.div
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        transition={{ delay: 0.4 }}
                                        className="flex items-center text-sm text-gray-600 mb-4"
                                      >
                                        <span>
                                          {t("dashboard.quiz.by")}{" "}
                                          <span
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              if (quiz.creator?.username) {
                                                router.push(
                                                  `/profile/${quiz.creator.username}`
                                                );
                                              }
                                            }}
                                            className="font-medium hover:text-blue-600 hover:underline cursor-pointer transition-colors"
                                            title={`View ${
                                              quiz.creator?.username ||
                                              "creator"
                                            }'s profile`}
                                          >
                                            {quiz.creator?.username ||
                                              "Unknown"}
                                          </span>
                                        </span>
                                        <span className="mx-2">•</span>
                                        <span>
                                          {formatTimeAgo(quiz.created_at)}
                                        </span>
                                        <span className="mx-2">•</span>
                                        <Languages className="w-4 h-4 mr-1" />
                                        {languages.find(
                                          (l) => l.value === quiz.language
                                        )?.label || "ID"}
                                      </motion.div>

                                      {/* Stats Row */}
                                      <motion.div
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.5 }}
                                        className="flex justify-center items-center space-x-6 mb-6 flex-1"
                                      >
                                        <div className="flex flex-col items-center text-center">
                                          <div className="flex items-center justify-center w-12 h-12 bg-blue-100 rounded-full mb-2">
                                            <BookOpen className="w-6 h-6 text-blue-600" />
                                          </div>
                                          <div className="text-xl font-bold text-gray-900">
                                            {quiz.questions?.length || 0}
                                          </div>
                                          <div className="text-xs text-gray-500 font-medium">
                                            {getTranslated(
                                              "dashboard.quiz.questions",
                                              "Questions"
                                            )}
                                          </div>
                                        </div>

                                        <div className="flex flex-col items-center text-center">
                                          <div className="flex items-center justify-center w-12 h-12 bg-green-100 rounded-full mb-2">
                                            {(() => {
                                              const categoryObj =
                                                categories.find(
                                                  (c) =>
                                                    c.value === quiz.category
                                                );
                                              if (categoryObj?.icon) {
                                                return React.cloneElement(
                                                  categoryObj.icon,
                                                  {
                                                    className:
                                                      "w-6 h-6 text-green-600",
                                                  }
                                                );
                                              }
                                              return (
                                                <BookOpen className="w-6 h-6 text-green-600" />
                                              );
                                            })()}
                                          </div>
                                          <div className="text-sm font-bold text-gray-900 capitalize">
                                            {categories.find(
                                              (c) => c.value === quiz.category
                                            )?.label || quiz.category}
                                          </div>
                                          <div className="text-xs text-gray-500 font-medium">
                                            {getTranslated(
                                              "dashboard.quiz.category",
                                              "Category"
                                            )}
                                          </div>
                                        </div>

                                        <div className="flex flex-col items-center text-center">
                                          <div className="flex items-center justify-center w-12 h-12 bg-purple-100 rounded-full mb-2">
                                            <Play className="w-6 h-6 text-purple-600" />
                                          </div>
                                          <div className="text-xl font-bold text-gray-900">
                                            {quiz.player_count || 0}
                                          </div>
                                          <div className="text-xs text-gray-500 font-medium">
                                            {getTranslated(
                                              "dashboard.quiz.played",
                                              "played"
                                            )}
                                          </div>
                                        </div>
                                      </motion.div>

                                      {/* Action Buttons - Visible dan jelas */}
                                      <motion.div
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.7 }}
                                        className="flex space-x-3 mt-auto"
                                      >
                                        <Button
                                          onClick={() =>
                                            handleHostClick(quiz.id)
                                          }
                                          className="flex-1 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 px-6 py-2.5 rounded-xl font-semibold relative overflow-hidden group"
                                          disabled={
                                            !quiz.questions ||
                                            quiz.questions.length === 0 ||
                                            isBlocked
                                          }
                                        >
                                          <div className="flex items-center justify-center space-x-2">
                                            <Play className="w-4 h-4" />
                                            <span>
                                              {t("dashboard.quiz.host")}
                                            </span>
                                          </div>
                                        </Button>
                                        <Button
                                          onClick={() =>
                                            router.push(
                                              `/learn/${quiz.id}/settings`
                                            )
                                          }
                                          variant="outline"
                                          className="flex-1 border-2 border-green-300 text-green-700 hover:bg-green-50 hover:border-green-400 shadow-lg hover:shadow-xl rounded-xl py-3 font-semibold transition-all duration-200"
                                          disabled={
                                            !quiz.questions ||
                                            quiz.questions.length === 0 ||
                                            isBlocked
                                          }
                                        >
                                          <div className="flex items-center justify-center space-x-2">
                                            <Target className="w-4 h-4" />
                                            <span>
                                              {t("dashboard.quiz.tryout")}
                                            </span>
                                          </div>
                                        </Button>
                                      </motion.div>

                                      {/* Warning Message */}
                                      {(!quiz.questions ||
                                        quiz.questions.length === 0) && (
                                        <motion.p
                                          initial={{ opacity: 0 }}
                                          animate={{ opacity: 1 }}
                                          transition={{ delay: 0.8 }}
                                          className="text-xs text-amber-600 mt-3 text-center bg-amber-50 rounded-xl py-2 px-3 font-medium border border-amber-200"
                                        >
                                          {t("dashboard.quiz.noQuestions")}
                                        </motion.p>
                                      )}
                                    </div>
                                  </CardContent>
                                </Card>
                              </motion.div>
                            ))}
                          </div>

                          {/* Public Quiz Pagination */}
                          {renderPagination(
                            publicQuizPage,
                            totalPublicPages,
                            setPublicQuizPage
                          )}
                        </>
                      )}
                    </TabsContent>

                    {/* My Quizzes Tab */}
                    <TabsContent value="my-quizzes" className="space-y-6">
                      <div className="flex justify-between items-center">
                        <p className="text-sm text-gray-600 font-medium">
                          {filteredMyQuizzes.length}{" "}
                          {t("dashboard.results.quizzesFound")}
                          {totalPrivatePages > 1 && (
                            <span className="ml-1">
                              ({t("dashboard.results.page")} {privateQuizPage}{" "}
                              {t("dashboard.results.of")} {totalPrivatePages})
                            </span>
                          )}
                        </p>
                      </div>
                      {loadingMyQuizzes ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                          {[...Array(3)].map((_, i) => (
                            <Card
                              key={i}
                              className="overflow-hidden bg-white/90 border-none shadow-md rounded-2xl"
                            >
                              {/* Image Skeleton */}
                              <div className="relative h-48 bg-gradient-to-br from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%]"></div>

                              <CardHeader className="space-y-3">
                                {/* Title Skeleton */}
                                <div className="space-y-2">
                                  <div className="h-5 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-md w-4/5"></div>
                                  <div className="h-5 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-md w-3/5"></div>
                                </div>

                                {/* Subtitle Skeleton */}
                                <div className="flex gap-2 items-center">
                                  <div className="h-3 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-full w-20"></div>
                                  <div className="h-3 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-full w-24"></div>
                                </div>
                              </CardHeader>

                              <CardContent className="space-y-4">
                                {/* Description Lines Skeleton */}
                                <div className="space-y-2">
                                  <div className="h-3 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-md w-full"></div>
                                  <div className="h-3 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-md w-5/6"></div>
                                  <div className="h-3 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-md w-4/6"></div>
                                </div>

                                {/* Stats Skeleton */}
                                <div className="flex gap-4 pt-2">
                                  <div className="flex items-center gap-2">
                                    <div className="h-4 w-4 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-full"></div>
                                    <div className="h-3 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-md w-12"></div>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <div className="h-4 w-4 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-full"></div>
                                    <div className="h-3 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-md w-16"></div>
                                  </div>
                                </div>

                                {/* Action Buttons Skeleton */}
                                <div className="flex gap-2 mt-4">
                                  <div className="h-10 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-xl flex-1"></div>
                                  <div className="h-10 w-10 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-xl"></div>
                                  <div className="h-10 w-10 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-xl"></div>
                                </div>
                              </CardContent>
                            </Card>
                          ))}
                        </div>
                      ) : filteredMyQuizzes.length === 0 ? (
                        <Card className="bg-white/90 border-none shadow-md">
                          <CardContent className="flex flex-col items-center justify-center py-12">
                            <Plus className="h-12 w-12text-gray-400 mb-4" />
                            <h3 className="text-lg font-semibold text-gray-900 mb-2">
                              {searchQuery
                                ? t("dashboard.results.noQuizzesFound")
                                : t("dashboard.results.noMyQuizzes")}
                            </h3>
                            <p className="text-gray-600 text-center mb-4">
                              {searchQuery
                                ? t(
                                    "dashboard.results.noMyQuizzesFoundDescription"
                                  )
                                : t("dashboard.results.noMyQuizzesDescription")}
                            </p>
                            {!searchQuery && (
                              <Button
                                onClick={() => router.push("/create")}
                                className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 px-6 py-2.5 rounded-xl font-semibold relative overflow-hidden group"
                              >
                                <Plus className="w-4 h-4 mr-2" />
                                {t("dashboard.navigation.createQuiz")}
                              </Button>
                            )}
                          </CardContent>
                        </Card>
                      ) : (
                        <>
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {paginatedPrivateQuizzes.map((quiz, index) => (
                              <motion.div
                                key={quiz.id}
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{
                                  duration: 0.3,
                                  delay: index * 0.1,
                                }}
                                whileHover={{ y: -4, scale: 1.02 }}
                                className="h-full"
                              >
                                <Card className="bg-white hover:shadow-2xl transition-all duration-500 border-0 shadow-lg rounded-3xl overflow-hidden group relative h-full flex flex-col">
                                  {/* Background Image Section */}
                                  <div className="relative h-48 overflow-hidden flex-shrink-0">
                                    {renderQuizImage(quiz)}

                                    {/* More Options Dropdown */}
                                    <div className="absolute top-4 right-4">
                                      <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                          <Button
                                            variant="ghost"
                                            size="sm"
                                            className="bg-white/90 w-8 h-8 backdrop-blur-sm text-gray-600 hover:bg-gray-50 hover:text-gray-700 rounded-full p-2 shadow-lg"
                                          >
                                            <MoreVertical className="w-4 h-4" />
                                          </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent
                                          align="end"
                                          className="w-48"
                                        >
                                          <DropdownMenuItem
                                            onClick={() =>
                                              toggleFavoriteQuiz(quiz.id)
                                            }
                                            className="flex items-center gap-2 cursor-pointer"
                                          >
                                            {isQuizFavorited(quiz.id) ? (
                                              <>
                                                <HeartOff className="w-4 h-4 text-red-500" />
                                                <span>
                                                  Remove from Favorites
                                                </span>
                                              </>
                                            ) : (
                                              <>
                                                <Heart className="w-4 h-4 text-red-500" />
                                                <span>Add to Favorites</span>
                                              </>
                                            )}
                                          </DropdownMenuItem>
                                          <DropdownMenuItem
                                            onClick={() => {
                                              navigator.clipboard.writeText(
                                                quiz.id
                                              );
                                              sonnerToast(
                                                "Copied to clipboard",
                                                {
                                                  position: "bottom-center",
                                                  duration: 2000,
                                                  icon: (
                                                    <Check className="w-4 h-4 text-white" />
                                                  ),
                                                  style: {
                                                    background: "#0DB133",
                                                    color: "white",
                                                    padding: "12px 20px",
                                                  },
                                                }
                                              );
                                            }}
                                            className="flex items-center gap-2 cursor-pointer"
                                          >
                                            <Copy className="w-4 h-4" />
                                            <span>Copy ID</span>
                                          </DropdownMenuItem>
                                          <DropdownMenuItem
                                            onClick={() =>
                                              router.push(`/quiz/${quiz.id}`)
                                            }
                                            className="flex items-center gap-2 cursor-pointer"
                                          >
                                            <ReceiptText className="w-4 h-4" />
                                            <span>Detail</span>
                                          </DropdownMenuItem>
                                          <DropdownMenuItem
                                            onSelect={(e) => e.preventDefault()}
                                            className="flex items-center justify-between gap-2 cursor-pointer"
                                          >
                                            <div className="flex items-center gap-2">
                                              {quiz.is_public ? (
                                                <>
                                                  <Globe className="w-4 h-4 text-green-600" />
                                                  <span>Public Quiz</span>
                                                </>
                                              ) : (
                                                <>
                                                  <Lock className="w-4 h-4 text-orange-600" />
                                                  <span>Private Quiz</span>
                                                </>
                                              )}
                                            </div>
                                            <Toggle
                                              checked={quiz.is_public}
                                              onChange={async (
                                                e: React.ChangeEvent<HTMLInputElement>
                                              ) => {
                                                const checked =
                                                  e.target.checked;
                                                try {
                                                  const { error } =
                                                    await supabase
                                                      .from("quizzes")
                                                      .update({
                                                        is_public: checked,
                                                      })
                                                      .eq("id", quiz.id);

                                                  if (error) throw error;

                                                  toast({
                                                    title: "Success",
                                                    description: checked
                                                      ? "Quiz is now public"
                                                      : "Quiz is now private",
                                                  });

                                                  // Invalidate queries to refresh data
                                                  if (user?.id) {
                                                    queryClient.invalidateQueries(
                                                      {
                                                        queryKey:
                                                          queryKeys.myQuizzes(
                                                            user.id
                                                          ),
                                                      }
                                                    );
                                                  }
                                                } catch (error) {
                                                  console.error(
                                                    "Error toggling quiz visibility:",
                                                    error
                                                  );
                                                  toast({
                                                    title: "Error",
                                                    description:
                                                      "Failed to update quiz visibility",
                                                    variant: "destructive",
                                                  });
                                                }
                                              }}
                                              size="large"
                                            />
                                          </DropdownMenuItem>
                                          <DropdownMenuSeparator />
                                          <DropdownMenuItem
                                            onClick={() =>
                                              handleDeleteClick(quiz)
                                            }
                                            className="flex items-center gap-2 cursor-pointer text-red-600 focus:text-red-600 focus:bg-red-50"
                                          >
                                            <Trash2 className="w-4 h-4" />
                                            <span>Delete Quiz</span>
                                          </DropdownMenuItem>
                                        </DropdownMenuContent>
                                      </DropdownMenu>
                                    </div>
                                  </div>

                                  {/* White Content Section */}
                                  <CardContent className="p-6 bg-white relative -mt-6 rounded-t-3xl z-30 flex-1 flex flex-col">
                                    {/* Avatar */}
                                    <motion.div
                                      className="absolute -top-10 left-6 z-40"
                                      initial={{ scale: 0 }}
                                      animate={{ scale: 1 }}
                                      transition={{ delay: 0.2 }}
                                    >
                                      <Avatar className="w-16 h-16 border-4 border-white shadow-xl ring-4 ring-purple-100">
                                        {isUserProfile(userProfile) &&
                                        userProfile.avatar_url ? (
                                          <AvatarImage
                                            src={userProfile.avatar_url}
                                            alt={user?.email || ""}
                                            className="object-cover w-full h-full"
                                          />
                                        ) : (
                                          <AvatarFallback className="bg-gradient-to-br from-purple-500 to-pink-600 text-white font-bold">
                                            {displayName
                                              .charAt(0)
                                              .toUpperCase()}
                                          </AvatarFallback>
                                        )}
                                      </Avatar>
                                    </motion.div>

                                    {/* Content */}
                                    <div className="pt-8 flex-1 flex flex-col">
                                      <motion.h3
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        transition={{ delay: 0.3 }}
                                        className="text-xl font-bold text-gray-900 mb-2 line-clamp-2"
                                      >
                                        {quiz.title}
                                      </motion.h3>

                                      <motion.div
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        transition={{ delay: 0.4 }}
                                        className="flex items-center text-sm text-gray-600 mb-4"
                                      >
                                        <span>
                                          {t("dashboard.quiz.myQuiz")}
                                        </span>
                                        <span className="mx-2">•</span>
                                        <span>
                                          {formatTimeAgo(quiz.created_at)}
                                        </span>
                                        <span className="mx-2">•</span>
                                        <Languages className="w-4 h-4 mr-1" />
                                        {languages.find(
                                          (l) => l.value === quiz.language
                                        )?.label || "ID"}
                                      </motion.div>

                                      {/* Stats Row */}
                                      <motion.div
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.5 }}
                                        className="flex justify-center items-center space-x-6 mb-6 flex-1"
                                      >
                                        <div className="flex flex-col items-center text-center">
                                          <div className="flex items-center justify-center w-12 h-12 bg-blue-100 rounded-full mb-2">
                                            <BookOpen className="w-6 h-6 text-blue-600" />
                                          </div>
                                          <div className="text-xl font-bold text-gray-900">
                                            {quiz.questions?.length || 0}
                                          </div>
                                          <div className="text-xs text-gray-500 font-medium">
                                            {getTranslated(
                                              "dashboard.quiz.questions",
                                              "Questions"
                                            )}
                                          </div>
                                        </div>

                                        <div className="flex flex-col items-center text-center">
                                          <div className="flex items-center justify-center w-12 h-12 bg-green-100 rounded-full mb-2">
                                            {(() => {
                                              const categoryObj =
                                                categories.find(
                                                  (c) =>
                                                    c.value === quiz.category
                                                );
                                              if (categoryObj?.icon) {
                                                return React.cloneElement(
                                                  categoryObj.icon,
                                                  {
                                                    className:
                                                      "w-6 h-6 text-green-600",
                                                  }
                                                );
                                              }
                                              return (
                                                <BookOpen className="w-6 h-6 text-green-600" />
                                              );
                                            })()}
                                          </div>
                                          <div className="text-sm font-bold text-gray-900 capitalize">
                                            {categories.find(
                                              (c) => c.value === quiz.category
                                            )?.label || quiz.category}
                                          </div>
                                          <div className="text-xs text-gray-500 font-medium">
                                            {getTranslated(
                                              "dashboard.quiz.category",
                                              "Category"
                                            )}
                                          </div>
                                        </div>

                                        <div className="flex flex-col items-center text-center">
                                          <div className="flex items-center justify-center w-12 h-12 bg-purple-100 rounded-full mb-2">
                                            <Play className="w-6 h-6 text-purple-600" />
                                          </div>
                                          <div className="text-xl font-bold text-gray-900">
                                            {quiz.player_count || 0}
                                          </div>
                                          <div className="text-xs text-gray-500 font-medium">
                                            {getTranslated(
                                              "dashboard.quiz.played",
                                              "played"
                                            )}
                                          </div>
                                        </div>
                                      </motion.div>

                                      {/* Action Buttons - Clean dan terorganisir */}
                                      <motion.div
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.7 }}
                                        className="flex flex-col space-y-3 mt-auto"
                                      >
                                        {/* Primary Actions Row */}
                                        <div className="flex space-x-3">
                                          <Button
                                            onClick={() =>
                                              handleHostClick(quiz.id)
                                            }
                                            className="flex-1 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 rounded-xl py-3 font-semibold"
                                            disabled={
                                              !quiz.questions ||
                                              quiz.questions.length === 0 ||
                                              isBlocked
                                            }
                                          >
                                            <div className="flex items-center justify-center space-x-2">
                                              <Play className="w-4 h-4" />
                                              <span>
                                                {t("dashboard.quiz.host")}
                                              </span>
                                            </div>
                                          </Button>
                                          <Button
                                            onClick={() =>
                                              router.push(
                                                `/learn/${quiz.id}/settings`
                                              )
                                            }
                                            variant="outline"
                                            className="flex-1 border-2 border-green-300 text-green-700 hover:bg-green-50 hover:border-green-400 shadow-lg hover:shadow-xl rounded-xl py-3 font-semibold transition-all duration-200"
                                            disabled={
                                              !quiz.questions ||
                                              quiz.questions.length === 0 ||
                                              isBlocked
                                            }
                                          >
                                            <div className="flex items-center justify-center space-x-2">
                                              <Target className="w-4 h-4" />
                                              <span>
                                                {t("dashboard.quiz.tryout")}
                                              </span>
                                            </div>
                                          </Button>
                                        </div>

                                        {/* Secondary Actions Row */}
                                        <div className="flex space-x-3">
                                          <Button
                                            onClick={() =>
                                              router.push(`/edit/${quiz.id}`)
                                            }
                                            variant="outline"
                                            className="flex-1 border-2 border-purple-300 text-purple-700 hover:bg-purple-50 hover:border-purple-400 shadow-lg hover:shadow-xl rounded-xl py-3 font-semibold transition-all duration-200"
                                          >
                                            <div className="flex items-center justify-center space-x-2">
                                              <Edit className="w-4 h-4" />
                                              <span>
                                                {t("dashboard.quiz.edit")}
                                              </span>
                                            </div>
                                          </Button>
                                          <Button
                                            // onClick={() =>
                                            //   handleDeleteClick(quiz)
                                            // }
                                            variant="outline"
                                            className="flex-1 bg-gradient-to-r from-yellow-500 to-yellow-600 hover:from-yellow-600 hover:to-yellow-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 rounded-xl py-3 font-semibold"
                                          >
                                            <div className="flex items-center justify-center space-x-2">
                                              <ChartBar className="w-4 h-4" />
                                              <span>Analytic</span>
                                            </div>
                                          </Button>
                                        </div>
                                      </motion.div>

                                      {/* Warning Message */}
                                      {(!quiz.questions ||
                                        quiz.questions.length === 0) && (
                                        <motion.p
                                          initial={{ opacity: 0 }}
                                          animate={{ opacity: 1 }}
                                          transition={{ delay: 0.9 }}
                                          className="text-xs text-amber-600 mt-3 text-center bg-amber-50 rounded-xl py-2 px-3 font-medium border border-amber-200"
                                        >
                                          {t("dashboard.quiz.noQuestions")}
                                        </motion.p>
                                      )}
                                    </div>
                                  </CardContent>
                                </Card>
                              </motion.div>
                            ))}
                          </div>

                          {/* Private Quiz Pagination */}
                          {renderPagination(
                            privateQuizPage,
                            totalPrivatePages,
                            setPrivateQuizPage
                          )}
                        </>
                      )}
                    </TabsContent>

                    {/* Favorite Quizzes Tab */}
                    <TabsContent value="favorite-quizzes" className="space-y-6">
                      {loadingFavoriteQuizzes ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                          {[...Array(6)].map((_, i) => (
                            <Card
                              key={i}
                              className="overflow-hidden bg-white border border-gray-100 shadow-lg rounded-2xl"
                            >
                              {/* Image Skeleton */}
                              <div className="relative h-48 bg-gradient-to-br from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%]"></div>

                              <CardHeader className="space-y-3">
                                {/* Title Skeleton */}
                                <div className="space-y-2">
                                  <div className="h-5 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-md w-4/5"></div>
                                  <div className="h-5 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-md w-3/5"></div>
                                </div>

                                {/* Subtitle Skeleton */}
                                <div className="flex gap-2 items-center">
                                  <div className="h-3 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-full w-20"></div>
                                  <div className="h-3 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-full w-24"></div>
                                </div>
                              </CardHeader>

                              <CardContent className="space-y-4">
                                {/* Description Lines Skeleton */}
                                <div className="space-y-2">
                                  <div className="h-3 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-md w-full"></div>
                                  <div className="h-3 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-md w-5/6"></div>
                                  <div className="h-3 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-md w-4/6"></div>
                                </div>

                                {/* Stats Skeleton */}
                                <div className="flex gap-4 pt-2">
                                  <div className="flex items-center gap-2">
                                    <div className="h-4 w-4 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-full"></div>
                                    <div className="h-3 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-md w-12"></div>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <div className="h-4 w-4 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-full"></div>
                                    <div className="h-3 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-md w-16"></div>
                                  </div>
                                </div>

                                {/* Button Skeleton */}
                                <div className="h-10 bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-shimmer bg-[length:200%_100%] rounded-xl w-full mt-4"></div>
                              </CardContent>
                            </Card>
                          ))}
                        </div>
                      ) : filteredFavoriteQuizzes.length === 0 ? (
                        <Card className="bg-white border border-gray-100 shadow-lg rounded-2xl">
                          <CardContent className="flex flex-col items-center justify-center py-16">
                            <div className="w-20 h-20 bg-gradient-to-br from-red-50 to-pink-50 rounded-2xl flex items-center justify-center mb-6">
                              <Heart className="h-10 w-10 text-gray-400" />
                            </div>
                            <h3 className="text-xl font-semibold text-gray-900 mb-2">
                              {searchQuery
                                ? "No favorite quizzes found"
                                : "No favorite quizzes yet"}
                            </h3>
                            <p className="text-gray-600 text-center max-w-md">
                              {searchQuery
                                ? "Try adjusting your search terms to find your favorite quizzes."
                                : "Browse public quizzes and click the heart icon ♥ to add them to your favorites. Your favorite quizzes will appear here for easy access."}
                            </p>
                            {!searchQuery && (
                              <div className="mt-4">
                                <Button
                                  onClick={() => setActiveTab("public")}
                                  className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 px-6 py-2.5 rounded-xl font-semibold"
                                >
                                  Public Quizzes
                                </Button>
                              </div>
                            )}
                          </CardContent>
                        </Card>
                      ) : (
                        <>
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {paginatedFavoriteQuizzes.map((quiz, index) => (
                              <motion.div
                                key={quiz.id}
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{
                                  duration: 0.3,
                                  delay: index * 0.1,
                                }}
                                whileHover={{ y: -4, scale: 1.02 }}
                                className="h-full"
                              >
                                <Card className="bg-white hover:shadow-2xl transition-all duration-500 border-0 shadow-lg rounded-3xl overflow-hidden group relative h-full flex flex-col">
                                  {/* Background Image Section */}
                                  <div className="relative h-48 overflow-hidden flex-shrink-0">
                                    {renderQuizImage(quiz)}

                                    {/* More Options Dropdown */}
                                    <div className="absolute top-4 right-4">
                                      <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                          <Button
                                            variant="ghost"
                                            size="sm"
                                            className="bg-white/90 w-8 h-8 backdrop-blur-smtext-gray-600 hover:bg-gray-50 hover:text-gray-700 rounded-full p-2 shadow-lg"
                                          >
                                            <MoreVertical className="w-4 h-4" />
                                          </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent
                                          align="end"
                                          className="w-48"
                                        >
                                          <DropdownMenuItem
                                            onClick={() =>
                                              toggleFavoriteQuiz(quiz.id)
                                            }
                                            className="flex items-center gap-2 cursor-pointer"
                                          >
                                            {isQuizFavorited(quiz.id) ? (
                                              <>
                                                <HeartOff className="w-4 h-4 text-red-500" />
                                                <span>Remove</span>
                                              </>
                                            ) : (
                                              <>
                                                <Heart className="w-4 h-4 text-red-500" />
                                                <span>Add to Favorites</span>
                                              </>
                                            )}
                                          </DropdownMenuItem>
                                          <DropdownMenuItem
                                            onClick={() => {
                                              navigator.clipboard.writeText(
                                                quiz.id
                                              );
                                              sonnerToast(
                                                "Copied to clipboard",
                                                {
                                                  position: "bottom-center",
                                                  duration: 2000,
                                                  icon: (
                                                    <Check className="w-4 h-4 text-white" />
                                                  ),
                                                  style: {
                                                    background: "#0DB133",
                                                    color: "white",
                                                    padding: "12px 20px",
                                                  },
                                                }
                                              );
                                            }}
                                            className="flex items-center gap-2 cursor-pointer"
                                          >
                                            <Copy className="w-4 h-4" />
                                            <span>Copy ID</span>
                                          </DropdownMenuItem>
                                          <DropdownMenuItem
                                            onClick={() =>
                                              router.push(`/quiz/${quiz.id}`)
                                            }
                                            className="flex items-center gap-2 cursor-pointer"
                                          >
                                            <ReceiptText className="w-4 h-4" />
                                            <span>Detail</span>
                                          </DropdownMenuItem>
                                          <DropdownMenuSeparator />
                                          <ReportForm
                                            trigger={
                                              <DropdownMenuItem
                                                className="flex items-center gap-2 cursor-pointer text-red-600 focus:text-red-600 focus:bg-red-50"
                                                onSelect={(e) =>
                                                  e.preventDefault()
                                                }
                                              >
                                                <Flag className="w-4 h-4" />
                                                <span>Report Quiz</span>
                                              </DropdownMenuItem>
                                            }
                                            reportedUserId={quiz.creator_id}
                                            reportedContentType="quiz"
                                            reportedContentId={quiz.id}
                                          />
                                        </DropdownMenuContent>
                                      </DropdownMenu>
                                    </div>
                                  </div>

                                  {/* White Content Section */}
                                  <CardContent className="p-6 bg-white relative -mt-6 rounded-t-3xl z-30 flex-1 flex flex-col">
                                    {/* Avatar - Clickable */}
                                    <motion.div
                                      className="absolute -top-10 left-6 z-40 cursor-pointer group"
                                      initial={{ scale: 0 }}
                                      animate={{ scale: 1 }}
                                      transition={{ delay: 0.2 }}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (quiz.creator?.username) {
                                          router.push(
                                            `/profile/${quiz.creator.username}`
                                          );
                                        }
                                      }}
                                      title={`View ${
                                        quiz.creator?.username || "creator"
                                      }'s profile`}
                                    >
                                      <Avatar className="w-16 h-16 border-4 border-white shadow-xl ring-4 ring-blue-100 group-hover:ring-blue-200 group-hover:ring-6 transition-all">
                                        <AvatarImage
                                          src={
                                            quiz.creator?.avatar_url ||
                                            undefined
                                          }
                                          className="object-cover w-full h-full"
                                        />
                                        <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-600 text-white font-bold">
                                          {(quiz.creator?.username || "U")
                                            .charAt(0)
                                            .toUpperCase()}
                                        </AvatarFallback>
                                      </Avatar>
                                    </motion.div>

                                    {/* Content */}
                                    <div className="pt-8 flex-1 flex flex-col">
                                      <motion.h3
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        transition={{ delay: 0.3 }}
                                        className="text-xl font-bold text-gray-900 mb-2 line-clamp-2"
                                      >
                                        {quiz.title}
                                      </motion.h3>

                                      <motion.div
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        transition={{ delay: 0.4 }}
                                        className="flex items-center text-sm text-gray-600 mb-4"
                                      >
                                        <span>
                                          {t("dashboard.quiz.by")}{" "}
                                          <span
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              if (quiz.creator?.username) {
                                                router.push(
                                                  `/profile/${quiz.creator.username}`
                                                );
                                              }
                                            }}
                                            className="font-medium hover:text-blue-600 hover:underline cursor-pointer transition-colors"
                                            title={`View ${
                                              quiz.creator?.username ||
                                              "creator"
                                            }'s profile`}
                                          >
                                            {quiz.creator?.username ||
                                              "Unknown"}
                                          </span>
                                        </span>
                                        <span className="mx-2">•</span>
                                        <span>
                                          {formatTimeAgo(quiz.created_at)}
                                        </span>
                                        <span className="mx-2">•</span>
                                        <Languages className="w-4 h-4 mr-1" />
                                        {languages.find(
                                          (l) => l.value === quiz.language
                                        )?.label || "ID"}
                                      </motion.div>

                                      {/* Stats Row */}
                                      <motion.div
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.5 }}
                                        className="flex justify-center items-center space-x-6 mb-6 flex-1"
                                      >
                                        <div className="flex flex-col items-center text-center">
                                          <div className="flex items-center justify-center w-12 h-12 bg-blue-100 rounded-full mb-2">
                                            <BookOpen className="w-6 h-6 text-blue-600" />
                                          </div>
                                          <div className="text-xl font-bold text-gray-900">
                                            {quiz.questions?.length || 0}
                                          </div>
                                          <div className="text-xs text-gray-500 font-medium">
                                            Questions
                                          </div>
                                        </div>

                                        <div className="flex flex-col items-center text-center">
                                          <div className="flex items-center justify-center w-12 h-12 bg-green-100 rounded-full mb-2">
                                            {(() => {
                                              const categoryObj =
                                                categories.find(
                                                  (c) =>
                                                    c.value === quiz.category
                                                );
                                              if (categoryObj?.icon) {
                                                return React.cloneElement(
                                                  categoryObj.icon,
                                                  {
                                                    className:
                                                      "w-6 h-6 text-green-600",
                                                  }
                                                );
                                              }
                                              return (
                                                <BookOpen className="w-6 h-6 text-green-600" />
                                              );
                                            })()}
                                          </div>
                                          <div className="text-sm font-bold text-gray-900 capitalize">
                                            {categories.find(
                                              (c) => c.value === quiz.category
                                            )?.label || quiz.category}
                                          </div>
                                          <div className="text-xs text-gray-500 font-medium">
                                            Category
                                          </div>
                                        </div>

                                        <div className="flex flex-col items-center text-center">
                                          <div className="flex items-center justify-center w-12 h-12 bg-purple-100 rounded-full mb-2">
                                            <Play className="w-6 h-6 text-purple-600" />
                                          </div>
                                          <div className="text-xl font-bold text-gray-900">
                                            {quiz.player_count || 0}
                                          </div>
                                          <div className="text-xs text-gray-500 font-medium">
                                            {getTranslated(
                                              "dashboard.quiz.played",
                                              "played"
                                            )}
                                          </div>
                                        </div>
                                      </motion.div>

                                      {/* Action Buttons */}
                                      <motion.div
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.7 }}
                                        className="flex space-x-3 mt-auto"
                                      >
                                        <Button
                                          onClick={() =>
                                            handleHostClick(quiz.id)
                                          }
                                          className="flex-1 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 rounded-xl py-3 font-semibold"
                                          disabled={
                                            !quiz.questions ||
                                            quiz.questions.length === 0 ||
                                            isBlocked
                                          }
                                        >
                                          <div className="flex items-center justify-center space-x-2">
                                            <Play className="w-4 h-4" />
                                            <span>
                                              {t("dashboard.quiz.host")}
                                            </span>
                                          </div>
                                        </Button>
                                        <Button
                                          onClick={() =>
                                            router.push(
                                              `/learn/${quiz.id}/settings`
                                            )
                                          }
                                          variant="outline"
                                          className="flex-1 border-2 border-green-300 text-green-700 hover:bg-green-50 hover:border-green-400 shadow-lg hover:shadow-xl rounded-xl py-3 font-semibold transition-all duration-200"
                                          disabled={
                                            !quiz.questions ||
                                            quiz.questions.length === 0 ||
                                            isBlocked
                                          }
                                        >
                                          <div className="flex items-center justify-center space-x-2">
                                            <Target className="w-4 h-4" />
                                            <span>
                                              {t("dashboard.quiz.tryout")}
                                            </span>
                                          </div>
                                        </Button>
                                      </motion.div>

                                      {/* Warning Message */}
                                      {(!quiz.questions ||
                                        quiz.questions.length === 0) && (
                                        <motion.p
                                          initial={{ opacity: 0 }}
                                          animate={{ opacity: 1 }}
                                          transition={{ delay: 0.8 }}
                                          className="text-xs text-amber-600 mt-3 text-center bg-amber-50 rounded-xl py-2 px-3 font-medium border border-amber-200"
                                        >
                                          {t("dashboard.quiz.noQuestions")}
                                        </motion.p>
                                      )}
                                    </div>
                                  </CardContent>
                                </Card>
                              </motion.div>
                            ))}
                          </div>

                          {/* Favorite Quiz Pagination */}
                          {renderPagination(
                            favoriteQuizPage,
                            totalFavoritePages,
                            setFavoriteQuizPage
                          )}
                        </>
                      )}
                    </TabsContent>
                  </Tabs>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      </main>

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        open={isDeleteDialogOpen}
        onOpenChange={(open) => {
          setIsDeleteDialogOpen(open);
          if (!open) {
            setQuizToDelete(null);
            setDeleteConfirmationInput(""); // Reset input when closing
          }
        }}
      >
        <AlertDialogContent className="sm:max-w-[500px]">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-red-600">
              <Trash2 className="w-5 h-5" />
              {t("dashboard.deleteDialog.title")}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-gray-600 space-y-4">
              <div>
                {t("dashboard.deleteDialog.description")}{" "}
                <span className="font-semibold text-gray-900">
                  "{quizToDelete?.title}"
                </span>
                ?
              </div>
              <div className="text-red-600 font-medium">
                {t("dashboard.deleteDialog.warning")}
              </div>
              <div className="pt-2">
                <p className="text-sm text-gray-700 mb-2">
                  Ketik{" "}
                  <span className="font-bold text-gray-900">
                    {quizToDelete?.title}
                  </span>{" "}
                  untuk mengkonfirmasi:
                </p>
                <Input
                  value={deleteConfirmationInput}
                  onChange={(e) => setDeleteConfirmationInput(e.target.value)}
                  placeholder={quizToDelete?.title || ""}
                  className="border-gray-300 focus:border-red-500 focus:ring-red-500/20"
                  autoComplete="off"
                />
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => {
                setIsDeleteDialogOpen(false);
                setQuizToDelete(null);
                setDeleteConfirmationInput("");
              }}
              className="border-gray-300 text-gray-700 hover:bg-gray-50"
            >
              {t("common.cancel")}
            </AlertDialogCancel>
            <Button
              onClick={confirmDeleteQuiz}
              disabled={deleteConfirmationInput !== quizToDelete?.title}
              className="bg-red-600 hover:bg-red-700 text-white disabled:bg-gray-300 disabled:cursor-not-allowed"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              {t("dashboard.deleteDialog.confirmDelete")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
}

export default function Dashboard() {
  return (
    <DashboardPageWithLoading
      animation="fade"
      enableRouteLoading={false} // Disable route loading overlay - skeleton handles it
      customLoadingMessage="Loading dashboard..."
    >
      <DashboardContent />
    </DashboardPageWithLoading>
  );
}

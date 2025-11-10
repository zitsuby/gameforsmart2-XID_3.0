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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/lib/supabase";
import { formatScore, formatTimeAgo } from "@/lib/utils";
import { useI18n } from "@/hooks/use-i18n";
import { useApplicationFilters } from "@/hooks/use-application";
import { useToast } from "@/hooks/use-toast";
import { redirect } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Trophy,
  Clock,
  Target,
  Award,
  TrendingUp,
  BookOpen,
  Beaker,
  Calculator,
  Globe,
  Languages,
  Laptop,
  Dumbbell,
  Film,
  Briefcase,
  Star,
  Zap,
  Crown,
  Medal,
  Flame,
  CheckCircle,
  BarChart3,
  PieChart,
  Activity,
  Calendar,
  Filter,
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import DashboardLayout from "@/components/dashboard-layout";

// Types
interface UserProfile {
  id: string;
  username: string;
  avatar_url: string | null;
  country?: string | null;
  phone?: string | null;
}

interface GameHistoryEntry {
  id: string;
  session_id: string;
  score?: number;
  joined_at?: string;
  created_at?: string;
  type: "player" | "host";
  game_sessions: {
    id: string;
    quiz_id: string;
    started_at: string | null;
    ended_at: string | null;
    status: string;
    quizzes: {
      id: string;
      title: string;
      category: string;
    };
  };
}

// Categories dengan icons
const categories = [
  {
    value: "general",
    label: "General",
    icon: <BookOpen className="h-4 w-4 text-gray-500" />,
    color: "#6B7280",
  },
  {
    value: "science",
    label: "Science",
    icon: <Beaker className="h-4 w-4 text-green-500" />,
    color: "#10B981",
  },
  {
    value: "math",
    label: "Mathematics",
    icon: <Calculator className="h-4 w-4 text-red-500" />,
    color: "#EF4444",
  },
  {
    value: "history",
    label: "History",
    icon: <Clock className="h-4 w-4 text-yellow-500" />,
    color: "#F59E0B",
  },
  {
    value: "geography",
    label: "Geography",
    icon: <Globe className="h-4 w-4 text-teal-500" />,
    color: "#14B8A6",
  },
  {
    value: "language",
    label: "Language",
    icon: <Languages className="h-4 w-4 text-purple-500" />,
    color: "#8B5CF6",
  },
  {
    value: "technology",
    label: "Technology",
    icon: <Laptop className="h-4 w-4 text-blue-500" />,
    color: "#3B82F6",
  },
  {
    value: "sports",
    label: "Sports",
    icon: <Dumbbell className="h-4 w-4 text-orange-500" />,
    color: "#F97316",
  },
  {
    value: "entertainment",
    label: "Entertainment",
    icon: <Film className="h-4 w-4 text-pink-500" />,
    color: "#EC4899",
  },
  {
    value: "business",
    label: "Business",
    icon: <Briefcase className="h-4 w-4 text-indigo-500" />,
    color: "#6366F1",
  },
];

// Achievement badges
const achievements = [
  {
    id: "first_quiz",
    title: "First Steps",
    description: "Completed your first quiz",
    icon: <Star className="w-6 h-6" />,
    color: "bg-yellow-100 text-yellow-600",
    requirement: 1,
  },
  {
    id: "quiz_master",
    title: "Quiz Master",
    description: "Completed 10 quizzes",
    icon: <Crown className="w-6 h-6" />,
    color: "bg-purple-100 text-purple-600",
    requirement: 10,
  },
  {
    id: "high_scorer",
    title: "High Scorer",
    description: "Achieved 90+ score",
    icon: <Trophy className="w-6 h-6" />,
    color: "bg-blue-100 text-blue-600",
    requirement: 90,
  },
  {
    id: "speed_demon",
    title: "Speed Demon",
    description: "Completed quiz in under 5 minutes",
    icon: <Zap className="w-6 h-6" />,
    color: "bg-green-100 text-green-600",
    requirement: 300, // 5 minutes in seconds
  },
  {
    id: "perfect_score",
    title: "Perfect Score",
    description: "Achieved 100% score",
    icon: <Medal className="w-6 h-6" />,
    color: "bg-red-100 text-red-600",
    requirement: 100,
  },
  {
    id: "streak_master",
    title: "Streak Master",
    description: "5 games in a row",
    icon: <Flame className="w-6 h-6" />,
    color: "bg-orange-100 text-orange-600",
    requirement: 5,
  },
];

function EvaluationContent() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const { toast } = useToast();
  const { t } = useI18n();
  const applicationFilters = useApplicationFilters();

  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [gameHistory, setGameHistory] = useState<GameHistoryEntry[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  // Statistics
  const [stats, setStats] = useState({
    totalQuizzes: 0,
    averageScore: 0,
    successRate: 0,
    averageTime: 0,
  });

  // Performance data for charts
  const [performanceData, setPerformanceData] = useState<any[]>([]);
  const [periodData, setPeriodData] = useState<any[]>([]);
  const [categoryProgress, setCategoryProgress] = useState<any[]>([]);
  const [earnedAchievements, setEarnedAchievements] = useState<string[]>([]);

  // Chart options
  const [chartType, setChartType] = useState<"quiz" | "period">("quiz");
  const [periodRange, setPeriodRange] = useState<
    "week" | "month" | "year" | "all"
  >("month");

  // Helper function to get translated text with fallback
  const getTranslated = (key: string, fallback: string) => {
    try {
      return t(key);
    } catch {
      return fallback;
    }
  };

  useEffect(() => {
    if (!loading && !user) {
      router.push("/auth/login");
      return;
    }

    if (user) {
      fetchUserProfile();
    }
  }, [user, loading, router]);

  // Fetch game history after profile is loaded
  useEffect(() => {
    if (userProfile) {
      fetchGameHistory();
    }
  }, [userProfile]);

  const fetchUserProfile = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, username, avatar_url, country, phone")
        .eq("auth_user_id", user.id)
        .single();

      if (error) {
        console.error("Error fetching profile:", error);
        return;
      }

      setUserProfile(data);
    } catch (error) {
      console.error("Error in fetchUserProfile:", error);
    }
  };

  const fetchGameHistory = async () => {
    if (!user || !userProfile) return;

    try {
      setLoadingData(true);

      // Fetch game sessions with participant data from JSONB (filtered by application)
      const { data: sessionsData, error: sessionsError } = await supabase
        .from("game_sessions")
        .select(
          `
            id,
            quiz_id,
            started_at,
            ended_at,
            status,
            participants,
            application,
            quiz:quizzes (
              id,
              title,
              category
            )
          `
        )
        .eq("application", applicationFilters.application)
        .not("started_at", "is", null)
        .not("ended_at", "is", null);

      if (sessionsError) throw sessionsError;

      // Transform data: extract sessions where user participated
      const normalizedPlayerData: any[] = [];

      (sessionsData || []).forEach((session: any) => {
        const participants = session.participants || [];

        // Find current user in participants JSONB using profile id (XID)
        const userParticipant = participants.find(
          (p: any) => p.user_id === userProfile.id
        );

        if (userParticipant) {
          const quiz = Array.isArray(session.quiz)
            ? session.quiz[0]
            : session.quiz;

          // Gunakan started_at dari game_sessions sebagai sumber utama tanggal
          const dateToUse = session.started_at || userParticipant.joined_at;

          normalizedPlayerData.push({
            id: userParticipant.id,
            session_id: session.id,
            score: userParticipant.score || 0,
            joined_at: dateToUse,
            type: "player" as const,
            game_sessions: {
              id: session.id,
              quiz_id: session.quiz_id,
              started_at: session.started_at,
              ended_at: session.ended_at,
              status: session.status,
              quizzes: {
                id: quiz?.id || "",
                title: quiz?.title || "Unknown Quiz",
                category: quiz?.category || "general",
              },
            },
          });
        }
      });

      // Sort by date dengan validasi
      const allHistory = normalizedPlayerData.sort((a, b) => {
        const dateA = new Date(a.joined_at!);
        const dateB = new Date(b.joined_at!);
        
        // Handle invalid dates
        const timeA = isNaN(dateA.getTime()) ? 0 : dateA.getTime();
        const timeB = isNaN(dateB.getTime()) ? 0 : dateB.getTime();
        
        return timeB - timeA;
      });

      setGameHistory(allHistory);
      calculateStats(allHistory);
      generatePerformanceData(allHistory);
      generatePeriodData(allHistory);
      generateCategoryProgress(allHistory);
      checkAchievements(allHistory);
    } catch (error) {
      console.error("Error fetching game history:", error);
      toast({
        title: "Error",
        description: "Failed to load evaluation data",
        variant: "destructive",
      });
    } finally {
      setLoadingData(false);
    }
  };

  const calculateStats = (history: GameHistoryEntry[]) => {
    if (history.length === 0) {
      setStats({
        totalQuizzes: 0,
        averageScore: 0,
        successRate: 0,
        averageTime: 0,
      });
      return;
    }

    const playerHistory = history.filter((h) => h.type === "player");
    const totalQuizzes = playerHistory.length;
    const totalScore = playerHistory.reduce(
      (sum, h) => sum + (h.score || 0),
      0
    );
    const averageScore = totalScore / totalQuizzes;
    const successfulQuizzes = playerHistory.filter(
      (h) => (h.score || 0) >= 60
    ).length;
    const successRate = (successfulQuizzes / totalQuizzes) * 100;

    // Calculate average time (mock data for now)
    const averageTime = 480; // 8 minutes average

    setStats({
      totalQuizzes,
      averageScore: Math.round(averageScore),
      successRate: Math.round(successRate),
      averageTime,
    });
  };

  const generatePerformanceData = (history: GameHistoryEntry[]) => {
    const playerHistory = history.filter((h) => h.type === "player");

    if (playerHistory.length === 0) {
      setPerformanceData([]);
      return;
    }

    // Group by date and calculate average scores
    const dateGroups: { [key: string]: { scores: number[]; count: number } } =
      {};

    playerHistory.forEach((entry) => {
      // Validasi tanggal sebelum diproses
      const date = new Date(entry.joined_at!);
      if (isNaN(date.getTime())) {
        console.warn("Invalid date found:", entry.joined_at);
        return; // Skip entry dengan tanggal invalid
      }
      
      const dateKey = date.toLocaleDateString("id-ID");
      if (!dateGroups[dateKey]) {
        dateGroups[dateKey] = { scores: [], count: 0 };
      }
      dateGroups[dateKey].scores.push(entry.score || 0);
      dateGroups[dateKey].count++;
    });

    // Get last 10 days with data
    const sortedDates = Object.keys(dateGroups)
      .sort((a, b) => {
        const dateA = new Date(a.split("/").reverse().join("-"));
        const dateB = new Date(b.split("/").reverse().join("-"));
        return dateB.getTime() - dateA.getTime();
      })
      .slice(0, 10)
      .reverse();

    const data = sortedDates.map((dateKey) => {
      const group = dateGroups[dateKey];
      const averageScore = Math.round(
        group.scores.reduce((a, b) => a + b, 0) / group.scores.length
      );

      return {
        quiz: dateKey,
        score: averageScore,
        date: dateKey,
        quizCount: group.count,
        totalScore: group.scores.reduce((a, b) => a + b, 0),
      };
    });

    setPerformanceData(data);
  };

  const generatePeriodData = React.useCallback(
    (history: GameHistoryEntry[]) => {
      const playerHistory = history.filter((h) => h.type === "player");

      const now = new Date();
      let startDate: Date;
      let dateRange: Date[] = [];

      // Determine date range based on period
      if (periodRange === "week") {
        startDate = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000); // 7 days including today
      } else if (periodRange === "month") {
        startDate = new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000); // 30 days including today
      } else if (periodRange === "year") {
        startDate = new Date(now.getTime() - 364 * 24 * 60 * 60 * 1000); // 365 days including today
      } else {
        // For "all", use the earliest date from history
        if (playerHistory.length === 0) {
          setPeriodData([]);
          return;
        }
        
        // Filter tanggal yang valid dulu
        const validDates = playerHistory
          .map((h) => new Date(h.joined_at!))
          .filter((date) => !isNaN(date.getTime()));
        
        if (validDates.length === 0) {
          setPeriodData([]);
          return;
        }
        
        const earliestDate = new Date(
          Math.min(...validDates.map((d) => d.getTime()))
        );
        startDate = earliestDate;
      }

      // Generate all dates in the range
      const currentDate = new Date(startDate);
      while (currentDate <= now) {
        dateRange.push(new Date(currentDate));
        currentDate.setDate(currentDate.getDate() + 1);
      }

      // Group history by date
      const dateGroups: { [key: string]: { scores: number[]; count: number } } =
        {};

      playerHistory.forEach((entry) => {
        // Validasi tanggal sebelum diproses
        const entryDate = new Date(entry.joined_at!);
        if (isNaN(entryDate.getTime())) {
          console.warn("Invalid date found in period data:", entry.joined_at);
          return; // Skip entry dengan tanggal invalid
        }
        
        const dateKey = entryDate.toLocaleDateString("id-ID");

        if (!dateGroups[dateKey]) {
          dateGroups[dateKey] = { scores: [], count: 0 };
        }
        dateGroups[dateKey].scores.push(entry.score || 0);
        dateGroups[dateKey].count++;
      });

      // Create chart data for each date in range
      const chartData = dateRange.map((date) => {
        const dateKey = date.toLocaleDateString("id-ID");
        const group = dateGroups[dateKey];

        if (group) {
          const averageScore = Math.round(
            group.scores.reduce((a, b) => a + b, 0) / group.scores.length
          );
          return {
            quiz: dateKey,
            score: averageScore,
            date: dateKey,
            quizCount: group.count,
            totalScore: group.scores.reduce((a, b) => a + b, 0),
          };
        } else {
          // No quiz on this date
          return {
            quiz: dateKey,
            score: 0,
            date: dateKey,
            quizCount: 0,
            totalScore: 0,
          };
        }
      });

      setPeriodData(chartData);
    },
    [periodRange]
  );

  const generateCategoryProgress = (history: GameHistoryEntry[]) => {
    const playerHistory = history.filter((h) => h.type === "player");
    const categoryStats: {
      [key: string]: { total: number; scores: number[] };
    } = {};

    playerHistory.forEach((entry) => {
      const category = entry.game_sessions.quizzes.category || "general";
      if (!categoryStats[category]) {
        categoryStats[category] = { total: 0, scores: [] };
      }
      categoryStats[category].total++;
      categoryStats[category].scores.push(entry.score || 0);
    });

    const progressData = categories.map((cat) => {
      const stats = categoryStats[cat.value];
      if (!stats) {
        return {
          category: cat.label,
          value: cat.value,
          progress: 0,
          averageScore: 0,
          totalQuizzes: 0,
          color: cat.color,
          icon: cat.icon,
        };
      }

      const averageScore =
        stats.scores.reduce((a, b) => a + b, 0) / stats.scores.length;
      const progress = Math.min((averageScore / 100) * 100, 100);

      return {
        category: cat.label,
        value: cat.value,
        progress: Math.round(progress),
        averageScore: Math.round(averageScore),
        totalQuizzes: stats.total,
        color: cat.color,
        icon: cat.icon,
      };
    });

    setCategoryProgress(progressData);
  };

  const checkAchievements = (history: GameHistoryEntry[]) => {
    const playerHistory = history.filter((h) => h.type === "player");
    const earned: string[] = [];

    // First Steps
    if (playerHistory.length >= 1) {
      earned.push("first_quiz");
    }

    // Quiz Master
    if (playerHistory.length >= 10) {
      earned.push("quiz_master");
    }

    // High Scorer
    const hasHighScore = playerHistory.some((h) => (h.score || 0) >= 90);
    if (hasHighScore) {
      earned.push("high_scorer");
    }

    // Perfect Score
    const hasPerfectScore = playerHistory.some((h) => (h.score || 0) === 100);
    if (hasPerfectScore) {
      earned.push("perfect_score");
    }

    // Speed Demon (mock - we don't have time data)
    if (playerHistory.length >= 5) {
      earned.push("speed_demon");
    }

    // Streak Master (mock - consecutive games)
    if (playerHistory.length >= 5) {
      earned.push("streak_master");
    }

    setEarnedAchievements(earned);
  };

  // Effect to regenerate period data when period range changes
  useEffect(() => {
    if (gameHistory.length > 0) {
      generatePeriodData(gameHistory);
    }
  }, [periodRange, gameHistory, generatePeriodData]);

  // Show minimal loading only during auth check to prevent redirect flash
  if (loading) {
    return null; // Let the page loading skeleton handle this
  }

  if (!user) {
    redirect("/");
  }

  const displayName =
    userProfile?.username ||
    user.email?.split("@")[0] ||
    getTranslated("common.user", "User");

  return (
    <DashboardLayout>
      <div className="mx-2 sm:mx-8 px-3 py-4">
        <motion.div
          className="space-y-6"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          {/* Header Evaluasi - Simple Title */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3 }}
            className="mb-2"
          >
            <h1 className="text-4xl font-bold bg-clip-text">
              Evaluasi
            </h1>
          </motion.div>

          {/* Statistik Ringkasan */}
          <motion.div
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.2 }}
          >
            {/* Total Quiz Dikerjakan */}
            <motion.div
              whileHover={{ scale: 1.02, y: -2 }}
              transition={{ duration: 0.2 }}
            >
              <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200 shadow-lg hover:shadow-xl transition-all duration-300 overflow-hidden relative">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between relative z-10">
                    <div className="flex-1">
                      <p className="text-sm font-medium text-blue-600">
                        Total Quiz Dikerjakan
                      </p>
                      {loadingData ? (
                        <Skeleton className="h-9 w-16 mt-1 bg-blue-200/50" />
                      ) : (
                        <p className="text-3xl font-bold text-blue-700">
                          {stats.totalQuizzes}
                        </p>
                      )}
                    </div>
                    <div className="h-12 w-12 bg-blue-500 rounded-xl flex items-center justify-center">
                      <BookOpen className="h-6 w-6 text-white" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            {/* Rata-rata Skor */}
            <motion.div
              whileHover={{ scale: 1.02, y: -2 }}
              transition={{ duration: 0.2 }}
            >
              <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200 shadow-lg hover:shadow-xl transition-all duration-300 overflow-hidden relative">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between relative z-10">
                    <div className="flex-1">
                      <p className="text-sm font-medium text-green-600">
                        Rata-rata Skor
                      </p>
                      {loadingData ? (
                        <Skeleton className="h-9 w-16 mt-1 bg-green-200/50" />
                      ) : (
                        <p className="text-3xl font-bold text-green-700">
                          {stats.averageScore}
                        </p>
                      )}
                    </div>
                    <div className="h-12 w-12 bg-green-500 rounded-xl flex items-center justify-center">
                      <Target className="h-6 w-6 text-white" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            {/* Tingkat Keberhasilan */}
            <motion.div
              whileHover={{ scale: 1.02, y: -2 }}
              transition={{ duration: 0.2 }}
            >
              <Card className="bg-gradient-to-br from-purple-50 to-purple-100 border-purple-200 shadow-lg hover:shadow-xl transition-all duration-300 overflow-hidden relative">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between relative z-10">
                    <div className="flex-1">
                      <p className="text-sm font-medium text-purple-600">
                        Tingkat Keberhasilan
                      </p>
                      {loadingData ? (
                        <Skeleton className="h-9 w-20 mt-1 bg-purple-200/50" />
                      ) : (
                        <p className="text-3xl font-bold text-purple-700">
                          {stats.successRate}%
                        </p>
                      )}
                    </div>
                    <div className="h-12 w-12 bg-purple-500 rounded-xl flex items-center justify-center">
                      <TrendingUp className="h-6 w-6 text-white" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            {/* Waktu Rata-rata */}
            <motion.div
              whileHover={{ scale: 1.02, y: -2 }}
              transition={{ duration: 0.2 }}
            >
              <Card className="bg-gradient-to-br from-orange-50 to-orange-100 border-orange-200 shadow-lg hover:shadow-xl transition-all duration-300 overflow-hidden relative">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between relative z-10">
                    <div className="flex-1">
                      <p className="text-sm font-medium text-orange-600">
                        Waktu Rata-rata
                      </p>
                      {loadingData ? (
                        <Skeleton className="h-9 w-20 mt-1 bg-orange-200/50" />
                      ) : (
                        <p className="text-3xl font-bold text-orange-700">
                          {Math.floor(stats.averageTime / 60)}m
                        </p>
                      )}
                    </div>
                    <div className="h-12 w-12 bg-orange-500 rounded-xl flex items-center justify-center">
                      <Clock className="h-6 w-6 text-white" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </motion.div>

          {/* Grafik Performa */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.3 }}
          >
            <Card className="bg-white shadow-lg border border-gray-100 rounded-2xl">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Activity className="h-5 w-5 text-blue-600" />
                      Grafik Performa
                    </CardTitle>
                  </div>
                  <div className="flex items-center gap-3">
                    <Select
                      value={chartType}
                      onValueChange={(value: "quiz" | "period") =>
                        setChartType(value)
                      }
                    >
                      <SelectTrigger className="w-36">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="quiz">
                          <div className="flex items-center gap-2 whitespace-nowrap">
                            <BarChart3 className="h-4 w-4 flex-shrink-0" />
                            <span>Per Quiz</span>
                          </div>
                        </SelectItem>
                        <SelectItem value="period">
                          <div className="flex items-center gap-2 whitespace-nowrap">
                            <Calendar className="h-4 w-4 flex-shrink-0" />
                            <span>Per Periode</span>
                          </div>
                        </SelectItem>
                      </SelectContent>
                    </Select>

                    {chartType === "period" && (
                      <Select
                        value={periodRange}
                        onValueChange={(
                          value: "week" | "month" | "year" | "all"
                        ) => setPeriodRange(value)}
                      >
                        <SelectTrigger className="w-32">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="week">1 Minggu</SelectItem>
                          <SelectItem value="month">1 Bulan</SelectItem>
                          <SelectItem value="year">1 Tahun</SelectItem>
                          <SelectItem value="all">Semua</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="relative">
                {/* Gaming Background Pattern */}
                <div className="absolute inset-0 opacity-[0.03] pointer-events-none">
                  <div className="absolute inset-0" style={{
                    backgroundImage: 'radial-gradient(circle at 2px 2px, rgb(59, 130, 246) 1px, transparent 0)',
                    backgroundSize: '24px 24px'
                  }}></div>
                </div>

                {loadingData ? (
                  <div className="space-y-4">
                    <Skeleton className="h-[400px] w-full rounded-xl" />
                  </div>
                ) : (
                    chartType === "quiz"
                      ? performanceData.length === 0
                      : periodData.length === 0
                  ) ? (
                  <div className="h-[400px] flex items-center justify-center relative">
                    <div className="text-center">
                      <motion.div 
                        className="bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 rounded-2xl p-8 mx-auto w-28 h-28 flex items-center justify-center mb-6 relative"
                        style={{
                          boxShadow: '0 20px 60px -10px rgba(59, 130, 246, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.2)'
                        }}
                        animate={{
                          y: [0, -10, 0],
                        }}
                        transition={{
                          duration: 2,
                          repeat: Infinity,
                          ease: "easeInOut"
                        }}
                      >
                        <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent rounded-2xl"></div>
                        <BarChart3 className="h-14 w-14 text-white drop-shadow-lg relative z-10" />
                      </motion.div>
                      <p className="text-xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent mb-2">
                        Belum ada data performa
                      </p>
                      <p className="text-sm text-gray-500">
                        Mulai bermain quiz untuk melihat grafik performa Anda
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 relative">
                    {/* 3D Background layers */}
                    <div className="absolute inset-0 bg-gradient-to-br from-blue-50/50 via-purple-50/30 to-pink-50/50 rounded-2xl -z-10"></div>
                    <div className="absolute inset-0 bg-gradient-to-tl from-blue-100/30 via-transparent to-purple-100/30 rounded-2xl -z-10"></div>
                    
                    <ResponsiveContainer width="100%" height={400}>
                      <LineChart
                        data={chartType === "quiz" ? performanceData : periodData}
                        margin={{ top: 20, right: 20, left: 10, bottom: 20 }}
                      >
                        <defs>
                          {/* Multi-color gradient untuk gaming vibe */}
                          <linearGradient id="colorScore3D" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#3B82F6" stopOpacity={0.4}/>
                            <stop offset="50%" stopColor="#8B5CF6" stopOpacity={0.3}/>
                            <stop offset="100%" stopColor="#EC4899" stopOpacity={0.1}/>
                          </linearGradient>
                          
                          {/* Gradient untuk line */}
                          <linearGradient id="lineGradient" x1="0" y1="0" x2="1" y2="0">
                            <stop offset="0%" stopColor="#3B82F6"/>
                            <stop offset="50%" stopColor="#8B5CF6"/>
                            <stop offset="100%" stopColor="#EC4899"/>
                          </linearGradient>

                          {/* Shadow filter untuk efek 3D */}
                          <filter id="shadow3D" x="-50%" y="-50%" width="200%" height="200%">
                            <feGaussianBlur in="SourceAlpha" stdDeviation="3"/>
                            <feOffset dx="0" dy="4" result="offsetblur"/>
                            <feComponentTransfer>
                              <feFuncA type="linear" slope="0.3"/>
                            </feComponentTransfer>
                            <feMerge> 
                              <feMergeNode/>
                              <feMergeNode in="SourceGraphic"/> 
                            </feMerge>
                          </filter>

                          {/* Glow effect */}
                          <filter id="glow">
                            <feGaussianBlur stdDeviation="4" result="coloredBlur"/>
                            <feMerge>
                              <feMergeNode in="coloredBlur"/>
                              <feMergeNode in="SourceGraphic"/>
                            </feMerge>
                          </filter>
                        </defs>
                        
                        <CartesianGrid 
                          strokeDasharray="5 5" 
                          stroke="url(#lineGradient)" 
                          strokeOpacity={0.15}
                          vertical={true}
                          strokeWidth={1.5}
                        />
                        
                        <XAxis 
                          dataKey="quiz" 
                          stroke="#6366F1"
                          strokeWidth={2}
                          style={{
                            fontSize: '13px',
                            fontFamily: 'inherit',
                            fontWeight: 600,
                          }}
                          tick={{ fill: '#4F46E5' }}
                          tickLine={{ stroke: '#8B5CF6', strokeWidth: 2 }}
                          axisLine={{ stroke: '#8B5CF6', strokeWidth: 2 }}
                        />
                        
                        <YAxis 
                          domain={[0, 100]} 
                          stroke="#6366F1"
                          strokeWidth={2}
                          style={{
                            fontSize: '13px',
                            fontFamily: 'inherit',
                            fontWeight: 600,
                          }}
                          tick={{ fill: '#4F46E5' }}
                          tickLine={{ stroke: '#8B5CF6', strokeWidth: 2 }}
                          axisLine={{ stroke: '#8B5CF6', strokeWidth: 2 }}
                          label={{ 
                            value: 'SKOR', 
                            angle: -90, 
                            position: 'insideLeft',
                            style: { 
                              fill: '#4F46E5', 
                              fontSize: '14px',
                              fontWeight: 'bold',
                              textShadow: '0 2px 4px rgba(0,0,0,0.1)'
                            }
                          }}
                        />
                        
                        <Tooltip
                          formatter={(value, name, props) => {
                            const currentData =
                              chartType === "quiz"
                                ? performanceData.find(
                                    (d) => d.quiz === props.payload?.quiz
                                  )
                                : periodData.find(
                                    (d) => d.quiz === props.payload?.quiz
                                  );

                            if (currentData && currentData.quizCount > 0) {
                              return [
                                `🎯 ${value} (${currentData.quizCount} quiz)`,
                                "⭐ Rata-rata Skor",
                              ];
                            } else if (
                              currentData &&
                              currentData.quizCount === 0
                            ) {
                              return ["❌ Tidak ada aktivitas", ""];
                            }
                            return [`🎯 ${value}`, "Skor"];
                          }}
                          labelFormatter={(label) => {
                            return `📅 ${label}`;
                          }}
                          contentStyle={{
                            background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.95) 0%, rgba(139, 92, 246, 0.95) 100%)',
                            border: '2px solid rgba(255, 255, 255, 0.3)',
                            borderRadius: '16px',
                            boxShadow: '0 20px 60px -10px rgba(59, 130, 246, 0.6), inset 0 1px 0 rgba(255, 255, 255, 0.2), 0 0 0 1px rgba(139, 92, 246, 0.5)',
                            padding: '16px 20px',
                            backdropFilter: 'blur(10px)',
                          }}
                          labelStyle={{
                            color: "#FFFFFF",
                            fontWeight: 700,
                            marginBottom: "8px",
                            fontSize: '14px',
                            textShadow: '0 2px 4px rgba(0,0,0,0.3)',
                          }}
                          itemStyle={{
                            color: "#FFFFFF",
                            fontWeight: 600,
                            fontSize: '13px',
                            textShadow: '0 1px 2px rgba(0,0,0,0.2)',
                          }}
                          cursor={{ 
                            stroke: 'url(#lineGradient)', 
                            strokeWidth: 2, 
                            strokeDasharray: '5 5',
                            filter: 'url(#glow)'
                          }}
                        />
                        
                        <Line
                          type="monotone"
                          dataKey="score"
                          stroke="url(#lineGradient)"
                          strokeWidth={4}
                          dot={{ 
                            fill: "#FFFFFF",
                            stroke: "url(#lineGradient)",
                            strokeWidth: 3, 
                            r: 6,
                            filter: "url(#shadow3D)",
                          }}
                          activeDot={{
                            r: 10,
                            fill: "#FFFFFF",
                            stroke: "url(#lineGradient)",
                            strokeWidth: 4,
                            filter: "url(#glow)",
                            style: {
                              cursor: 'pointer',
                            }
                          }}
                          fill="url(#colorScore3D)"
                          filter="url(#shadow3D)"
                        />
                      </LineChart>
                    </ResponsiveContainer>

                    {/* Gaming decorative elements */}
                    <div className="absolute top-4 right-4 flex gap-2">
                      <div className="w-3 h-3 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 shadow-lg shadow-blue-500/50 animate-pulse"></div>
                      <div className="w-3 h-3 rounded-full bg-gradient-to-br from-purple-400 to-purple-600 shadow-lg shadow-purple-500/50 animate-pulse" style={{ animationDelay: '0.2s' }}></div>
                      <div className="w-3 h-3 rounded-full bg-gradient-to-br from-pink-400 to-pink-600 shadow-lg shadow-pink-500/50 animate-pulse" style={{ animationDelay: '0.4s' }}></div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>

          {/* Progress per Kategori */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.4 }}
          >
            <Card className="bg-white shadow-lg border border-gray-100 rounded-2xl">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <PieChart className="h-5 w-5 text-green-600" />
                  Progress per Kategori
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {categoryProgress.map((category) => (
                    <div
                      key={category.value}
                      className="p-4 rounded-xl bg-gray-50 hover:bg-gray-100 transition-colors"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          {category.icon}
                          <span className="font-medium text-gray-900">
                            {category.category}
                          </span>
                        </div>
                        <div className="text-sm text-gray-600">
                          {category.totalQuizzes} quiz
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <Progress
                          value={category.progress}
                          className="flex-1"
                          style={{ "--progress-color": category.color } as any}
                        />
                        <span className="text-sm font-semibold text-gray-700 min-w-[3rem]">
                          {category.averageScore}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Achievements */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.5 }}
          >
            <Card className="bg-white shadow-lg border border-gray-100 rounded-2xl">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Award className="h-5 w-5 text-yellow-600" />
                  Pencapaian & Badge
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {achievements.map((achievement) => {
                    const isEarned = earnedAchievements.includes(
                      achievement.id
                    );
                    return (
                      <motion.div
                        key={achievement.id}
                        className={`p-4 rounded-xl border-2 transition-all duration-300 ${
                          isEarned
                            ? `${achievement.color} border-current shadow-lg`
                            : "bg-gray-50 border-gray-200 opacity-60"
                        }`}
                        whileHover={isEarned ? { scale: 1.05 } : {}}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`p-3 rounded-full ${
                              isEarned ? "bg-white/20" : "bg-gray-200"
                            }`}
                          >
                            {achievement.icon}
                          </div>
                          <div className="flex-1">
                            <h3 className="font-semibold text-sm">
                              {achievement.title}
                            </h3>
                            <p className="text-xs opacity-80">
                              {achievement.description}
                            </p>
                          </div>
                          {isEarned && (
                            <CheckCircle className="h-5 w-5 text-current" />
                          )}
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </motion.div>
      </div>
    </DashboardLayout>
  );
}

export default function EvaluationPage() {
  return <EvaluationContent />;
}

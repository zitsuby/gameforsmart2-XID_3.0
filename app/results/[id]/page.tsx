"use client";

import { use, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { QuestionImageTooltip } from "@/components/ui/question-image-tooltip";
import { AnswerTooltip } from "@/components/ui/answer-tooltip";
import { supabase } from "@/lib/supabase";
import { formatScore } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { toast } from "sonner";
import {
  getAllResponses,
  getParticipantResponses,
  isOptimizedStructure,
  type ResponsesData,
} from "@/lib/responses-utils";
import {
  Trophy,
  Medal,
  Award,
  Users,
  Target,
  Clock,
  TrendingUp,
  Download,
  Share2,
  Home,
  BarChart3,
  CheckCircle,
  XCircle,
  HelpCircle,
  LayoutDashboard,
  Crown,
  Play,
  Slack,
  BookMarked,
  BookText,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { GamePageWithLoading } from "@/components/ui/page-with-loading";
import { useResultsLanguage } from "@/hooks/use-results-language";
import { motion } from "framer-motion";
import { Skeleton } from "@/components/ui/skeleton";

interface GameSession {
  id: string;
  quiz_id: string;
  host_id: string;
  // game_pin: string;
  status: string;
  started_at: string;
  ended_at: string | null;
  question_limit?: string;
  quiz_detail: {
    title: string;
    description: string | null;
    category: string;
    language: string;
    image: string | null;
    creator_username: string;
    creator_avatar: string | null;
  };
}

interface Participant {
  id: string;
  nickname: string;
  score: number;
  started?: string | null; // Changed from joined_at to started
  ended?: string | null; // Added ended field
  user_id: string | null;
  profiles?:
    | {
        avatar_url: string | null;
      }
    | Array<{
        avatar_url: string | null;
      }>
    | null;
  total_completion_time?: number | null; // Total time in seconds from started to ended
  rank?: number; // Tambahkan field untuk peringkat
  total_answered?: number; // Tambahkan field untuk jumlah soal yang sudah dikerjakan
}

// Interface untuk hasil dari RPC get_game_leaderboard
interface LeaderboardEntry {
  participant_id: string;
  nickname: string;
  score: number;
  rank: number;
  user_id?: string | null;
  avatar_url?: string | null;
  total_completion_time?: number | null; // in seconds
}

// QuestionStats interface moved to question-stats page

interface PersonalStats {
  total_questions: number;
  total_available_questions?: number; // Jumlah total soal yang tersedia
  correct_answers: number;
  total_points: number;
  total_time_spent: number; // Total time in seconds from started to ended
  rank: number;
  total_participants: number;
  // question_details removed - now handled in separate answer-details page
}

function ResultsPageContent({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const { t } = useResultsLanguage();

  const participantId = searchParams.get("participant");

  const [gameSession, setGameSession] = useState<GameSession | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  // questionStats state removed - now handled in separate question-stats page
  const [personalStats, setPersonalStats] = useState<PersonalStats | null>(
    null
  );
  const [isHost, setIsHost] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [totalQuestionsForHost, setTotalQuestionsForHost] = useState<
    number | null
  >(null);

  // useEffect(() => {
  //   if (
  //     gameSession &&
  //     participants.length > 0 &&
  //     user?.id &&
  //     gameSession.quiz_id
  //   ) {
  //     fetchPersonalStats(user.id, participants, gameSession.quiz_id);
  //   }
  // }, [gameSession, participants, user]);

  // useEffect(() => {
  //   if (
  //     gameSession &&
  //     participants.length > 0 &&
  //     user?.id &&
  //     gameSession.quiz_id
  //   ) {
  //     console.log("User ID:", user.id);
  //     console.log("Participants:", participants);
  //     fetchPersonalStats(user.id, participants, gameSession.quiz_id);
  //   } else {
  //     console.log("⛔ Belum siap: ", {
  //       gameSession,
  //       participantsLength: participants.length,
  //       userId: user?.id,
  //     });
  //   }
  // }, [gameSession, participants, user]);

  // Helper function to get quiz title
  const getQuizTitle = () => {
    if (!gameSession) return "Unknown Quiz";
    return gameSession.quiz_detail?.title || "Unknown Quiz";
  };

  useEffect(() => {
    fetchResults();
  }, [resolvedParams.id, user, participantId]);

  // Tambahkan useEffect untuk log personalStats
  useEffect(() => {
    if (personalStats) {
      console.log("PersonalStats updated:", {
        rank: personalStats.rank,
        total: personalStats.total_participants,
        score: personalStats.total_points,
      });
    }
  }, [personalStats]);

  const fetchResults = async () => {
    try {
      // Fetching results for session
      // Loading user and participant data

      const { data: session, error: sessionError } = await supabase
        .from("game_sessions")
        .select(
          `
          id,
          quiz_id,
          host_id,
          status,
          started_at,
          ended_at,
          question_limit,
          quiz_detail
        `
        )
        .eq("id", resolvedParams.id)
        .single();

      if (sessionError) {
        console.error("Error fetching session:", sessionError);
        throw new Error("Game session tidak ditemukan");
      }

      console.log("Game session:", session);

      // Set game session with fallback for quiz_detail
      setGameSession({
        ...session,
        quiz_detail: session.quiz_detail || {
          title: "Unknown Quiz",
          description: null,
          category: "general",
          language: "id",
          image: null,
          creator_username: "Unknown",
          creator_avatar: null,
        },
      } as GameSession);

      // Check if user is host by comparing XID (session.host_id) with user's profile XID
      let userIsHost = false;
      if (user) {
        try {
          const { data: profileData, error: profileError } = await supabase
            .from("profiles")
            .select("id")
            .eq("auth_user_id", user.id)
            .single();

          if (!profileError && profileData?.id) {
            userIsHost = session.host_id === profileData.id;
            console.log("🔍 Host check:", {
              sessionHostId: session.host_id,
              userProfileId: profileData.id,
              isHost: userIsHost,
            });
          } else {
            console.error(
              "❌ Could not fetch user profile for host check:",
              profileError
            );
          }
        } catch (error) {
          console.error("❌ Error checking host status:", error);
        }
      }
      setIsHost(userIsHost);

      // If user is host and question_limit is "all", fetch total questions from quiz
      if (userIsHost && session.question_limit === "all") {
        try {
          const { data: quizData, error: quizError } = await supabase
            .from("quizzes")
            .select("questions")
            .eq("id", session.quiz_id)
            .single();

          if (!quizError && quizData?.questions) {
            const questionCount = quizData.questions.length;
            setTotalQuestionsForHost(questionCount);
            console.log(`Host: Total questions in quiz: ${questionCount}`);
          }
        } catch (error) {
          console.error("Error fetching quiz questions for host:", error);
        }
      } else if (userIsHost && session.question_limit !== "all") {
        // If specific limit, use that number
        const limitNum = parseInt(session.question_limit);
        if (!isNaN(limitNum)) {
          setTotalQuestionsForHost(limitNum);
        }
      }

      let participantsData: Participant[] = [];
      let leaderboardEntries: LeaderboardEntry[] = [];

      // Try using optimized get_game_leaderboard function first
      try {
        const { data: leaderboardData, error: leaderboardError } =
          await supabase.rpc("get_game_leaderboard", {
            p_session_id: resolvedParams.id,
          });

        if (leaderboardError) {
          // Error fetching game leaderboard, using fallback method

          // Fallback ke cara lama jika fungsi RPC tidak tersedia
          const { data: sessionData, error: participantsError } = await supabase
            .from("game_sessions")
            .select("participants")
            .eq("id", resolvedParams.id)
            .single();

          const fallbackData = (sessionData?.participants || []).sort(
            (a: any, b: any) => (b.score || 0) - (a.score || 0)
          );

          if (participantsError) {
            // Error fetching participants
            throw new Error("Gagal memuat data peserta");
          }

          // Pastikan nilai score tidak null/undefined dan tambahkan total_answered
          const { data: responsesSessionData } = await supabase
            .from("game_sessions")
            .select("responses")
            .eq("id", resolvedParams.id)
            .single();

          // Fetch profile data for each participant and process data
          const processedData = await Promise.all(
            (fallbackData || []).map(async (participant: any) => {
              // Ambil jumlah soal yang sudah dikerjakan oleh peserta dari JSONB
              const participantResponses = getParticipantResponses(
                responsesSessionData?.responses || [],
                participant.id,
                resolvedParams.id
              );
              const totalAnswered = participantResponses.length;

              // Calculate total completion time from participants data
              let totalCompletionTime = null;
              if (participant.started && participant.ended) {
                try {
                  const startTime = new Date(participant.started).getTime();
                  const endTime = new Date(participant.ended).getTime();
                  totalCompletionTime = Math.round(
                    (endTime - startTime) / 1000
                  ); // in seconds
                } catch (error) {
                  console.error("Error calculating completion time:", error);
                }
              }

              // Fetch profile data if user_id is available
              let profileData = null;
              if (participant.user_id) {
                try {
                  const { data: profile, error: profileError } = await supabase
                    .from("profiles")
                    .select("avatar_url, country")
                    .eq("id", participant.user_id)
                    .single();

                  if (!profileError && profile) {
                    profileData = profile;
                    console.log(
                      `✅ [RESULTS-FALLBACK] Profile fetched for ${participant.nickname}:`,
                      profile
                    );
                  }
                } catch (err) {
                  console.warn(
                    `Could not fetch profile for participant ${participant.nickname}:`,
                    err
                  );
                }
              }

              return {
                ...participant,
                score: participant.score || 0,
                total_answered: totalAnswered,
                total_completion_time: totalCompletionTime,
                profiles: profileData, // Add profile data
              };
            })
          );

          participantsData = processedData as Participant[];
        } else {
          // Simpan data leaderboard asli untuk digunakan nanti
          leaderboardEntries = leaderboardData;
          console.log("Leaderboard entries with rank:", leaderboardEntries);

          // Get responses from game_sessions JSONB for response count calculation
          const { data: gameSessionData } = await supabase
            .from("game_sessions")
            .select("responses")
            .eq("id", resolvedParams.id)
            .single();

          const sessionResponses = gameSessionData?.responses || [];

          // Helper function to format time in minutes and seconds
          const formatTotalTime = (seconds: number): string => {
            if (!seconds || seconds <= 0) return "0m 0s";
            const minutes = Math.floor(seconds / 60);
            const remainingSeconds = seconds % 60;
            return `${minutes}m ${remainingSeconds}s`;
          };

          // Transform leaderboard data to match Participant interface and fetch profile data
          const transformedParticipants = await Promise.all(
            leaderboardData.map(async (entry: any) => {
              // Count total answered questions
              const participantResponses = getParticipantResponses(
                sessionResponses,
                entry.participant_id,
                resolvedParams.id
              );
              const totalAnswered = participantResponses.length;

              // Fetch full profile data if user_id is available
              let profileData = null;
              if (entry.user_id) {
                try {
                  const { data: profile, error: profileError } = await supabase
                    .from("profiles")
                    .select("avatar_url, country")
                    .eq("id", entry.user_id)
                    .single();

                  if (!profileError && profile) {
                    profileData = profile;
                    console.log(
                      `✅ [RESULTS] Profile fetched for ${entry.nickname}:`,
                      profile
                    );
                  }
                } catch (err) {
                  console.warn(
                    `Could not fetch profile for participant ${entry.nickname}:`,
                    err
                  );
                }
              }

              const score = entry.score || 0;
              const totalCompletionTime = entry.total_completion_time || null;

              return {
                id: entry.participant_id,
                nickname: entry.nickname,
                score: score,
                started: "", // When quiz session started
                ended: null, // When player finished
                user_id: entry.user_id,
                total_completion_time: totalCompletionTime, // Total completion time in seconds
                total_answered: totalAnswered,
                profiles: profileData, // Use fetched profile data
                rank: entry.rank, // Rank from leaderboard
              };
            })
          );

          console.log(
            "Leaderboard with total completion times:",
            transformedParticipants
          );
          participantsData = transformedParticipants;
        }

        console.log("Participants data:", participantsData);
        setParticipants(participantsData);
      } catch (error) {
        console.error("Error processing participants:", error);
        throw new Error("Gagal memproses data peserta");
      }

      // Question stats are now loaded in the separate question-stats page
      // No need to load here to improve performance

      if (participantId) {
        // Log untuk debugging
        console.log(
          "Participant data before fetchPersonalStats:",
          participantsData.find((p) => p.id === participantId)
        );

        await fetchPersonalStats(
          participantId,
          participantsData,
          session.quiz_id
        );
      }
    } catch (error: any) {
      console.error("Error fetching results:", error);
      setError(error.message || "Terjadi kesalahan saat memuat hasil");
    } finally {
      setLoading(false);
    }
  };

  // fetchQuestionStats function moved to question-stats page for better performance

  const fetchPersonalStats = async (
    participantId: string,
    allParticipants: Participant[],
    quizId: string
  ) => {
    try {
      // Cari participant dalam data leaderboard
      let participant = allParticipants.find((p) => p.id === participantId);
      if (!participant) {
        console.error(
          "Participant tidak ditemukan, mencoba mengambil data langsung dari database"
        );

        // Coba ambil data participant langsung dari game_sessions JSONB
        const { data: sessionData, error: directError } = await supabase
          .from("game_sessions")
          .select("participants")
          .eq("id", resolvedParams.id)
          .single();

        const directParticipant = (sessionData?.participants || []).find(
          (p: any) => p.id === participantId
        );

        if (directError || !directParticipant) {
          console.error(
            "Gagal mengambil data participant dari game session:",
            directError
          );
          throw new Error("Participant tidak ditemukan");
        }

        participant = {
          id: directParticipant.id,
          nickname: directParticipant.nickname,
          score: directParticipant.score || 0,
          started: directParticipant.started || "",
          ended: directParticipant.ended || null,
          user_id: directParticipant.user_id,
          rank: allParticipants.length + 1, // Default rank terakhir
        };
      }

      // Log untuk debugging
      console.log("Found participant in leaderboard:", {
        id: participant.id,
        nickname: participant.nickname,
        score: participant.score,
        rank: participant.rank,
      });

      // Get responses and current_questions from game_sessions JSONB
      const { data: sessionData, error: sessionError } = await supabase
        .from("game_sessions")
        .select("responses, quiz_id, current_questions")
        .eq("id", resolvedParams.id)
        .single();

      if (sessionError) throw sessionError;

      // Filter responses for this participant
      const responses = getParticipantResponses(
        sessionData?.responses || [],
        participantId,
        resolvedParams.id
      );

      // Try to get questions from current_questions first (for quiz snapshot)
      let allAvailableQuestions = sessionData?.current_questions || [];

      // If no current_questions, try to get from quiz table (for backward compatibility)
      if (allAvailableQuestions.length === 0 && sessionData.quiz_id) {
        console.log("No current_questions, trying to fetch from quiz table");
        const { data: quizData, error: questionsError } = await supabase
          .from("quizzes")
          .select("questions")
          .eq("id", sessionData.quiz_id)
          .single();

        if (!questionsError && quizData?.questions) {
          allAvailableQuestions = quizData.questions;
          console.log(
            `✅ Fetched ${allAvailableQuestions.length} questions from quiz table`
          );
        } else {
          console.warn(
            "⚠️ Could not fetch questions from quiz table (quiz might be deleted):",
            questionsError
          );
        }
      } else {
        console.log(
          `✅ Using ${allAvailableQuestions.length} questions from current_questions`
        );
      }

      // Tentukan jumlah soal yang aktif berdasarkan question_limit
      let totalAvailableQuestions = allAvailableQuestions.length;
      let totalQuestions = totalAvailableQuestions; // Default: semua soal

      // Jika ada question_limit, gunakan itu untuk menentukan jumlah soal aktif
      if (gameSession?.question_limit && gameSession.question_limit !== "all") {
        const limitNum = parseInt(gameSession.question_limit);
        if (
          !isNaN(limitNum) &&
          limitNum > 0 &&
          limitNum <= totalAvailableQuestions
        ) {
          totalQuestions = limitNum; // Jumlah soal yang benar-benar dimainkan
          console.log(
            `Question limit applied: ${limitNum} out of ${totalAvailableQuestions} total questions`
          );
        }
      }

      console.log(`Personal stats calculation:`, {
        totalAvailableQuestions,
        totalQuestions,
        questionLimit: gameSession?.question_limit,
      });

      // Calculate correct answers by matching with questions JSONB (support both old and new structure)
      const correctAnswers = responses.filter((response: any) => {
        const question = allAvailableQuestions.find(
          (q: any) => q.id === response.question_id
        );
        if (!question) return false;

        // Handle new optimized structure
        if (question.correct !== undefined) {
          return question.correct === response.answer_id;
        }

        // Fallback to old structure
        if (question.answers) {
          const answer = question.answers.find(
            (a: any) => a.id === response.answer_id
          );
          return answer?.is_correct;
        }

        return false;
      }).length;
      const totalPoints = participant.score || 0;

      // Calculate total completion time from participant's started and ended times
      let totalTimeSpent = 0;
      if (participant.started && participant.ended) {
        try {
          const startTime = new Date(participant.started).getTime();
          const endTime = new Date(participant.ended).getTime();
          totalTimeSpent = Math.round((endTime - startTime) / 1000); // in seconds
        } catch (error) {
          console.error("Error calculating total time spent:", error);
        }
      } else if (participant.total_completion_time) {
        // Use from leaderboard data if available
        totalTimeSpent = participant.total_completion_time;
      }

      // Gunakan rank dari participant jika tersedia, atau cari dari leaderboard
      let rank;

      // Jika participant memiliki rank dari leaderboard, gunakan itu
      if (participant.rank !== undefined) {
        rank = participant.rank;
        console.log("Using rank from leaderboard:", rank);
      } else {
        // Fallback ke cara lama jika tidak ada rank
        const participantsWithHigherScores = allParticipants.filter(
          (p) => (p.score || 0) > (participant.score || 0)
        );
        rank = participantsWithHigherScores.length + 1;
        console.log("Calculated rank fallback:", rank);
      }

      // Question details are now loaded in the separate answer-details page
      // Removing this heavy data fetching to improve main results page performance

      setPersonalStats({
        total_questions: totalQuestions,
        total_available_questions: totalAvailableQuestions,
        correct_answers: correctAnswers,
        total_points: totalPoints,
        total_time_spent: totalTimeSpent,
        rank,
        total_participants: allParticipants.length,
        // question_details removed - now loaded in separate answer-details page
      });

      console.log("Personal stats with rank:", {
        participantId,
        participantRank: participant.rank,
        calculatedRank: rank,
        participantScore: participant.score,
        allParticipants: allParticipants.map((p) => ({
          id: p.id,
          score: p.score,
          rank: p.rank,
        })),
      });
    } catch (error) {
      console.error("Error fetching personal stats:", error);
    }
  };

  const exportResults = async () => {
    if (!gameSession || !isHost) return;

    try {
      const csvContent = [
        ["Rank", "Nickname", "Score", "Joined At"],
        ...participants.map((p, index) => [
          index + 1,
          p.nickname,
          p.score,
          p.started ? new Date(p.started).toLocaleString("id-ID") : "-",
        ]),
      ]
        .map((row) => row.join(","))
        .join("\n");

      const blob = new Blob([csvContent], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${getQuizTitle()}_results.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Error exporting results:", error);
    }
  };

  const shareResults = async () => {
    if (!personalStats) return;

    const shareText = t("shareMessage", {
      rank: personalStats.rank?.toString() || "?",
      total: personalStats.total_participants.toString(),
      points: personalStats.total_points.toString(),
    });

    if (navigator.share) {
      try {
        await navigator.share({
          title: "GameforSmart Results",
          text: shareText,
          url: window.location.href,
        });
      } catch (error) {
        console.log("Error sharing:", error);
      }
    } else {
      try {
        await navigator.clipboard.writeText(shareText);
        alert(t("resultsCopied"));
      } catch (error) {
        console.error("Error copying to clipboard:", error);
      }
    }
  };

  // Show skeleton while loading
  if (loading) {
    return (
      <div className="min-h-screen bg-white">
        <div className="container mx-auto px-4 py-8 max-w-6xl">
          {/* Header Skeleton */}
          <div className="text-center mb-8 space-y-4">
            <Skeleton className="h-12 w-64 mx-auto" />
            <Skeleton className="h-6 w-48 mx-auto" />
          </div>

          {/* Podium Skeleton */}
          <Card className="mb-8">
            <CardHeader>
              <Skeleton className="h-8 w-40 mx-auto" />
            </CardHeader>
            <CardContent>
              <div className="flex justify-center items-end gap-4 mb-8">
                {/* 2nd Place */}
                <div className="text-center space-y-3">
                  <Skeleton className="w-20 h-20 rounded-full mx-auto" />
                  <Skeleton className="h-5 w-24" />
                  <Skeleton className="h-24 w-32 rounded-t-lg" />
                </div>
                {/* 1st Place */}
                <div className="text-center space-y-3">
                  <Skeleton className="w-24 h-24 rounded-full mx-auto" />
                  <Skeleton className="h-6 w-28" />
                  <Skeleton className="h-32 w-36 rounded-t-lg" />
                </div>
                {/* 3rd Place */}
                <div className="text-center space-y-3">
                  <Skeleton className="w-20 h-20 rounded-full mx-auto" />
                  <Skeleton className="h-5 w-24" />
                  <Skeleton className="h-20 w-32 rounded-t-lg" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Stats Cards Skeleton */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i}>
                <CardContent className="p-6 text-center space-y-3">
                  <Skeleton className="h-10 w-10 rounded-full mx-auto" />
                  <Skeleton className="h-8 w-16 mx-auto" />
                  <Skeleton className="h-4 w-24 mx-auto" />
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Leaderboard Skeleton */}
          <Card>
            <CardHeader>
              <Skeleton className="h-7 w-32" />
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="flex items-center gap-4 p-4 border rounded-lg">
                    <Skeleton className="h-8 w-8" />
                    <Skeleton className="h-12 w-12 rounded-full" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-5 w-40" />
                      <Skeleton className="h-4 w-24" />
                    </div>
                    <Skeleton className="h-6 w-20" />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <Card className="w-full max-w-md shadow-lg rounded-xl">
          <CardContent className="p-6 text-center">
            <XCircle className="w-16 h-16 text-red-500 mx-auto mb-4 animate-pulse" />
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              {t("error")}
            </h2>
            <p className="text-gray-600 mb-4">{error}</p>
            <Button
              onClick={() => router.push("/join")}
              className="bg-purple-600 hover:bg-purple-700"
            >
              {t("back")}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!gameSession) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <Card className="w-full max-w-md shadow-lg rounded-xl">
          <CardContent className="p-6 text-center">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              {t("resultsNotFound")}
            </h2>
            <p className="text-gray-600 mb-4">{t("gameSessionInvalid")}</p>
            <Button
              onClick={() => router.push("/join")}
              className="bg-purple-600 hover:bg-purple-700"
            >
              {t("back")}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const topThree = participants.slice(0, 3);

  // Helper function to truncate nickname based on screen size and conditions
  const truncateNickname = (nickname: string, isMobile: boolean = false) => {
    // For mobile (below sm), show only first name if there's a space
    if (isMobile && nickname.includes(" ")) {
      const firstName = nickname.split(" ")[0];
      return firstName.length > 8 ? firstName.slice(0, 8) + "..." : firstName;
    }

    // For desktop or mobile without spaces, apply 8-character limit
    return nickname.length > 8 ? nickname.slice(0, 8) + "..." : nickname;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 text-gray-900 relative overflow-hidden">
      {/* Background Decorative Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {/* Animated gradient blobs */}
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-gradient-to-br from-purple-200 to-blue-300 rounded-full mix-blend-multiply filter blur-xl opacity-40 animate-pulse"></div>
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-gradient-to-br from-blue-200 to-indigo-300 rounded-full mix-blend-multiply filter blur-xl opacity-40 animate-pulse animation-delay-2000"></div>
        <div className="absolute top-1/3 left-1/4 w-64 h-64 bg-gradient-to-br from-yellow-200 to-orange-300 rounded-full mix-blend-multiply filter blur-2xl opacity-30 animate-pulse animation-delay-4000"></div>

        {/* Floating particles */}
        <div className="absolute top-20 left-1/4 w-2 h-2 bg-yellow-400 rounded-full animate-float"></div>
        <div className="absolute top-32 right-1/3 w-3 h-3 bg-purple-400 rounded-full animate-float animation-delay-1000"></div>
        <div className="absolute top-48 left-1/2 w-2 h-2 bg-blue-400 rounded-full animate-float animation-delay-2000"></div>
        <div className="absolute top-64 right-1/4 w-1 h-1 bg-green-400 rounded-full animate-float animation-delay-3000"></div>
        <div className="absolute bottom-32 left-1/3 w-2 h-2 bg-indigo-400 rounded-full animate-float animation-delay-4000"></div>
        <div className="absolute bottom-48 right-1/2 w-3 h-3 bg-pink-400 rounded-full animate-float animation-delay-5000"></div>

        {/* Success celebration confetti - only for winners */}
        {topThree.length > 0 && (
          <>
            <div className="absolute -top-10 left-1/4 w-4 h-4 bg-yellow-500 rounded-full animate-confetti-fall-slow"></div>
            <div className="absolute -top-10 left-1/3 w-3 h-3 bg-purple-500 rounded-full animate-confetti-fall-medium"></div>
            <div className="absolute -top-10 left-1/2 w-5 h-5 bg-blue-500 rounded-full animate-confetti-fall-fast"></div>
            <div className="absolute -top-10 left-2/3 w-4 h-4 bg-green-500 rounded-full animate-confetti-fall-slow"></div>
            <div className="absolute -top-10 left-3/4 w-3 h-3 bg-red-500 rounded-full animate-confetti-fall-medium"></div>
            <div className="absolute -top-10 right-1/4 w-3 h-3 bg-yellow-300 rounded-full animate-confetti-fall-medium"></div>
            <div className="absolute -top-10 right-1/3 w-4 h-4 bg-purple-300 rounded-full animate-confetti-fall-fast"></div>
          </>
        )}
      </div>

      {/* Header */}
      <header className="flex flex-col gap-4 md:gap-0 md:flex-row items-center justify-between px-4 py-4 md:px-6 lg:px-8 border-b border-white/20 bg-white/70 backdrop-blur-sm shadow-sm relative z-10">
        <div className="flex items-center gap-2">
          <div className="flex flex-col md:items-start items-center">
            <div className="flex items-center justify-start h-8 w-auto">
              <Image
                src="/images/gameforsmartlogo.png"
                alt="GameForSmart Logo"
                width={128}
                height={128}
                className="w-full h-full object-contain"
              />
            </div>

            <span className="text-sm text-gray-500">{getQuizTitle()}</span>
          </div>
        </div>

        <nav className="flex items-center gap-4">
          {isHost ? (
            <div className="flex flex-col justify-center sm:justify-normal sm:flex-row gap-2">
              <div className="flex gap-2">
                <Button
                  onClick={() =>
                    router.push(`/results/${resolvedParams.id}/question-stats`)
                  }
                  className="bg-gradient-to-r from-purple-500 to-blue-600 hover:from-purple-600 hover:to-blue-700 text-white transition-all hover:scale-105"
                >
                  <BarChart3 className="w-4 h-4 mr-2" />
                  {t("statistics")}
                </Button>
                <Button
                  onClick={() =>
                    router.push(`/host/${gameSession?.quiz_id}/settings`)
                  }
                  className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white transition-all hover:scale-105"
                >
                  <Play className="w-4 h-4 mr-2" />
                  {t("restart")}
                </Button>
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={exportResults}
                  variant="outline"
                  className="border-gray-300 text-gray-700 hover:bg-gray-100 bg-transparent transition-all hover:scale-105"
                >
                  <Download className="w-4 h-4 mr-2" />
                  {t("export")}
                </Button>
                <Button
                  onClick={() => router.push("/dashboard")}
                  variant="outline"
                  className="border-gray-300 text-gray-700 hover:bg-gray-100 bg-transparent transition-all hover:scale-105"
                >
                  <LayoutDashboard className="w-4 h-4 mr-2" />
                  {t("dashboard")}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-center gap-2">
              <Button
                onClick={() =>
                  router.push(
                    `/results/${resolvedParams.id}/answer-details?participant=${participantId}`
                  )
                }
                className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white transition-all hover:scale-105"
              >
                <BookText className="w-6 h-6 mr-2" />
                {t("viewAnswerDetails")}
              </Button>
              <div className="flex gap-2">
                {personalStats && (
                  <Button
                    onClick={shareResults}
                    variant="outline"
                    className="border-gray-300 text-gray-700 hover:bg-gray-100 bg-transparent transition-all hover:scale-105"
                  >
                    <Share2 className="w-4 h-4 mr-2" />
                    {t("share")}
                  </Button>
                )}
                <Button
                  onClick={() => router.push("/join")}
                  variant="outline"
                  className="border-gray-300 text-gray-700 hover:bg-gray-100 bg-transparent transition-all hover:scale-105"
                >
                  <Home className="w-4 h-4 mr-2" />
                  {t("playAgain")}
                </Button>
              </div>
            </div>
          )}
        </nav>
      </header>

      <main className="container mx-auto px-4 pt-4 pb-8 md:pb-12 lg:pb-16 space-y-8">
        {topThree.length > 0 && (
          <Card className="p-6 bg-transparent border-none shadow-none">
            <CardHeader className="pb-8 px-0 pt-0 flex flex-row items-center justify-center gap-2">
              <Award className="w-6 h-6 text-yellow-500 animate-pulse" />
              <CardTitle className="text-xl font-semibold">
                {t("winnersPodium")}
              </CardTitle>
            </CardHeader>
            <CardContent className="px-0 pb-0 space-y-4 bg-transparent">
              <div className="flex items-end justify-center space-x-4">
                {topThree[1] && (
                  <div className="flex flex-col items-center text-center transform transition-all hover:scale-105">
                    <div className="w-16 h-16 bg-gradient-to-br from-gray-300 to-gray-500 rounded-full flex items-center justify-center mb-2 animate-bounce-slow">
                      <span className="text-4xl">🥈</span>
                    </div>
                    <div className="bg-gray-100 rounded-lg p-4 h-24 flex flex-col justify-center shadow-md hover:shadow-lg transition-shadow">
                      <div
                        className="font-bold text-gray-800"
                        title={topThree[1].nickname}
                      >
                        <span className="block sm:hidden">
                          {truncateNickname(topThree[1].nickname, true)}
                        </span>
                        <span className="hidden sm:block">
                          {truncateNickname(topThree[1].nickname, false)}
                        </span>
                      </div>
                      <div className="text-2xl font-bold text-gray-600 animate-number-pop">
                        {topThree[1].score.toLocaleString()}
                      </div>
                      <Badge className="bg-yellow-100 text-yellow-700 mt-1">
                        🥈 {t("second")}
                      </Badge>
                    </div>
                  </div>
                )}

                {topThree[0] && (
                  <div className="flex flex-col items-center text-center transform transition-all hover:scale-105 z-10">
                    <div className="w-20 h-20 bg-gradient-to-br from-yellow-400 to-yellow-600 rounded-full flex items-center justify-center mb-2 animate-bounce">
                      <Crown className="w-10 h-10 text-white" />
                    </div>
                    <div className="bg-yellow-50 rounded-lg p-4 h-32 flex flex-col justify-center border-2 border-yellow-300 shadow-lg hover:shadow-xl transition-shadow">
                      <div
                        className="font-bold text-yellow-800"
                        title={topThree[0].nickname}
                      >
                        <span className="block sm:hidden">
                          {truncateNickname(topThree[0].nickname, true)}
                        </span>
                        <span className="hidden sm:block">
                          {truncateNickname(topThree[0].nickname, false)}
                        </span>
                      </div>
                      <div className="text-3xl font-bold text-yellow-600 animate-number-pop">
                        {topThree[0].score.toLocaleString()}
                      </div>
                      <Badge className="bg-yellow-400 text-white mt-1">
                        🥇 {t("first")}
                      </Badge>
                    </div>
                  </div>
                )}

                {topThree[2] && (
                  <div className="flex flex-col items-center text-center transform transition-all hover:scale-105">
                    <div className="w-16 h-16 bg-gradient-to-br from-amber-600 to-amber-800 rounded-full flex items-center justify-center mb-2 animate-bounce-slow">
                      <span className="text-4xl">🥉</span>
                    </div>
                    <div className="bg-amber-50 rounded-lg p-4 h-24 flex flex-col justify-center shadow-md hover:shadow-lg transition-shadow">
                      <div
                        className="font-bold text-amber-800"
                        title={topThree[2].nickname}
                      >
                        <span className="block sm:hidden">
                          {truncateNickname(topThree[2].nickname, true)}
                        </span>
                        <span className="hidden sm:block">
                          {truncateNickname(topThree[2].nickname, false)}
                        </span>
                      </div>
                      <div className="text-2xl font-bold text-amber-600 animate-number-pop">
                        {topThree[2].score.toLocaleString()}
                      </div>
                      <Badge className="bg-yellow-100 text-yellow-700 mt-1">
                        🥉 {t("third")}
                      </Badge>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Leaderboard and Game Summary in grid layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="bg-white/30 backdrop-blur-sm shadow-xl rounded-xl p-6 transform transition-all hover:shadow-2xl hover:-translate-y-1 border border-white/20 lg:col-span-2">
            <CardHeader className="pb-4 px-0 pt-0 flex flex-row items-center gap-2">
              <Users className="w-5 h-5 text-gray-600" />
              <CardTitle className="text-xl font-semibold">
                {t("leaderboard")} ({participants.length} {t("players")})
              </CardTitle>
            </CardHeader>
            <CardContent className="px-0 pb-0">
              <div
                className={`space-y-2 ${
                  participants.length > 3
                    ? "max-h-[300px] overflow-y-auto px-2 custom-scrollbar"
                    : ""
                }`}
              >
                {participants.map((participant, index) => (
                  <div
                    key={participant.id}
                    className={`flex items-center justify-between p-3 rounded-lg transition-all ${
                      index < 3
                        ? "bg-yellow-50 hover:bg-yellow-100"
                        : "bg-gray-50 hover:bg-gray-100"
                    } transform hover:scale-[1.01] hover:shadow-md ${
                      participant.id === participantId
                        ? "ring-2 ring-purple-400"
                        : ""
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`font-bold text-lg ${
                          index === 0
                            ? "text-yellow-800"
                            : index === 1
                            ? "text-gray-600"
                            : index === 2
                            ? "text-amber-800"
                            : "text-gray-600"
                        }`}
                      >
                        {index + 1}
                      </span>
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center ${
                          index === 0
                            ? "bg-yellow-400 text-white"
                            : index === 1
                            ? "bg-gray-300 text-white"
                            : index === 2
                            ? "bg-amber-500 text-white"
                            : "bg-gray-200 text-gray-700"
                        }`}
                      >
                        <Avatar className="w-10 h-10 border-2 border-white shadow">
                          {(() => {
                            // Extract avatar URL from profiles
                            let avatarUrl = null;
                            if (participant.profiles) {
                              if (Array.isArray(participant.profiles)) {
                                avatarUrl = participant.profiles[0]?.avatar_url;
                              } else {
                                avatarUrl = participant.profiles.avatar_url;
                              }
                            }

                            // Only show AvatarImage if we have a valid URL
                            return avatarUrl ? (
                              <AvatarImage
                                src={avatarUrl}
                                alt={participant.nickname}
                                className="object-cover w-full h-full"
                              />
                            ) : null;
                          })()}
                          <AvatarFallback className="bg-gray-300 text-white text-sm font-semibold">
                            {participant.nickname.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                      </div>
                      <div className="flex flex-col">
                        <span className="font-medium text-gray-800">
                          {participant.nickname}
                        </span>
                        <span className="text-xs text-gray-500">
                          {participant.total_completion_time !== undefined &&
                          participant.total_completion_time !== null
                            ? ` Time : ${(() => {
                                const minutes = Math.floor(
                                  participant.total_completion_time / 60
                                );
                                const seconds =
                                  participant.total_completion_time % 60;
                                return `${minutes}m ${seconds}s`;
                              })()} | ${participant.total_answered || 0} ${t(
                                "questions"
                              )}`
                            : `${t("joinedAt")}: ${
                                participant?.started
                                  ? new Date(
                                      participant.started
                                    ).toLocaleTimeString("id-ID")
                                  : "-"
                              }`}
                        </span>
                      </div>
                    </div>
                    <span className="font-bold text-lg text-gray-800 animate-number-pop">
                      {formatScore(participant.score)} {t("points")}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white/30 backdrop-blur-sm shadow-xl rounded-xl p-6 transform transition-all hover:shadow-2xl hover:-translate-y-1 border border-white/20">
            <CardHeader className="pb-4 px-0 pt-0 flex flex-row items-center gap-2">
              <LayoutDashboard className="w-5 h-5 text-gray-600" />
              <CardTitle className="text-xl font-semibold">
                {t("gameSummary")}
              </CardTitle>
            </CardHeader>
            <CardContent className="px-0 pb-0">
              <div className="grid grid-cols-2 gap-4 text-center">
                <div className="p-4 bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg flex flex-col items-center transform transition-all hover:scale-105 hover:from-blue-100 hover:to-blue-200 shadow-sm">
                  <Users className="w-8 h-8 text-blue-600 mb-2" />
                  <div className="text-2xl font-bold text-blue-600 animate-number-pop">
                    {participants.length}
                  </div>
                  <div className="text-sm text-gray-600">
                    {t("totalPlayers")}
                  </div>
                </div>

                <div className="p-4 bg-gradient-to-br from-green-50 to-green-100 rounded-lg flex flex-col items-center transform transition-all hover:scale-105 hover:from-green-100 hover:to-green-200 shadow-sm">
                  <HelpCircle className="w-8 h-8 text-green-600 mb-2" />
                  <div className="text-2xl font-bold text-green-600 animate-number-pop">
                    {isHost
                      ? gameSession?.question_limit &&
                        gameSession.question_limit !== "all"
                        ? parseInt(gameSession.question_limit)
                        : totalQuestionsForHost ?? "--"
                      : gameSession?.question_limit &&
                        gameSession.question_limit !== "all"
                      ? parseInt(gameSession.question_limit)
                      : personalStats?.total_questions ?? "--"}
                  </div>
                  <div className="text-sm text-gray-600">
                    {t("totalQuestions")}
                  </div>
                </div>

                <div className="p-4 bg-gradient-to-br from-purple-50 to-purple-100 rounded-lg flex flex-col items-center transform transition-all hover:scale-105 hover:from-purple-100 hover:to-purple-200 shadow-sm">
                  <Trophy className="w-8 h-8 text-purple-600 mb-2" />
                  <div className="text-2xl font-bold text-purple-600 animate-number-pop">
                    {participants.length > 0
                      ? Math.max(
                          ...participants.map((p) => p.score || 0)
                        ).toLocaleString()
                      : 0}
                  </div>
                  <div className="text-sm text-gray-600">
                    {t("highestScore")}
                  </div>
                </div>

                <div className="p-4 bg-gradient-to-br from-orange-50 to-orange-100 rounded-lg flex flex-col items-center transform transition-all hover:scale-105 hover:from-orange-100 hover:to-orange-200 shadow-sm">
                  <Clock className="w-8 h-8 text-orange-600 mb-2" />
                  <div className="text-2xl font-bold text-orange-600 animate-number-pop">
                    {gameSession.ended_at && gameSession.started_at
                      ? Math.round(
                          (new Date(gameSession.ended_at).getTime() -
                            new Date(gameSession.started_at).getTime()) /
                            60000
                        )
                      : "0"}
                  </div>
                  <div className="text-sm text-gray-600">{t("duration")}</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Image Preview Modal */}
        <Dialog
          open={!!previewImage}
          onOpenChange={() => setPreviewImage(null)}
        >
          <DialogContent className="sm:max-w-4xl max-h-[90vh] overflow-hidden p-0 bg-transparent border-0 animate-fade-in">
            <div className="relative w-full h-[80vh] bg-black bg-opacity-80">
              {previewImage && (
                <Image
                  src={previewImage}
                  alt="Preview"
                  className="object-contain animate-scale-in"
                  fill
                  sizes="100vw"
                  priority
                />
              )}
              <Button
                className="absolute top-2 right-2 bg-white bg-opacity-70 hover:bg-opacity-100 text-gray-800 rounded-full w-8 h-8 p-0 animate-fade-in"
                onClick={() => setPreviewImage(null)}
              >
                ✕
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </main>

      {/* Custom CSS Animations */}
      <style jsx global>{`
        @keyframes float {
          0%,
          100% {
            transform: translateY(0px) rotate(0deg);
          }
          33% {
            transform: translateY(-10px) rotate(3deg);
          }
          66% {
            transform: translateY(5px) rotate(-3deg);
          }
        }

        @keyframes confetti-fall-slow {
          0% {
            transform: translateY(-10px) rotate(0deg);
            opacity: 1;
          }
          100% {
            transform: translateY(100vh) rotate(360deg);
            opacity: 0;
          }
        }

        @keyframes confetti-fall-medium {
          0% {
            transform: translateY(-10px) rotate(0deg);
            opacity: 1;
          }
          100% {
            transform: translateY(100vh) rotate(-360deg);
            opacity: 0;
          }
        }

        @keyframes confetti-fall-fast {
          0% {
            transform: translateY(-10px) rotate(0deg);
            opacity: 1;
          }
          100% {
            transform: translateY(100vh) rotate(720deg);
            opacity: 0;
          }
        }

        .animate-float {
          animation: float 6s ease-in-out infinite;
        }

        .animate-confetti-fall-slow {
          animation: confetti-fall-slow 3s linear infinite;
        }

        .animate-confetti-fall-medium {
          animation: confetti-fall-medium 2.5s linear infinite;
        }

        .animate-confetti-fall-fast {
          animation: confetti-fall-fast 2s linear infinite;
        }

        .animation-delay-1000 {
          animation-delay: 1s;
        }

        .animation-delay-2000 {
          animation-delay: 2s;
        }

        .animation-delay-3000 {
          animation-delay: 3s;
        }

        .animation-delay-4000 {
          animation-delay: 4s;
        }

        .animation-delay-5000 {
          animation-delay: 5s;
        }
      `}</style>
    </div>
  );
}

export default function ResultsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <GamePageWithLoading
      animation="fade"
      customLoadingMessage="Loading game results..."
    >
      <ResultsPageContent params={params} />
    </GamePageWithLoading>
  );
}

"use client";

import { use, useEffect, useState, useCallback, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/lib/supabase";
import {
  getAllResponses,
  getParticipantResponses,
  isOptimizedStructure,
  type ResponsesData,
} from "@/lib/responses-utils";
import {
  Users,
  Square,
  Trophy,
  Timer,
  Slack,
  ChevronLeft,
  Loader,
  Gamepad2,
} from "lucide-react";
import { toast } from "sonner";
import { motion, AnimatePresence, Reorder } from "framer-motion";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { GamePageWithLoading } from "@/components/ui/page-with-loading";
import { useI18n } from "@/hooks/use-i18n";
import { isValidXID } from "@/lib/id-generator";
import Image from "next/image";

function getInitials(name: string) {
  return name
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

const CountryFlag = ({
  countryCode,
}: {
  countryCode: string | null | undefined;
}) => {
  console.log("CountryFlag received countryCode:", countryCode);

  // For testing: if no country, use Indonesia as default
  const flagCode = countryCode && countryCode !== "none" ? countryCode : "id";

  return (
    <div className="w-4 h-4 rounded-full overflow-hidden shadow-sm border border-white bg-white">
      <span
        className={`fi fi-${flagCode.toLowerCase()}`}
        style={{
          fontSize: "16px",
          lineHeight: "1",
          display: "block",
          width: "100%",
          height: "100%",
          transform: "scale(1.2)", // Make flag slightly larger
        }}
        title={`Country: ${flagCode}`}
      ></span>
    </div>
  );
};

interface Participant {
  id: string;
  nickname: string;
  score: number;
  responsesCount?: number; // optional
  started?: string | null; // Changed from joined_at to started
  ended?: string | null; // Added ended field
  profiles?:
    | {
        avatar_url?: string | null;
        country?: string | null;
      }
    | Array<{
        avatar_url?: string | null;
        country?: string | null;
      }>;
}

interface Question {
  id: string;
  question_text: string;
  time_limit: number;
  points: number;
  order_index: number;
  answers: Array<{
    id: string;
    answer_text: string;
    is_correct: boolean;
    color: string;
    order_index: number;
  }>;
}

interface GameSession {
  id: string;
  status: string;
  quiz_id: string;
  total_time_minutes: number;
  started_at: string;
  ended_at: string | null;
  question_limit?: string;
  game_end_mode?: string; // 'first_finish' or 'wait_timer'
}

interface Answer {
  id: string;
  answer_text: string;
  color: string;
  order_index: number;
}

interface GameState {
  sessionId: string;
  participantId: string;
  currentQuestionIndex: number;
  totalQuestions: number;
  status: string;
  questions: Question[];
  hasAnswered: boolean;
  score: number;
  rank: number;
  totalPlayers: number;
  totalTimeMinutes: number | null;
  gameStartTime: Date | null;
  timeLeft: number;
}

function GamePageContent({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();
  const participantId = searchParams.get("participant");
  const { t } = useI18n();

  // If there's a participant ID, this is a player view - redirect to player interface
  useEffect(() => {
    if (participantId) {
      // This should be handled by the player game interface
      router.replace(
        `/play-active/${resolvedParams.id}?participant=${participantId}`
      );
      return;
    }
  }, [participantId, resolvedParams.id, router]);

  // Host-only states
  const [gameSession, setGameSession] = useState<GameSession | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [orderedParticipants, setOrderedParticipants] = useState<Participant[]>(
    []
  );
  const [questions, setQuestions] = useState<Question[]>([]);
  const [quizTitle, setQuizTitle] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [isEnding, setIsEnding] = useState(false);
  const isEndingRef = useRef(false); // Prevent multiple simultaneous end game calls
  const [timeLeft, setTimeLeft] = useState(0);

  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const previousParticipantsRef = useRef<Participant[]>([]);

  // Smooth reordering animation when participants ranking changes
  useEffect(() => {
    // Store current ordered participants for comparison
    const currentOrderedParticipants = orderedParticipants;

    if (participants.length === 0) {
      if (currentOrderedParticipants.length > 0) {
        setOrderedParticipants([]);
      }
      return;
    }

    // If this is the first time or completely different participants
    if (
      currentOrderedParticipants.length === 0 ||
      participants.some(
        (p) => !currentOrderedParticipants.find((op) => op.id === p.id)
      )
    ) {
      console.log("Initial setup or new participants detected");
      setOrderedParticipants(participants);
      previousParticipantsRef.current = participants;
      return;
    }

    // Check if any participant's progress has actually changed
    const hasProgressChanged = participants.some((newParticipant) => {
      const oldParticipant = currentOrderedParticipants.find(
        (p) => p.id === newParticipant.id
      );
      return (
        !oldParticipant ||
        oldParticipant.responsesCount !== newParticipant.responsesCount
      );
    });

    if (!hasProgressChanged) {
      console.log("No progress changes detected, skipping reorder");
      return;
    }

    console.log("Progress changes detected, sorting participants...");

    // Sort participants with stable algorithm for ties
    const newSortedParticipants = [...participants].sort((a, b) => {
      const aCount = a.responsesCount || 0;
      const bCount = b.responsesCount || 0;

      // Primary sort: response count (descending)
      if (bCount !== aCount) {
        return bCount - aCount;
      }

      // Secondary sort: maintain original order for ties (stable sort)
      const aOriginalIndex = currentOrderedParticipants.findIndex(
        (p) => p.id === a.id
      );
      const bOriginalIndex = currentOrderedParticipants.findIndex(
        (p) => p.id === b.id
      );

      // If both found in current order, maintain their relative position
      if (aOriginalIndex !== -1 && bOriginalIndex !== -1) {
        return aOriginalIndex - bOriginalIndex;
      }

      // Fallback: sort by participant ID for consistency
      return a.id.localeCompare(b.id);
    });

    // Check if the order actually changed to avoid unnecessary animations
    const currentOrder = currentOrderedParticipants
      .map((p) => `${p.id}:${p.responsesCount || 0}`)
      .join(",");
    const newOrder = newSortedParticipants
      .map((p) => `${p.id}:${p.responsesCount || 0}`)
      .join(",");

    if (currentOrder !== newOrder) {
      console.log("Order changed, triggering animation:", {
        currentOrder,
        newOrder,
      });

      // Animate reordering with delay for smooth transition
      const timer = setTimeout(() => {
        setOrderedParticipants(newSortedParticipants);
        previousParticipantsRef.current = participants;
      }, 100); // Small delay for natural feeling

      return () => clearTimeout(timer);
    } else {
      console.log("Order unchanged, updating in place");
      // Update participants data without changing order
      const updatedOrderedParticipants = currentOrderedParticipants.map(
        (orderedP) => {
          const updatedP = participants.find((p) => p.id === orderedP.id);
          return updatedP || orderedP;
        }
      );
      setOrderedParticipants(updatedOrderedParticipants);
      previousParticipantsRef.current = participants;
    }
  }, [participants]); // Remove orderedParticipants from dependencies

  useEffect(() => {
    if (!participantId) {
      const init = async () => {
        await fetchGameData(); // fetch semua data dulu
        const unsubscribe = setupRealTimeSubscription(); // baru setup listener

        // cleanup di unmount
        return () => {
          unsubscribe?.();
        };
      };

      init();
    }

    return () => {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
      }
    };
  }, [resolvedParams.id, participantId]);

  // Timer effect
  useEffect(() => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }

    if (
      gameSession &&
      gameSession.status === "active" &&
      gameSession.started_at
    ) {
      const updateTimer = () => {
        const now = new Date();
        const startTime = new Date(gameSession.started_at);
        const totalTimeMs = gameSession.total_time_minutes * 60 * 1000;
        const endTime = new Date(startTime.getTime() + totalTimeMs);
        const remaining = Math.max(0, endTime.getTime() - now.getTime());
        const timeLeftSeconds = Math.ceil(remaining / 1000);

        setTimeLeft(timeLeftSeconds);

        if (remaining <= 0) {
          // Time's up, end the game
          handleEndGame();
        }
      };

      updateTimer();
      timerIntervalRef.current = setInterval(updateTimer, 1000);
    }

    return () => {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
        timerIntervalRef.current = null;
      }
    };
  }, [gameSession]);

  const fetchGameSession = useCallback(async () => {
    try {
      console.log("🔄 Fetching game session:", resolvedParams.id);
      console.log("🔍 Session ID type:", typeof resolvedParams.id);
      console.log("🔍 Session ID length:", resolvedParams.id?.length);
      console.log(
        "🔍 Session ID XID format check:",
        isValidXID(resolvedParams.id)
      );

      if (!resolvedParams.id) {
        throw new Error("Session ID is undefined or null");
      }

      // Validate XID format for session ID
      if (!isValidXID(resolvedParams.id)) {
        throw new Error(
          `Invalid session ID format (expected XID): ${resolvedParams.id}`
        );
      }

      // Test Supabase connection first
      console.log("🔍 Testing Supabase connection...");

      const { data, error } = await supabase
        .from("game_sessions")
        .select(
          "id, status, quiz_id, total_time_minutes, started_at, ended_at, question_limit, game_end_mode"
        )
        .eq("id", resolvedParams.id)
        .single();

      console.log("🔍 Supabase response:", { data, error });

      if (error) {
        console.error("❌ Supabase error fetching game session:", {
          code: error.code,
          message: error.message,
          details: error.details,
          hint: error.hint,
          sessionId: resolvedParams.id,
        });
        throw error;
      }

      if (!data) {
        console.warn("⚠️ No data returned from Supabase");
        throw new Error("No game session found with the provided ID");
      }

      console.log("✅ Game session fetched successfully:", data);
      return data;
    } catch (error: any) {
      console.error("❌ fetchGameSession failed:", {
        name: error?.name,
        message: error?.message,
        code: error?.code,
        details: error?.details,
        hint: error?.hint,
        stack: error?.stack,
        sessionId: resolvedParams.id,
        fullError: JSON.stringify(error, Object.getOwnPropertyNames(error)),
      });
      throw error;
    }
  }, [resolvedParams.id]);

  const fetchQuizTitle = useCallback(async (quizId: string) => {
    try {
      console.log("🔄 Fetching quiz title for:", quizId);
      const { data, error } = await supabase
        .from("quizzes")
        .select("title")
        .eq("id", quizId)
        .single();

      if (error) {
        console.error("❌ Supabase error fetching quiz title:", {
          code: error.code,
          message: error.message,
          details: error.details,
          hint: error.hint,
          quizId,
        });
        throw error;
      }
      console.log("✅ Quiz title fetched:", data?.title);
      return data?.title || "";
    } catch (error: any) {
      console.error("❌ fetchQuizTitle failed:", {
        name: error?.name,
        message: error?.message,
        code: error?.code,
        details: error?.details,
        hint: error?.hint,
        stack: error?.stack,
        quizId,
        fullError: JSON.stringify(error, Object.getOwnPropertyNames(error)),
      });
      throw error;
    }
  }, []);

  const fetchQuestions = useCallback(async (quizId: string) => {
    try {
      console.log("🔄 Fetching questions for quiz:", quizId);
      const { data, error } = await supabase
        .from("quizzes")
        .select("questions")
        .eq("id", quizId)
        .single();

      if (error) {
        console.error("❌ Error fetching questions:", error);
        throw error;
      }

      // Return questions from JSONB, sorted by order_index
      const questions = data?.questions || [];
      console.log("✅ Questions fetched:", questions.length);
      return questions.sort(
        (a: any, b: any) => (a.order_index || 0) - (b.order_index || 0)
      );
    } catch (error) {
      console.error("❌ fetchQuestions failed:", error);
      throw error;
    }
  }, []);

  const fetchParticipants = useCallback(async () => {
    try {
      console.log("🔄 Fetching participants for session:", resolvedParams.id);
      const { data, error } = await supabase
        .from("game_sessions")
        .select("participants")
        .eq("id", resolvedParams.id)
        .single();

      if (error) {
        console.error("❌ Error fetching participants:", error);
        throw error;
      }

      const participants = data?.participants || [];

      // Fetch profile data for each participant who has user_id
      const participantsWithProfiles = await Promise.all(
        participants.map(async (participant: any) => {
          if (participant.user_id) {
            try {
              const { data: profile, error: profileError } = await supabase
                .from("profiles")
                .select("avatar_url, country")
                .eq("id", participant.user_id)
                .single();

              if (!profileError && profile) {
                return {
                  ...participant,
                  profiles: profile,
                };
              }
            } catch (err) {
              console.warn(
                `Could not fetch profile for participant ${participant.nickname}:`,
                err
              );
            }
          }

          return participant;
        })
      );

      console.log(
        "✅ Participants fetched with profiles:",
        participantsWithProfiles.length
      );
      return participantsWithProfiles.sort(
        (a: any, b: any) => (b.score || 0) - (a.score || 0)
      );
    } catch (error) {
      console.error("❌ fetchParticipants failed:", error);
      throw error;
    }
  }, [resolvedParams.id]);

  const fetchResponses = useCallback(async () => {
    try {
      console.log("🔄 Fetching responses for session:", resolvedParams.id);
      const { data, error } = await supabase
        .from("game_sessions")
        .select("responses")
        .eq("id", resolvedParams.id)
        .single();

      if (error) {
        console.error("❌ Error fetching responses:", error);
        throw error;
      }

      // Return responses from JSONB
      const responses = data?.responses || [];
      console.log("✅ Responses fetched:", responses.length);
      return responses;
    } catch (error) {
      console.error("❌ fetchResponses failed:", error);
      throw error;
    }
  }, [resolvedParams.id]);

  const updateParticipantProgress = useCallback(async () => {
    try {
      console.log("🔄 Fetching participants and responses...");
      const [participantsData, responsesData] = await Promise.all([
        fetchParticipants(),
        fetchResponses(),
      ]);
      console.log("✅ Raw data fetched:", {
        participants: participantsData?.length || 0,
        responses: responsesData?.length || 0,
      });

      // Log untuk debugging - handle both optimized and legacy structure
      console.log("Raw responses data:", responsesData);
      console.log(
        "Is optimized structure:",
        isOptimizedStructure(responsesData)
      );

      // Convert responses to flat array for consistent processing
      const allResponses = getAllResponses(responsesData, resolvedParams.id);
      console.log("✅ Responses converted to flat array:", allResponses.length);

      // Log processed responses
      console.log(
        "Processed responses data:",
        allResponses.map((r: any) => ({
          participant_id: r.participant_id,
          question_id: r.question_id,
          has_answer: !!r.answer_id,
        }))
      );

      // Hitung jumlah soal unik yang sudah dijawab per participant
      const responseMap = allResponses.reduce(
        (acc: Record<string, Set<string>>, curr: any) => {
          // Hanya hitung jika ada answer_id (sudah dijawab)
          if (curr.answer_id) {
            // Gunakan Set untuk menghitung soal unik per participant
            if (!acc[curr.participant_id]) {
              acc[curr.participant_id] = new Set();
            }
            acc[curr.participant_id].add(curr.question_id);
          }
          return acc;
        },
        {} as Record<string, Set<string>>
      );

      // Convert Set ke count
      const participantCounts = Object.entries(responseMap).reduce(
        (acc: Record<string, number>, [participantId, questionSet]) => {
          acc[participantId] = (questionSet as Set<string>).size;
          return acc;
        },
        {} as Record<string, number>
      );

      // Log untuk debugging
      console.log(
        "Response map (soal unik per participant):",
        participantCounts
      );
      console.log(
        "Detailed response map:",
        Object.entries(responseMap).reduce(
          (acc: Record<string, string[]>, [participantId, questionSet]) => {
            acc[participantId] = Array.from(questionSet as Set<string>);
            return acc;
          },
          {} as Record<string, string[]>
        )
      );

      const updatedParticipants = participantsData.map((p: any) => ({
        ...p,
        responsesCount: participantCounts[p.id] || 0,
      }));

      // Log untuk debugging
      console.log(
        "Updated participants with response count:",
        updatedParticipants
      );

      setParticipants(updatedParticipants);
    } catch (error) {
      console.error("❌ Error in updateParticipantProgress:", error);
      console.error("Error details:", {
        message: error instanceof Error ? error.message : "Unknown error",
        stack: error instanceof Error ? error.stack : "No stack trace",
        sessionId: resolvedParams.id,
      });
      throw error; // Re-throw to be caught by fetchGameData
    }
  }, [fetchParticipants, fetchResponses, resolvedParams.id]);

  const fetchGameData = useCallback(async () => {
    try {
      setLoading(true);
      // Fetching game data

      const session = await fetchGameSession();
      // Game session fetched successfully

      const [questions, title] = await Promise.all([
        fetchQuestions(session.quiz_id),
        fetchQuizTitle(session.quiz_id),
      ]);
      // Questions and title fetched successfully

      // Game session loaded successfully

      setGameSession(session);
      setQuestions(questions);
      setQuizTitle(title);

      // Updating participant progress
      await updateParticipantProgress(); // gabungkan peserta + response count
      // Participant progress updated
    } catch (error: any) {
      // Error occurred while fetching game data
      toast.error(t("gameControl.failedToLoadData"));
    } finally {
      setLoading(false);
    }
  }, [
    fetchGameSession,
    fetchQuestions,
    fetchQuizTitle,
    updateParticipantProgress,
    resolvedParams.id,
  ]);

  const setupRealTimeSubscription = useCallback(() => {
    const channel = supabase
      .channel(`game_control_${resolvedParams.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "game_sessions",
          filter: `id=eq.${resolvedParams.id}`,
        },
        (payload) => {
          console.log("📊 Game session updated:", payload);
          // Check if participants or responses were updated
          const newSession = payload.new as any;
          if (newSession?.participants || newSession?.responses) {
            updateParticipantProgress(); // update progress when JSONB changes
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "game_sessions",
          filter: `id=eq.${resolvedParams.id}`,
        },
        (payload) => {
          console.log("🔄 Game session changed:", payload);
          fetchGameData(); // reload full untuk timer / status
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [resolvedParams.id, updateParticipantProgress, fetchGameData]);

  // Handle automatic navigation to results when game finishes
  useEffect(() => {
    if (gameSession?.status === "finished") {
      console.log(
        `🏁 Game ${resolvedParams.id} finished, navigating to results`
      );

      // Reset the ending state when game is finished (from external trigger like first finish)
      if (isEndingRef.current) {
        isEndingRef.current = false;
      }
      setIsEnding(false);

      router.push(`/results/${resolvedParams.id}`);
    }
  }, [gameSession?.status, resolvedParams.id, router]);

  useEffect(() => {
    const cleanup = setupRealTimeSubscription();
    return () => {
      cleanup();
    };
  }, [setupRealTimeSubscription]);

  const handleEndGame = useCallback(async () => {
    // Prevent multiple simultaneous calls
    if (isEndingRef.current) {
      console.log("End game already in progress, ignoring duplicate call");
      return;
    }

    isEndingRef.current = true;
    setIsEnding(true);

    try {
      console.log(
        `🎯 Ending game ${resolvedParams.id} - time up or manual end`
      );

      // Get current participants first
      const { data: sessionData, error: participantsError } = await supabase
        .from("game_sessions")
        .select("participants")
        .eq("id", resolvedParams.id)
        .single();

      if (participantsError) {
        console.error("Error fetching participants:", participantsError);
        throw participantsError;
      }

      const currentParticipants = sessionData?.participants || [];
      const endTime = new Date().toISOString();

      // Update participants: set ended time only for those who haven't finished yet
      const updatedParticipants = currentParticipants.map(
        (participant: any) => {
          // Only update ended time if it's not already set
          if (!participant.ended) {
            console.log(
              `⏰ Setting ended time for participant ${participant.nickname} (was null/undefined)`
            );
            return {
              ...participant,
              ended: endTime,
            };
          } else {
            console.log(
              `⏰ Participant ${participant.nickname} already has ended time: ${participant.ended}`
            );
            return participant; // Keep existing ended time
          }
        }
      );

      // Update game session with finished status and updated participants
      const { error } = await supabase
        .from("game_sessions")
        .update({
          status: "finished",
          ended_at: endTime,
          participants: updatedParticipants,
        })
        .eq("id", resolvedParams.id);

      if (error) {
        console.error("Error updating game session:", error);
        throw error;
      }

      // Calculate scores for all participants
      if (updatedParticipants && updatedParticipants.length > 0) {
        console.log(
          `Calculating scores for ${updatedParticipants.length} participants`
        );
        await Promise.all(
          updatedParticipants.map(async (participant: any) => {
            try {
              await supabase.rpc("calculate_score", {
                session_id_input: resolvedParams.id,
                participant_id_input: participant.id,
              });
              console.log(`Score calculated for ${participant.nickname}`);
            } catch (err) {
              console.error(
                `Error calculating score for ${participant.nickname}:`,
                err
              );
            }
          })
        );
      }

      console.log(`✅ Game ${resolvedParams.id} ended successfully`);
      toast.success(t("gameControl.gameEnded"));
      router.push(`/results/${resolvedParams.id}`);
    } catch (error) {
      console.error("Error ending game:", error);
      toast.error(t("gameControl.failedToEndGame"));
      isEndingRef.current = false; // Reset only on error
      setIsEnding(false); // Reset only on error
    }
  }, [resolvedParams.id, router, t]);

  // Monitor for first finish completion (only when session status changes to finished)
  useEffect(() => {
    if (
      gameSession?.game_end_mode === "first_finish" &&
      gameSession?.status === "finished" &&
      questions.length > 0 &&
      participants.length > 0
    ) {
      // Calculate total questions that should be answered
      const totalQuestions =
        gameSession.question_limit && gameSession.question_limit !== "all"
          ? parseInt(gameSession.question_limit)
          : questions.length;

      // Find the first finisher for logging (optional, for informational purposes)
      const firstFinisher = participants.find(
        (p) => (p.responsesCount || 0) >= totalQuestions
      );

      if (firstFinisher) {
        console.log(
          `🏆 First finish confirmed! ${firstFinisher.nickname} submitted their quiz (${firstFinisher.responsesCount}/${totalQuestions})`
        );
      } else {
        console.log(`🏁 First finish mode: Game ended by player submission`);
      }

      // Game session is already finished by player submission
      // The automatic navigation to results will be handled by the status change effect above
    }
  }, [
    gameSession?.game_end_mode,
    gameSession?.status,
    participants,
    questions,
  ]);

  const formatTime = useCallback((seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`;
  }, []);

  // Show loading while redirecting players
  if (participantId) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center">
        <div className="text-center text-blue-600">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-lg">{t("gameControl.redirecting")}</p>
        </div>
      </div>
    );
  }

  // if (loading) {
  //   return (
  //     <div className="min-h-screen bg-gradient-to-br from-[#105981] via-[#09799E] to-[#58B8CE] flex items-center justify-center">
  //       <div className="text-center text-white">
  //         <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white mx-auto mb-4"></div>
  //         <p className="text-lg">Memuat kontrol game...</p>
  //       </div>
  //     </div>
  //   );
  // }

  if (!gameSession) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center">
        <Card className="w-full max-w-md bg-white/95 backdrop-blur-sm shadow-2xl border-0">
          <CardContent className="p-8 text-center">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              {t("gameControl.gameNotFound")}
            </h2>
            <Button
              onClick={() => router.push("/dashboard")}
              className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white"
            >
              {t("gameControl.backToDashboard")}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      {/* Header */}
      <header className="container mx-auto px-4 py-6">
        <div className="flex flex-col gap-2 md:gap-0 md:flex-row items-center justify-between">
          <div className="w-full flex items-center justify-between relative md:justify-start">
            <div className="flex gap-2 items-center justify-center w-full md:justify-start md:w-auto md:ml-4">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center">
                <Gamepad2 className="w-6 h-6 text-white" />
              </div>
              <div className="flex flex-col items-start justify-center">
                <div className="flex items-center justify-start h-10 w-auto">
                  <Image
                    src="/images/gameforsmartlogo.png"
                    alt="GameForSmart Logo"
                    width={128}
                    height={128}
                    className="w-full h-full object-contain"
                  />
                </div>
                {quizTitle && (
                  <p
                    className="text-sm text-gray-600 max-w-xs md:max-w-md lg:max-w-lg truncate font-medium"
                    title={quizTitle}
                  >
                    {quizTitle}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 pt-2 pb-8">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Game Timer Card */}
            <Card className="bg-white/90 backdrop-blur-sm mb-6 shadow-xl border-0">
              <CardContent className="p-6 flex flex-col justify-between h-full">
                <div className="flex items-center justify-center">
                  <div className="text-center">
                    <div className="flex items-center justify-center space-x-2">
                      <Timer className="w-8 h-8 text-purple-600" />
                      <h3 className="text-xl font-bold text-gray-900">
                        {t("gameControl.gameTimer")}
                      </h3>
                    </div>
                    <div className="text-right md:text-center">
                      <div
                        className={`text-7xl font-bold ${
                          timeLeft <= 60
                            ? "text-red-600 animate-pulse"
                            : timeLeft <= 300
                            ? "text-yellow-600"
                            : "text-green-600"
                        }`}
                      >
                        {formatTime(timeLeft)}
                      </div>
                    </div>
                    <p className="text-gray-600">
                      {t("gameControl.totalTime", {
                        minutes: gameSession.total_time_minutes,
                      })}
                    </p>
                  </div>
                </div>
                <div className="mt-4">
                  <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-1000 ease-out ${(() => {
                        const totalSeconds =
                          gameSession.total_time_minutes * 60;
                        const timePercentage = (timeLeft / totalSeconds) * 100;

                        if (timePercentage <= 20) return "bg-red-500"; // Last 5%
                        if (timePercentage <= 40) return "bg-orange-500"; // Last 15%
                        if (timePercentage <= 60) return "bg-yellow-500"; // Last 30%
                        if (timePercentage <= 80) return "bg-blue-500"; // Last 50%
                        return "bg-green-500"; // Above 50%
                      })()}`}
                      style={{
                        width: gameSession.total_time_minutes
                          ? `${
                              (timeLeft /
                                (gameSession.total_time_minutes * 60)) *
                              100
                            }%`
                          : "0%",
                      }}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Game Controls */}
            <Card className="bg-white/90 backdrop-blur-sm mb-6 shadow-xl border-0">
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>{t("gameControl.gameControls")}</span>
                  <div className="flex space-x-2">
                    <Button
                      onClick={handleEndGame}
                      disabled={isEnding}
                      className="bg-red-500 hover:bg-red-600 text-white"
                      size="lg"
                    >
                      {isEnding ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                          {t("gameControl.ending")}
                        </>
                      ) : (
                        <>
                          <Square className="w-4 h-4 mr-2" />
                          {t("gameControl.endGame")}
                        </>
                      )}
                    </Button>
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-3 gap-4">
                  <div className="text-center p-4 bg-blue-50 rounded-lg border border-blue-100">
                    <div className="text-2xl font-bold text-blue-600">
                      {gameSession?.question_limit &&
                      gameSession.question_limit !== "all"
                        ? gameSession.question_limit
                        : questions.length}
                    </div>
                    <div className="text-sm text-gray-600">
                      {t("gameControl.totalQuestions")}
                    </div>
                  </div>
                  <div className="text-center p-4 bg-green-50 rounded-lg border border-green-100">
                    <div className="text-2xl font-bold text-green-600">
                      {participants.length}
                    </div>
                    <div className="text-sm text-gray-600">
                      {t("gameControl.activePlayers")}
                    </div>
                  </div>
                  <div className="text-center p-4 bg-purple-50 rounded-lg border border-purple-100">
                    <div className="text-2xl font-bold text-purple-600">
                      {Math.max(
                        0,
                        Math.floor(
                          (gameSession.total_time_minutes * 60 - timeLeft) / 60
                        )
                      )}
                      {t("gameControl.minutes")}
                    </div>
                    <div className="text-sm text-gray-600">
                      {t("gameControl.timeElapsed")}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Progress Leaderboard */}
          <Card className="bg-white/90 backdrop-blur-sm shadow-xl border-0">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Loader className="w-5 h-5 text-blue-500" />
                <span>{t("gameControl.playerProgress")}</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {participants.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <Users className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>{t("gameControl.noPlayerData")}</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Semua Pemain dalam satu grid dengan animasi reorder */}
                  <div className="relative">
                    <Reorder.Group
                      as="div"
                      axis="y"
                      values={orderedParticipants}
                      onReorder={(newOrder) => {
                        // Only allow programmatic reordering, not manual drag
                        if (
                          JSON.stringify(newOrder) !==
                          JSON.stringify(orderedParticipants)
                        ) {
                          setOrderedParticipants(newOrder);
                        }
                      }}
                      className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3"
                      layoutScroll
                      style={{
                        pointerEvents: "none",
                        // Smooth reordering transition
                        transition: "all 0.4s cubic-bezier(0.4, 0, 0.2, 1)",
                        // Remove list markers
                        listStyle: "none",
                        listStyleType: "none",
                      }}
                    >
                      <AnimatePresence mode="popLayout">
                        {orderedParticipants.map((player, idx) => (
                          <Reorder.Item
                            key={player.id}
                            value={player}
                            dragListener={false}
                            dragControls={false}
                            style={{
                              pointerEvents: "auto",
                              cursor: "default",
                              listStyle: "none",
                              listStyleType: "none",
                            }}
                            className="relative"
                            transition={{
                              type: "spring",
                              stiffness: 500,
                              damping: 40,
                              mass: 0.8,
                            }}
                            whileHover={{
                              scale: 1.02,
                              transition: { duration: 0.2 },
                            }}
                          >
                            {(() => {
                              // Hitung progress berdasarkan jumlah soal yang aktif
                              const activeQuestionCount =
                                gameSession?.question_limit &&
                                gameSession.question_limit !== "all"
                                  ? parseInt(gameSession.question_limit)
                                  : questions.length;

                              const progress =
                                activeQuestionCount > 0
                                  ? ((player.responsesCount || 0) /
                                      activeQuestionCount) *
                                    100
                                  : 0;

                              // Log untuk debugging
                              console.log(
                                `Player ${player.nickname} (rank ${idx + 1}): ${
                                  player.responsesCount || 0
                                }/${activeQuestionCount} soal (${Math.round(
                                  progress
                                )}%)`
                              );

                              return (
                                <motion.div
                                  key={player.id}
                                  layoutId={`participant-${player.id}`}
                                  initial={{ opacity: 0, scale: 0.8, y: 20 }}
                                  animate={{
                                    opacity: 1,
                                    scale: 1,
                                    y: 0,
                                    transition: {
                                      type: "spring",
                                      stiffness: 400,
                                      damping: 35,
                                      mass: 1,
                                    },
                                  }}
                                  exit={{
                                    opacity: 0,
                                    scale: 0.8,
                                    y: -20,
                                    transition: {
                                      duration: 0.3,
                                      ease: "easeInOut",
                                    },
                                  }}
                                  layout
                                  transition={{
                                    layout: {
                                      type: "spring",
                                      stiffness: 600,
                                      damping: 30,
                                      mass: 0.8,
                                    },
                                  }}
                                  className={`p-3 rounded-lg shadow-md transition-all duration-500 ${
                                    idx === 0
                                      ? "bg-gradient-to-br from-yellow-50 to-yellow-100 border-2 border-yellow-300 shadow-lg"
                                      : idx === 1
                                      ? "bg-gradient-to-br from-gray-50 to-gray-100 border-2 border-gray-300 shadow-md"
                                      : idx === 2
                                      ? "bg-gradient-to-br from-orange-50 to-orange-100 border-2 border-orange-300 shadow-md"
                                      : "bg-gray-50 border border-gray-200"
                                  }`}
                                >
                                  <div className="flex items-center justify-between mb-2">
                                    <div className="flex items-center space-x-2">
                                      {/* Profile Avatar with Ranking Border */}
                                      <motion.div
                                        layout="position"
                                        transition={{
                                          type: "spring",
                                          stiffness: 600,
                                          damping: 30,
                                          mass: 0.8,
                                        }}
                                        className="relative flex-shrink-0 transition-all duration-300"
                                      >
                                        <Avatar className="w-8 h-8 border-2 border-gray-300 transition-all duration-300">
                                          {(() => {
                                            // Extract avatar URL from profiles
                                            let avatarUrl = null;
                                            if (player.profiles) {
                                              if (
                                                Array.isArray(player.profiles)
                                              ) {
                                                avatarUrl =
                                                  player.profiles[0]
                                                    ?.avatar_url;
                                              } else {
                                                avatarUrl =
                                                  player.profiles.avatar_url;
                                              }
                                            }

                                            // Only show AvatarImage if we have a valid URL
                                            return avatarUrl ? (
                                              <AvatarImage
                                                src={avatarUrl}
                                                alt={player.nickname}
                                                className="object-cover w-full h-full"
                                              />
                                            ) : null;
                                          })()}
                                          <AvatarFallback className="bg-white text-purple-600 text-lg font-semibold">
                                            {getInitials(player.nickname)}
                                          </AvatarFallback>
                                        </Avatar>

                                        {/* Country Flag Overlay */}
                                        <motion.div
                                          layout="position"
                                          key={`${player.id}-flag`}
                                          initial={{ scale: 0, rotate: -180 }}
                                          animate={{
                                            scale: 1,
                                            rotate: 0,
                                            transition: {
                                              type: "spring",
                                              stiffness: 800,
                                              damping: 25,
                                              delay: 0.1,
                                            },
                                          }}
                                          className="absolute -top-1 -left-1"
                                        >
                                          <CountryFlag
                                            countryCode={(() => {
                                              const country = Array.isArray(
                                                player.profiles
                                              )
                                                ? player.profiles[0]?.country
                                                : player.profiles?.country;
                                              console.log(
                                                `Player ${player.nickname} country:`,
                                                country
                                              );
                                              return country;
                                            })()}
                                          />
                                        </motion.div>
                                      </motion.div>

                                      {/* Player Name */}
                                      <motion.h3
                                        layout="position"
                                        transition={{
                                          type: "spring",
                                          stiffness: 600,
                                          damping: 30,
                                          mass: 0.8,
                                        }}
                                        className="text-lg font-bold truncate max-w-[160px] sm:max-w-[160px] md:max-w-[160px] lg:max-w-[160px]"
                                      >
                                        {player.nickname}
                                      </motion.h3>
                                    </div>
                                  </div>
                                  <div className="space-y-2">
                                    <div className="flex justify-between items-center text-sm font-medium">
                                      <span className="text-xs">
                                        {player.responsesCount || 0}/
                                        {activeQuestionCount}{" "}
                                        {t("gameControl.questions")}
                                      </span>
                                      <span>{Math.round(progress)}%</span>
                                    </div>
                                    <motion.div
                                      className="w-full bg-gray-200 rounded-full h-4 overflow-hidden"
                                      initial={{ width: 0 }}
                                      animate={{ width: "100%" }}
                                      transition={{ duration: 0.5 }}
                                    >
                                      <motion.div
                                        className={`h-full rounded-full ${
                                          idx === 0
                                            ? "bg-gradient-to-r from-yellow-500 to-yellow-400"
                                            : idx === 1
                                            ? "bg-gradient-to-r from-gray-500 to-gray-400"
                                            : idx === 2
                                            ? "bg-gradient-to-r from-orange-500 to-orange-400"
                                            : "bg-gradient-to-r from-blue-500 to-purple-600"
                                        }`}
                                        initial={{ width: "0%" }}
                                        animate={{ width: `${progress}%` }}
                                        transition={{
                                          type: "spring",
                                          stiffness: 100,
                                          damping: 25,
                                        }}
                                      ></motion.div>
                                    </motion.div>
                                  </div>
                                </motion.div>
                              );
                            })()}
                          </Reorder.Item>
                        ))}
                      </AnimatePresence>
                    </Reorder.Group>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

      </main>
    </div>
  );
}

export default function GamePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <GamePageWithLoading
      animation="zoom"
      customLoadingMessage="Loading game control..."
    >
      <GamePageContent params={params} />
    </GamePageWithLoading>
  );
}

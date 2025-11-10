"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { supabase } from "@/lib/supabase";
import {
  Users,
  Trophy,
  AlertCircle,
  Play,
  ArrowLeft,
  Share2,
  LinkIcon,
  Copy,
  Check,
} from "lucide-react";
import { use } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import Link from "next/link";
import { ChatPanel } from "@/components/ui/chat-panel";
import { GamePageWithLoading } from "@/components/ui/page-with-loading";
import { toast } from "sonner";
import { useI18n } from "@/hooks/use-i18n";
import Image from "next/image";
import BackButton from "@/components/back-button";

interface GameSession {
  id: string;
  quiz_id: string;
  status: string;
  started_at: string | null;
  total_time_minutes: number | null;
  countdown_started_at?: string | null;
  game_pin: string;
  question_limit?: string;
  participants?: any[];
}

interface Quiz {
  id: string;
  title: string;
  description: string;
  questions: Array<{
    id: string;
    question_text: string;
    time_limit: number;
    points: number;
  }>;
}

interface Participant {
  id: string;
  nickname: string;
  score: number;
  started?: string | null; // Changed from joined_at to started
  ended?: string | null; // Added ended field
  profiles?:
    | {
        avatar_url?: string | null;
      }
    | Array<{
        avatar_url?: string | null;
      }>;
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function formatDisplayName(nickname: string) {
  // Ambil kata pertama jika ada spasi
  const firstName = nickname.split(" ")[0];
  // Jika lebih dari 6 huruf, potong dan tambahkan ...
  return firstName.length > 6 ? firstName.substring(0, 6) + "..." : firstName;
}

function PlayGamePageContent({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();
  const participantId = searchParams.get("participant");
  const { t } = useI18n();

  const [gameSession, setGameSession] = useState<GameSession | null>(null);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [gameStarted, setGameStarted] = useState(false);
  const [user, setUser] = useState<any>(null);
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastStatusRef = useRef<string>("");
  const [countdownLeft, setCountdownLeft] = useState<number | null>(null);
  const [shareLink, setShareLink] = useState("");
  const [showFullDescription, setShowFullDescription] = useState(false);
  const [isTextOverflowing, setIsTextOverflowing] = useState(false);
  const descriptionRef = useRef<HTMLParagraphElement>(null);
  const [showLeaveDialog, setShowLeaveDialog] = useState(false);

  // Fungsi utility untuk validasi countdown (maksimal 10 detik)
  const validateCountdown = (seconds: number): number => {
    return Math.min(Math.max(seconds, 0), 10);
  };
  const [linkCopied, setLinkCopied] = useState(false);

  useEffect(() => {
    const getUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setUser(user);
    };

    getUser();
  }, []);

  // Check if description text is overflowing
  useEffect(() => {
    const checkOverflow = () => {
      if (descriptionRef.current && quiz?.description) {
        const element = descriptionRef.current;
        const isOverflowing = element.scrollHeight > element.clientHeight;
        setIsTextOverflowing(isOverflowing);
      }
    };

    // Check overflow when quiz data loads
    if (quiz?.description) {
      setTimeout(checkOverflow, 100); // Small delay to ensure DOM is rendered
    }

    // Check on window resize
    const handleResize = () => {
      if (quiz?.description) {
        setTimeout(checkOverflow, 100);
      }
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [quiz?.description]);

  // Generate share link when gameSession and quiz are available (shorter version)
  useEffect(() => {
    if (gameSession && quiz) {
      const baseUrl =
        typeof window !== "undefined" ? window.location.origin : "";
      const link = `${baseUrl}/join?pin=${gameSession.game_pin}`;
      setShareLink(link);
    }
  }, [gameSession, quiz]);

  // Use refs to prevent infinite loops

  const fetchGameData = useCallback(async () => {
    try {
      // Fetch game session with participants
      const { data: session, error: sessionError } = await supabase
        .from("game_sessions")
        .select("*, participants")
        .eq("id", resolvedParams.id)
        .single();

      if (sessionError) {
        console.error("Session error:", sessionError);
        setError("Game session not found");
        return;
      }

      setGameSession(session);

      // Check if status changed to active and redirect if needed
      if (session.status === "active" && lastStatusRef.current === "waiting") {
        setGameStarted(true);
      }

      // Check if game finished and redirect to results
      if (session.status === "finished") {
        router.push(
          `/results/${resolvedParams.id}?participant=${participantId}`
        );
        return;
      }

      lastStatusRef.current = session.status;

      // Fetch quiz data with questions JSONB
      const { data: quizData, error: quizError } = await supabase
        .from("quizzes")
        .select("id, title, description, questions")
        .eq("id", session.quiz_id)
        .single();

      if (quizError) {
        console.error("Quiz error:", quizError);
        setError("Quiz not found");
        return;
      }

      setQuiz(quizData);

      // Get participants from session JSONB and fetch their profile data
      const participants = session.participants || [];

      // Fetch profile data for each participant who has user_id
      const participantsWithProfiles = await Promise.all(
        participants.map(async (participant: any) => {
          if (participant.user_id) {
            try {
              const { data: profile, error: profileError } = await supabase
                .from("profiles")
                .select("avatar_url, country")
                .eq("id", participant.user_id) // participant.user_id is now XID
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

      const participantsData = participantsWithProfiles.sort(
        (a: any, b: any) => (b.score || 0) - (a.score || 0)
      );

      setParticipants(participantsData);
    } catch (error) {
      console.error("Error fetching game data:", error);
      setError("Failed to load game data");
    }
  }, [resolvedParams.id, participantId, router]);

  // Initial data fetch and periodic check
  useEffect(() => {
    if (!participantId) {
      window.location.href = "/join";
      return;
    }

    // Check if this participant is still valid in the game
    const checkParticipantExists = async () => {
      try {
        const { data: session, error } = await supabase
          .from("game_sessions")
          .select("participants")
          .eq("id", resolvedParams.id)
          .single();

        if (error) {
          console.error("Error checking session:", error);
          return;
        }

        // Check if participant exists in participants JSONB
        const participants = session?.participants || [];
        const participantExists = participants.some(
          (p: any) => p.id === participantId
        );

        // If participant doesn't exist (already kicked), redirect to dashboard
        if (!participantExists) {
          handlePlayerKick();
          return;
        }

        // Otherwise, continue loading the game
        fetchGameData().finally(() => {
          setLoading(false);
          router.prefetch(
            `/play-active/${resolvedParams.id}?participant=${participantId}`
          );
        });
      } catch (err) {
        console.error("Error in checkParticipantExists:", err);
        fetchGameData().finally(() => setLoading(false));
      }
    };

    // Initial check
    checkParticipantExists();

    // Set up a periodic check to ensure participant still exists
    const participantCheckInterval = setInterval(async () => {
      if (!participantId) return;

      try {
        const { data } = await supabase
          .from("game_sessions")
          .select("participants")
          .eq("id", resolvedParams.id)
          .single();

        const participants = data?.participants || [];
        const participantExists = participants.some(
          (p: any) => p.id === participantId
        );

        if (!participantExists) {
          console.log(
            "Participant not found in periodic check, triggering kick handling"
          );
          handlePlayerKick();
        }
      } catch (err) {
        console.error("Error in periodic participant check:", err);
      }
    }, 3000); // Check every 3 seconds

    return () => {
      clearInterval(participantCheckInterval);
    };
  }, [participantId, fetchGameData, router, resolvedParams.id]);

  // Setup real-time subscription for game status changes
  useEffect(() => {
    const channel = supabase
      .channel(`play_game_${resolvedParams.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "game_sessions",
          filter: `id=eq.${resolvedParams.id}`,
        },
        (payload) => {
          console.log("Game session updated:", payload);
          fetchGameData();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "game_sessions",
          filter: `id=eq.${resolvedParams.id}`,
        },
        async (payload) => {
          // Check if participants JSONB was updated and current participant was removed
          const newParticipants = payload.new?.participants || [];
          const participantExists = newParticipants.some(
            (p: any) => p.id === participantId
          );

          if (!participantExists) {
            console.log("Participant no longer exists in participants JSONB");
            handlePlayerKick();
            return;
          }

          // Otherwise update the game data as normal
          fetchGameData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [resolvedParams.id, fetchGameData, participantId, router]);

  // Function to handle player being kicked
  const handlePlayerKick = () => {
    // Store kicked status in localStorage for dashboard to display
    if (typeof window !== "undefined") {
      localStorage.setItem("player_kicked", "true");

      // Use both methods to ensure redirection works
      try {
        // Method 1: Direct location change
        window.location.href = "/dashboard";

        // Method 2: Fallback to router push after a short delay
        setTimeout(() => {
          router.push("/dashboard");
        }, 100);
      } catch (error) {
        console.error("Error during redirection:", error);
        // Final fallback
        window.location.replace("/dashboard");
      }
    }
  };

  // Setup polling for waiting games
  useEffect(() => {
    // Clear existing poll
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }

    if (gameSession?.status === "waiting") {
      pollIntervalRef.current = setInterval(fetchGameData, 3000);
    }

    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
    };
  }, [gameSession?.status, fetchGameData]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (
      gameSession?.status === "active" &&
      gameSession?.started_at &&
      gameSession?.countdown_started_at &&
      participantId
    ) {
      router.prefetch(
        `/play-active/${resolvedParams.id}?participant=${participantId}`
      );
      const startTime = new Date(gameSession.started_at).getTime();
      const now = Date.now();
      const timeLeft = Math.ceil((startTime - now) / 1000);

      // Validasi countdown tidak lebih dari 10 detik dan tidak negatif
      const validatedTimeLeft = validateCountdown(timeLeft);
      setCountdownLeft(validatedTimeLeft);

      // Gunakan kombinasi timer lokal dan sinkronisasi periodik dengan server
      const interval = setInterval(() => {
        // Update countdown berdasarkan waktu aktual dari server
        const currentTime = Date.now();
        const remainingTime = Math.ceil((startTime - currentTime) / 1000);
        const validatedRemaining = validateCountdown(remainingTime);

        setCountdownLeft(validatedRemaining);

        // Jika countdown sudah habis, hentikan timer
        if (validatedRemaining <= 0) {
          clearInterval(interval);
        }
      }, 1000);

      return () => clearInterval(interval);
    }
  }, [gameSession, participantId, resolvedParams.id, router]);

  useEffect(() => {
    if (countdownLeft === 0) {
      router.push(
        `/play-active/${resolvedParams.id}?participant=${participantId}`
      );
    }
  }, [countdownLeft, participantId, resolvedParams.id, router]);

  const handleLeaveClick = () => {
    setShowLeaveDialog(true);
  };

  const confirmLeaveGame = async () => {
    if (!participantId || !gameSession) return;

    try {
      // Remove participant from participants JSONB
      const currentParticipants = gameSession.participants || [];
      const updatedParticipants = currentParticipants.filter(
        (p: any) => p.id !== participantId
      );

      const { error } = await supabase
        .from("game_sessions")
        .update({
          participants: updatedParticipants,
        })
        .eq("id", gameSession.id);

      if (error) throw error;

      // Close dialog
      setShowLeaveDialog(false);

      // Arahkan ke dashboard menggunakan window.location untuk konsistensi
      toast.success(t("waitingRoomPlayer.toast.leftRoom"), {
        position: "top-center",
        duration: 3000,
      });

      window.location.href = "/dashboard";
    } catch (error) {
      console.error("Error leaving game:", error);
      toast.error(t("waitingRoomPlayer.toast.failedToLeave"), {
        position: "top-center",
        duration: 3000,
      });
    }
  };

  const copyShareLink = async () => {
    if (!shareLink) return;

    try {
      await navigator.clipboard.writeText(shareLink);
      setLinkCopied(true);
      toast.success(t("waitingRoomPlayer.toast.linkCopied"));
      setTimeout(() => setLinkCopied(false), 2000);
    } catch (error) {
      console.error("Failed to copy link:", error);
      toast.error(t("waitingRoomPlayer.toast.failedToCopy"));
    }
  };

  const shareToWhatsApp = () => {
    const shortLink = `${window.location.origin}/join?pin=${gameSession?.game_pin}`;
    const message = `🎯 *GameforSmart*\n*${quiz?.title}*\n\nLet's play quiz together! 🎮\nTest your knowledge and win prizes!\n\n📌 PIN: *${gameSession?.game_pin}*\n\nClick link to join:\n${shortLink}\n\n🏆 Free & Fun!`;
    const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(whatsappUrl, "_blank");
  };

  const shareToTelegram = () => {
    const shortLink = `${window.location.origin}/join?pin=${gameSession?.game_pin}`;
    const message = `🎯 GameforSmart - ${quiz?.title}\n\nLet's play quiz together! 🎮\nTest your knowledge and win prizes!\n\nPIN: ${gameSession?.game_pin}\n\nJoin now: ${shortLink}\n\n🏆 Free & Fun!`;
    const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(
      shortLink
    )}&text=${encodeURIComponent(message)}`;
    window.open(telegramUrl, "_blank");
  };

  // if (loading) {
  //   return (
  //     <div className="min-h-screen bg-gradient-to-br from-[#105981] via-[#09799E] to-[#58B8CE] flex items-center justify-center">
  //       <div className="text-center text-white">
  //         <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-white mx-auto mb-6"></div>
  //         <h2 className="text-2xl font-bold mb-2">Memuat Game...</h2>
  //         <p className="text-white/80">Mohon tunggu sebentar</p>
  //       </div>
  //     </div>
  //   );
  // }

  if (error) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <Card className="w-full max-w-md shadow-lg rounded-xl">
          <CardContent className="p-8 text-center">
            <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              {t("waitingRoomPlayer.error.title")}
            </h2>
            <p className="text-gray-600 mb-4">{error}</p>
            <Button
              onClick={() => router.push("/join")}
              className="bg-purple-600 hover:bg-purple-700"
            >
              {t("waitingRoomPlayer.error.backToJoin")}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!gameSession || !quiz) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <Card className="w-full max-w-md shadow-lg rounded-xl">
          <CardContent className="p-8 text-center">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              {t("waitingRoomPlayer.error.gameNotFound")}
            </h2>
            <Button
              onClick={() => router.push("/join")}
              className="bg-purple-600 hover:bg-purple-700"
            >
              {t("waitingRoomPlayer.error.backToJoin")}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-blue-50 to-indigo-100 text-gray-900">
      {gameSession.status === "active" &&
      countdownLeft !== null &&
      countdownLeft > 0 ? (
        <div className="min-h-screen flex items-center justify-center relative overflow-hidden">
          {/* Background decorative elements */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className="absolute -top-40 -right-40 w-80 h-80 bg-purple-300 rounded-full mix-blend-multiply filter blur-xl opacity-30 animate-pulse"></div>
            <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-blue-300 rounded-full mix-blend-multiply filter blur-xl opacity-30 animate-pulse animation-delay-2000"></div>
            <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-gradient-to-r from-purple-400 to-blue-400 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-pulse"></div>
          </div>

          <Card className="bg-white/90 backdrop-blur-sm shadow-2xl rounded-3xl border-0 p-12 text-center relative z-10 max-w-md mx-auto">
            <CardContent className="space-y-6">
              <div className="relative">
                <div className="absolute inset-0 bg-gradient-to-r from-purple-600 to-blue-600 rounded-full blur-lg opacity-40 animate-pulse"></div>
                <div className="relative w-24 h-24 mx-auto bg-gradient-to-br from-purple-100 to-blue-100 rounded-full flex items-center justify-center border-4 border-white shadow-xl">
                  <span className="text-3xl font-bold bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent">
                    {countdownLeft}
                  </span>
                </div>
              </div>
              <div className="space-y-2">
                <h2 className="text-3xl font-bold bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent">
                  {t("waitingRoomPlayer.countdown.title", {
                    seconds: countdownLeft,
                  })}
                </h2>
                <p className="text-gray-600 text-lg">
                  {t("waitingRoomPlayer.countdown.subtitle")}
                </p>
              </div>
            </CardContent>
          </Card>

          <style jsx global>{`
            .animation-delay-2000 {
              animation-delay: 2s;
            }
          `}</style>
        </div>
      ) : (
        <div className="flex flex-col min-h-screen">
          <header className="bg-white/80 backdrop-blur-sm border-b border-white/20 shadow-sm">
            <div className="flex items-center justify-start gap-4 px-4 py-4 md:px-6 lg:px-8">
              {/* Tombol Kembali */}
              <BackButton onClick={handleLeaveClick} />
              <div className="flex items-center justify-center h-10 w-auto">
                <Image
                  src="/images/gameforsmartlogo.png"
                  alt="GameForSmart Logo"
                  width={128}
                  height={128}
                  className="w-full h-full object-contain"
                />
              </div>
            </div>
          </header>

          <main className="container mx-auto px-4 py-8 md:py-12 lg:py-16 flex-grow">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              {/* Left Column - Quiz Info */}
              <div className="md:col-span-5 lg:col-span-4 space-y-6">
                <Card className="bg-white/80 backdrop-blur-sm shadow-xl rounded-2xl border-0 overflow-hidden">
                  <div className="bg-gradient-to-r from-purple-600 to-blue-600 p-6 pb-2 text-white">
                    <CardTitle className="text-xl font-bold text-center mb-2">
                      {quiz.title}
                    </CardTitle>
                    {quiz.description && (
                      <div className="space-y-2">
                        <p
                          ref={descriptionRef}
                          className={`text-purple-100 text-center text-sm opacity-90 ${
                            showFullDescription ? "" : "line-clamp-1"
                          }`}
                        >
                          {quiz.description}
                        </p>
                        {/* Tombol See more/less yang muncul jika teks overflow */}
                        {((quiz.description && quiz.description.length > 50) ||
                          isTextOverflowing ||
                          showFullDescription) && (
                          <div className="flex justify-center">
                            <button
                              onClick={() =>
                                setShowFullDescription(!showFullDescription)
                              }
                              className="text-xs text-purple-200 hover:text-white bg-purple-700/50 px-2 py-1 rounded transition-colors duration-200"
                            >
                              {showFullDescription ? "See less" : "See more"}
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  <CardContent className="p-2">
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="p-2 bg-gradient-to-br from-purple-50 to-purple-100 rounded-xl border border-purple-200">
                        <div className="text-2xl font-bold text-purple-600 mb-1">
                          {gameSession?.question_limit &&
                          gameSession.question_limit !== "all"
                            ? `${gameSession.question_limit}`
                            : quiz?.questions?.length || "-"}
                        </div>
                        <div className="text-xs text-purple-600 font-medium">
                          {t("waitingRoomPlayer.quiz.questions")}
                        </div>
                      </div>
                      <div className="p-2 bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl border border-blue-200">
                        <div className="text-2xl font-bold text-blue-600 mb-1">
                          {participants.length}
                        </div>
                        <div className="text-xs text-blue-600 font-medium">
                          {t("waitingRoomPlayer.quiz.players")}
                        </div>
                      </div>
                      <div className="p-2 bg-gradient-to-br from-green-50 to-green-100 rounded-xl border border-green-200">
                        <div className="text-2xl font-bold text-green-600 mb-1">
                          {gameSession.total_time_minutes || "-"}
                        </div>
                        <div className="text-xs text-green-600 font-medium">
                          {t("waitingRoomPlayer.quiz.minutes")}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Game Status */}
                {gameSession.status === "waiting" && countdownLeft === null && (
                  <Card className="bg-white/80 backdrop-blur-sm shadow-xl rounded-2xl border-0 overflow-hidden">
                    <CardContent className="p-4 md:p-8 text-center space-y-3 md:space-y-6">
                      <div className="flex justify-center mb-2 md:mb-4">
                        <div className="relative">
                          <div className="absolute inset-0 bg-gradient-to-r from-purple-600 to-blue-600 rounded-full blur-lg opacity-30 animate-pulse"></div>
                          <div className="relative p-3 md:p-6 bg-gradient-to-br from-purple-100 to-blue-100 rounded-full border-2 md:border-4 border-white shadow-lg">
                            <Play className="w-8 h-8 md:w-12 md:h-12 text-purple-600" />
                          </div>
                        </div>
                      </div>
                      <div className="space-y-2 md:space-y-3">
                        <h2 className="text-xl md:text-2xl lg:text-3xl font-bold bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent">
                          {t("waitingRoomPlayer.waiting.title")}
                        </h2>
                      </div>
                      <div>
                        <p className="text-xs md:text-sm text-gray-600 mb-1">
                          {t("waitingRoomPlayer.waiting.gamePin")}
                        </p>
                        <p className="text-xl md:text-2xl font-bold text-purple-600 tracking-wider">
                          {gameSession.game_pin}
                        </p>
                      </div>

                      {/* Share Link Section */}
                      {shareLink && (
                        <div className=" border-purple-100 pt-0 space-y-1.5 md:space-y-2">
                          {/* Link Display and Copy */}
                          <div className="flex items-center gap-1.5 md:gap-2 p-2 md:p-3 bg-gradient-to-r from-gray-50 to-gray-100 rounded-xl border border-gray-200 max-w-md mx-auto shadow-sm">
                            <LinkIcon className="w-3.5 h-3.5 md:w-4 md:h-4 text-gray-400 flex-shrink-0" />
                            <div className="flex-1 min-w-0">
                              <p className="text-[10px] md:text-xs text-gray-600 truncate font-mono">
                                {shareLink}
                              </p>
                            </div>
                            <Button
                              onClick={copyShareLink}
                              variant="ghost"
                              size="sm"
                              className="h-6 md:h-8 px-1.5 md:px-2 text-purple-600 hover:bg-purple-50 rounded-lg"
                            >
                              {linkCopied ? (
                                <Check className="w-3.5 h-3.5 md:w-4 md:h-4" />
                              ) : (
                                <Copy className="w-3.5 h-3.5 md:w-4 md:h-4" />
                              )}
                            </Button>
                          </div>

                          {/* Share Buttons */}
                          <div className="flex gap-2 md:gap-3 justify-center">
                            <Button
                              onClick={shareToWhatsApp}
                              variant="outline"
                              size="sm"
                              className="h-8 md:h-10 px-2.5 md:px-4 text-xs md:text-sm bg-green-50 border-green-200 text-green-700 hover:bg-green-100 hover:border-green-300"
                            >
                              <svg
                                className="w-3.5 h-3.5 md:w-4 md:h-4 mr-1.5 md:mr-2"
                                viewBox="0 0 24 24"
                                fill="currentColor"
                              >
                                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893A11.821 11.821 0 0020.885 3.488" />
                              </svg>
                              {t("waitingRoomPlayer.share.whatsapp")}
                            </Button>

                            <Button
                              onClick={shareToTelegram}
                              variant="outline"
                              size="sm"
                              className="h-8 md:h-10 px-2.5 md:px-4 text-xs md:text-sm bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100 hover:border-blue-300"
                            >
                              <svg
                                className="w-3.5 h-3.5 md:w-4 md:h-4 mr-1.5 md:mr-2"
                                viewBox="0 0 24 24"
                                fill="currentColor"
                              >
                                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 00-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z" />
                              </svg>
                              {t("waitingRoomPlayer.share.telegram")}
                            </Button>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}
              </div>

              {/* Right Column - Leaderboard */}
              <div className="md:col-span-7 lg:col-span-8">
                <Card className="bg-white/80 backdrop-blur-sm shadow-xl rounded-2xl border-0 h-full overflow-hidden">
                  <div className="bg-gradient-to-r from-indigo-500 to-purple-600 p-6 text-white">
                    <CardTitle className="text-xl font-bold flex items-center gap-2">
                      <Users className="w-5 h-5" />
                      {t("waitingRoomPlayer.participants.title")}
                    </CardTitle>
                  </div>
                  <CardContent className="p-6">
                    {participants.length === 0 ? (
                      <div className="text-center py-12 text-gray-500">
                        <div className="relative mb-6">
                          <div className="absolute inset-0 bg-gradient-to-r from-purple-400 to-blue-400 rounded-full blur-xl opacity-20"></div>
                          <div className="relative p-6 bg-gradient-to-br from-gray-50 to-gray-100 rounded-full border-4 border-white shadow-lg mx-auto w-fit">
                            <Users className="w-8 h-8 text-gray-400" />
                          </div>
                        </div>
                        <p className="text-lg font-medium text-gray-400">
                          {t("waitingRoomPlayer.participants.emptyMessage")}
                        </p>
                        <p className="text-sm text-gray-400 mt-1">
                          {t("waitingRoomPlayer.participants.shareInvite")}
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                        {participants.map((participant, index) => (
                          <div
                            key={participant.id}
                            className="relative flex items-center gap-3 p-4 rounded-xl border transition-all duration-200 hover:scale-105 hover:shadow-lg bg-gradient-to-br from-blue-50 to-indigo-50 border-blue-200"
                          >
                            {participant.id === participantId && (
                              <div className="absolute -top-2 -right-2 bg-gradient-to-r from-purple-500 to-blue-500 text-white text-xs px-2 py-1 rounded-full shadow-md">
                                {t("waitingRoomPlayer.participants.you")}
                              </div>
                            )}
                            <Avatar
                              className={`h-12 w-12 border-2 shadow-md ${
                                index === 0
                                  ? "border-yellow-300"
                                  : index === 1
                                  ? "border-gray-300"
                                  : index === 2
                                  ? "border-orange-300"
                                  : "border-blue-300"
                              }`}
                            >
                              {(() => {
                                // Extract avatar URL from profiles
                                let avatarUrl = null;

                                if (participant.profiles) {
                                  if (Array.isArray(participant.profiles)) {
                                    avatarUrl =
                                      participant.profiles[0]?.avatar_url;
                                  } else {
                                    avatarUrl = participant.profiles.avatar_url;
                                  }
                                }

                                // Show AvatarImage if we have a valid URL
                                if (avatarUrl && avatarUrl.trim() !== "") {
                                  return (
                                    <AvatarImage
                                      src={avatarUrl}
                                      alt={participant.nickname}
                                      className="object-cover w-full h-full"
                                    />
                                  );
                                }

                                return null;
                              })()}
                              <AvatarFallback className="bg-white text-purple-600 text-sm font-semibold">
                                {getInitials(participant.nickname)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex-1 min-w-0">
                              <p
                                className={`font-semibold text-gray-800 ${
                                  participant.id === participantId
                                    ? "text-purple-700"
                                    : ""
                                }`}
                              >
                                {formatDisplayName(participant.nickname)}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          </main>
        </div>
      )}

      {/* Leave Confirmation Dialog */}
      <Dialog open={showLeaveDialog} onOpenChange={setShowLeaveDialog}>
        <DialogContent className="sm:max-w-md gap-0">
          <DialogHeader className="mb-0 pb-0 border-b-0">
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <AlertCircle className="w-5 h-5" />
              Keluar dari Waiting Room?
            </DialogTitle>
            <DialogDescription>
              Apakah Anda yakin ingin keluar dari waiting room?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col sm:flex-row gap-2 mt-4">
            <Button
              variant="outline"
              onClick={() => setShowLeaveDialog(false)}
              className="w-full sm:w-auto"
            >
              Batal
            </Button>
            <Button
              onClick={confirmLeaveGame}
              className="w-full sm:w-auto bg-red-600 hover:bg-red-700 text-white"
            >
              Keluar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function PlayGamePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <GamePageWithLoading
      animation="zoom"
      customLoadingMessage="Loading game room..."
    >
      <PlayGamePageContent params={params} />
    </GamePageWithLoading>
  );
}

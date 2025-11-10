"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/lib/supabase";
import { QRCodeSVG } from "qrcode.react";
import { GroupSelectionDialog } from "@/components/groups/group-selection-dialog";
import { InvitePlayerDialog } from "@/components/game/invite-player-dialog";

import {
  motion,
  useTransform,
  AnimatePresence,
  useMotionValue,
  useSpring,
  useAnimation,
} from "framer-motion";

import {
  ArrowLeft,
  Play,
  Users,
  Copy,
  Check,
  Slack,
  AlertCircle,
  User,
  Globe,
  Lock,
  Clock,
  ArrowBigLeft,
  UserX,
  X,
  Share2,
  LinkIcon,
  ExternalLink,
  Settings,
  Flag,
  ChevronLeft,
  ChevronRight,
  UserPlus,
} from "lucide-react";
import Link from "next/link";
import { use } from "react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

// Import flag-icons CSS
import "flag-icons/css/flag-icons.min.css";
import { GamePageWithLoading } from "@/components/ui/page-with-loading";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useI18n } from "@/hooks/use-i18n";
import { generateXID, isValidXID } from "@/lib/id-generator";
import Image from "next/image";

// Helper function to render country flag using flag-icons (consistent with game control)
const CountryFlag = ({
  countryCode,
}: {
  countryCode: string | null | undefined;
}) => {
  // For testing: if no country, use Indonesia as default
  const flagCode = countryCode && countryCode !== "none" ? countryCode : "id";

  return (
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
    />
  );
};

interface Quiz {
  id: string;
  title: string;
  description: string | null;
  is_public: boolean;
  creator_id: string;
  questions: Array<{
    id: string;
    question_text: string;
    time_limit: number;
    points: number;
  }>;
  profiles: {
    username: string;
    avatar_url: string | null;
  };
}

interface GameSession {
  id: string;
  game_pin: string;
  status: string;
  total_time_minutes: number | null;
  countdown_started_at?: number | null;
  game_end_mode?: "first_finish" | "wait_timer"; // Game end setting
  allow_join_after_start?: boolean; // Allow players to join after game starts
  question_limit?: string; // Jumlah soal yang akan ditampilkan
  application?: string; // Source application identifier
  current_questions?: Array<{
    id: string;
    question_text: string;
    time_limit: number;
    points: number;
    answers: Array<{
      id: string;
      answer_text: string;
      is_correct: boolean;
    }>;
  }>; // Soal yang dipilih untuk session ini
  participants: Array<{
    id: string;
    nickname: string;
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
  }>;
}

interface SupabaseQuizResponse {
  id: string;
  title: string;
  description: string | null;
  is_public: boolean;
  creator_id: string;
  questions: Array<{
    id: string;
    question_text: string;
    time_limit: number;
    points: number;
  }>;
  profiles: {
    username: string;
    avatar_url: string | null;
  };
}

function HostGamePageContent({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const { user, loading } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [gameSession, setGameSession] = useState<GameSession | null>(null);
  const [copied, setCopied] = useState(false);
  const [showTimeSetup, setShowTimeSetup] = useState(false);
  const [showSettingsDialog, setShowSettingsDialog] = useState(false);
  const [totalTimeMinutes, setTotalTimeMinutes] = useState<number>(10);
  const [timeUnit, setTimeUnit] = useState<"minutes" | "hours">("minutes"); // Selected time unit
  const [timeValue, setTimeValue] = useState<number>(10); // Time value input by user
  const [gameEndMode, setGameEndMode] = useState<"first_finish" | "wait_timer">(
    "first_finish"
  ); // Game end mode state
  const [allowJoinAfterStart, setAllowJoinAfterStart] =
    useState<boolean>(false); // Allow players to join after game starts
  const [questionLimit, setQuestionLimit] = useState<string>("all"); // Number of questions to display
  const [isLoadingTimeout, setIsLoadingTimeout] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [activeTab, setActiveTab] = useState<"settings" | "players">(
    "settings"
  );
  const [showFullDescription, setShowFullDescription] = useState(false);
  const [isTextOverflowing, setIsTextOverflowing] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);
  const [showInvitationDialog, setShowInvitationDialog] = useState(false);
  const [showGroupInviteDialog, setShowGroupInviteDialog] = useState(false);
  const [showPlayerInviteDialog, setShowPlayerInviteDialog] = useState(false);
  const [showQRDialog, setShowQRDialog] = useState(false);
  const descriptionRef = useRef<HTMLDivElement>(null);

  // Animation controls
  const springConfig = { stiffness: 100, damping: 5 };
  const x = useMotionValue(0);
  const rotate = useSpring(
    useTransform(x, [-100, 100], [-15, 15]),
    springConfig
  );
  const translateX = useSpring(
    useTransform(x, [-100, 100], [-20, 20]),
    springConfig
  );

  // Card animations
  const cardAnimation = useAnimation();
  const settingsAnimation = useAnimation();
  const playersAnimation = useAnimation();
  const [error, setError] = useState<{
    type:
      | "permission"
      | "not_found"
      | "no_questions"
      | "connection"
      | "unknown";
    message: string;
    details?: string;
  } | null>(null);
  const hasCreatedSession = useRef(false);
  const [countdownLeft, setCountdownLeft] = useState<number | null>(null);
  const countdownDuration = 10; // 10 seconds

  // Utility function for countdown validation
  const validateCountdown = (seconds: number): number => {
    return Math.min(Math.max(seconds, 0), 10);
  };
  const [hostParticipantId, setHostParticipantId] = useState<string | null>(
    null
  );
  const [userProfile, setUserProfile] = useState<{
    username: string;
    avatar_url: string | null;
  } | null>(null);
  const [kickDialogOpen, setKickDialogOpen] = useState(false);
  const [participantToKick, setParticipantToKick] = useState<{
    id: string;
    nickname: string;
  } | null>(null);
  const [shareLink, setShareLink] = useState("");
  const [linkCopied, setLinkCopied] = useState(false);

  // Carousel states
  const [currentSlide, setCurrentSlide] = useState(0);
  const [itemsPerPage, setItemsPerPage] = useState(3); // default for sm

  // Responsive items per page
  useEffect(() => {
    const updateItemsPerPage = () => {
      const width = window.innerWidth;
      if (width >= 1024) {
        // lg
        setItemsPerPage(5);
      } else if (width >= 768) {
        // md
        setItemsPerPage(3);
      } else {
        // sm
        setItemsPerPage(3);
      }
    };

    updateItemsPerPage();
    window.addEventListener("resize", updateItemsPerPage);
    return () => window.removeEventListener("resize", updateItemsPerPage);
  }, []);

  // Reset carousel when participants change
  useEffect(() => {
    setCurrentSlide(0);
  }, [gameSession?.participants?.length]);

  // Carousel navigation functions
  const totalSlides = Math.max(
    0,
    Math.ceil((gameSession?.participants?.length || 0) / itemsPerPage)
  );
  const canGoNext = currentSlide < totalSlides - 1;
  const canGoPrev = currentSlide > 0;

  const nextSlide = () => {
    if (canGoNext) {
      setCurrentSlide((prev) => prev + 1);
    }
  };

  const prevSlide = () => {
    if (canGoPrev) {
      setCurrentSlide((prev) => prev - 1);
    }
  };

  const goToSlide = (slideIndex: number) => {
    if (slideIndex >= 0 && slideIndex < totalSlides) {
      setCurrentSlide(slideIndex);
    }
  };

  useEffect(() => {
    if (user && !gameSession) {
      // Check if there's an existing session for this quiz
      const checkExistingSession = async () => {
        try {
          console.log("🔍 Checking for existing game session...");

          // Fetch quiz data first to ensure we have it regardless of session status
          if (!quiz) {
            try {
              console.log("🔄 Fetching quiz data first...");
              const { data: quizData, error: quizError } = await supabase
                .from("quizzes")
                .select(
                  `
                  id,
                  title,
                  description,
                  is_public,
                  creator_id,
                  questions,
                  profiles!quizzes_creator_id_fkey (
                    username,
                    avatar_url
                  )
                `
                )
                .eq("id", resolvedParams.id)
                .single();

              if (quizError) {
                console.error("❌ Error fetching quiz data:", quizError);
              } else if (quizData) {
                console.log("✅ Successfully fetched quiz data");
                // Check if profiles is an array or object
                const profileData = Array.isArray(quizData.profiles)
                  ? quizData.profiles[0]
                  : quizData.profiles;

                setQuiz({
                  id: quizData.id,
                  title: quizData.title,
                  description: quizData.description,
                  is_public: quizData.is_public,
                  creator_id: quizData.creator_id,
                  questions: quizData.questions || [],
                  profiles: {
                    username: profileData?.username || "Unknown",
                    avatar_url: profileData?.avatar_url || null,
                  },
                });
              }
            } catch (quizFetchError) {
              console.error("❌ Failed to fetch quiz data:", quizFetchError);
            }
          }

          // First check if we have a session ID in localStorage
          let savedSessionId;
          try {
            savedSessionId = localStorage.getItem(
              `host_session_${resolvedParams.id}`
            );
            console.log(
              "📌 Saved session ID from localStorage:",
              savedSessionId
            );
          } catch (e) {
            console.error("❌ Error accessing localStorage:", e);
            savedSessionId = null;
          }

          let existingSession = null;

          // Try to get the session by ID from localStorage first
          if (savedSessionId) {
            console.log(
              "🔄 Attempting to fetch session with ID:",
              savedSessionId
            );

            // Validate session ID format (should be XID)
            if (!isValidXID(savedSessionId)) {
              console.log(
                "🧹 Invalid session ID format (not XID), clearing localStorage:",
                savedSessionId
              );
              try {
                localStorage.removeItem(`host_session_${resolvedParams.id}`);
                console.log("🧹 Cleared invalid session ID from localStorage");
              } catch (e) {
                console.error("❌ Error clearing localStorage:", e);
              }
              savedSessionId = null;
            }
          }

          // Try to fetch session if we have a valid session ID
          if (savedSessionId) {
            try {
              const { data: sessionById, error: sessionError } = await supabase
                .from("game_sessions")
                .select("*, current_questions")
                .eq("id", savedSessionId)
                .single();

              if (sessionError) {
                console.error("❌ Error fetching session by ID:", sessionError);
                console.error(
                  "❌ Attempted to fetch session ID:",
                  savedSessionId
                );
                console.error(
                  "❌ Full error details:",
                  JSON.stringify(sessionError, null, 2)
                );

                // Clear invalid session ID from localStorage
                try {
                  localStorage.removeItem(`host_session_${resolvedParams.id}`);
                  console.log(
                    "🧹 Cleared invalid session ID from localStorage"
                  );
                } catch (e) {
                  console.error("❌ Error clearing localStorage:", e);
                }
              } else if (sessionById && sessionById.status === "waiting") {
                existingSession = sessionById;
                console.log(
                  "✅ Found active session from localStorage:",
                  existingSession
                );
              } else if (sessionById) {
                console.log(
                  "ℹ️ Found session but status is not 'waiting':",
                  sessionById.status
                );
                // If session exists but is not waiting, clear localStorage
                try {
                  localStorage.removeItem(`host_session_${resolvedParams.id}`);
                } catch (e) {
                  console.error("❌ Error clearing localStorage:", e);
                }
              }
            } catch (error) {
              console.error("❌ Error in session fetch by ID:", error);
            }
          }

          // If no session found by ID, try to find any waiting session for this quiz
          if (!existingSession) {
            console.log(
              "🔄 Looking for any waiting session for quiz:",
              resolvedParams.id
            );
            try {
              // Get user's profile XID first
              const { data: profileData, error: profileError } = await supabase
                .from("profiles")
                .select("id")
                .eq("auth_user_id", user.id)
                .single();

              if (profileError || !profileData?.id) {
                console.error(
                  "Could not find profile for user:",
                  user.id,
                  profileError
                );
                return;
              }

              // Cari session yang dibuat oleh user ini saja (waiting room protection)
              const { data: sessionByQuiz, error: quizSessionError } =
                await supabase
                  .from("game_sessions")
                  .select("*, current_questions")
                  .eq("quiz_id", resolvedParams.id)
                  .eq("host_id", profileData.id) // Use profile XID instead of auth UUID
                  .eq("status", "waiting")
                  .order("created_at", { ascending: false })
                  .limit(1)
                  .maybeSingle(); // Menggunakan maybeSingle alih-alih single untuk menghindari error jika tidak ada hasil

              if (quizSessionError) {
                console.error(
                  "❌ Error fetching session by quiz:",
                  quizSessionError
                );
              } else if (sessionByQuiz) {
                existingSession = sessionByQuiz;
                console.log(
                  "✅ Found existing session by quiz:",
                  existingSession
                );

                // Save this session ID to localStorage for future reference
                try {
                  localStorage.setItem(
                    `host_session_${resolvedParams.id}`,
                    sessionByQuiz.id
                  );
                } catch (e) {
                  console.error("❌ Error saving to localStorage:", e);
                }
              }
            } catch (error) {
              console.error("❌ Error in session fetch by quiz:", error);
            }
          }

          if (existingSession) {
            console.log("✅ Found existing session:", existingSession);
            // Load existing session with participants from JSONB
            const participants = existingSession.participants || [];
            const currentQuestions = existingSession.current_questions || [];

            setGameSession({
              id: existingSession.id,
              game_pin: existingSession.game_pin,
              status: existingSession.status,
              total_time_minutes: existingSession.total_time_minutes,
              countdown_started_at: existingSession.countdown_started_at,
              game_end_mode: existingSession.game_end_mode || gameEndMode,
              allow_join_after_start:
                existingSession.allow_join_after_start || allowJoinAfterStart,
              question_limit: existingSession.question_limit || questionLimit,
              current_questions: currentQuestions,
              participants: participants || [],
            });

            if (existingSession.total_time_minutes) {
              setTotalTimeMinutes(existingSession.total_time_minutes);
              // Set timeValue dan timeUnit berdasarkan total_time_minutes
              if (
                existingSession.total_time_minutes >= 60 &&
                existingSession.total_time_minutes % 60 === 0
              ) {
                setTimeUnit("hours");
                setTimeValue(existingSession.total_time_minutes / 60);
              } else {
                setTimeUnit("minutes");
                setTimeValue(existingSession.total_time_minutes);
              }
            }

            if (existingSession.game_end_mode) {
              setGameEndMode(existingSession.game_end_mode);
            }

            if (existingSession.allow_join_after_start !== null) {
              setAllowJoinAfterStart(existingSession.allow_join_after_start);
            }

            if (existingSession.question_limit) {
              setQuestionLimit(existingSession.question_limit);
            }

            hasCreatedSession.current = true;
          } else if (!hasCreatedSession.current) {
            // Create new session only if no existing session found and we haven't created one yet
            hasCreatedSession.current = true;
            fetchQuizAndGameSession();
          }
        } catch (error) {
          console.error("❌ Error checking existing session:", error);

          // If error occurs during check but we have quiz data, just try to create a new session
          if (!hasCreatedSession.current) {
            hasCreatedSession.current = true;
            fetchQuizAndGameSession();
          } else {
            // If we've already tried to create a session but still have issues,
            // force the loading timeout to show error message
            setIsLoadingTimeout(true);
          }
        }
      };

      checkExistingSession();
    }
  }, [user, gameSession, resolvedParams.id]);

  useEffect(() => {
    if (!user && !loading) {
      router.push("/dashboard");
      return;
    }
    if (user) {
      fetchUserProfile();
    }
  }, [user, router, loading]);

  useEffect(() => {
    if (gameSession) {
      // Save session ID to localStorage for persistence across refreshes
      localStorage.setItem(`host_session_${resolvedParams.id}`, gameSession.id);

      // Generate share link (shorter version)
      const baseUrl =
        typeof window !== "undefined" ? window.location.origin : "";
      const link = `${baseUrl}/join?pin=${gameSession.game_pin}`;
      setShareLink(link);

      fetchParticipants();

      const channel = supabase
        .channel(`game_${gameSession.id}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "game_participants",
            filter: `session_id=eq.${gameSession.id}`,
          },
          (payload) => {
            console.log("Participant change detected:", payload);
            fetchParticipants();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [gameSession, resolvedParams.id]);

  // Deteksi jika teks deskripsi overflow
  // Set default question limit based on question count
  useEffect(() => {
    if (quiz?.questions) {
      // Jika jumlah soal <= 5, default ke "all"
      if (quiz.questions.length <= 5) {
        setQuestionLimit("all");
      }
      // Jika jumlah soal > 10, default ke "10"
      else if (quiz.questions.length > 10) {
        setQuestionLimit("10");
      }
      // Jika jumlah soal antara 5 dan 10, default ke "all"
      else {
        setQuestionLimit("all");
      }
    }
  }, [quiz?.questions]);

  // Calculate totalTimeMinutes based on timeValue and timeUnit
  useEffect(() => {
    if (timeUnit === "minutes") {
      setTotalTimeMinutes(timeValue);
    } else if (timeUnit === "hours") {
      setTotalTimeMinutes(timeValue * 60);
    }
  }, [timeValue, timeUnit]);

  // Handle hydration
  useEffect(() => {
    setIsHydrated(true);
  }, []);

  // Helper function untuk mendeteksi text overflow dengan multiple methods
  const checkTextOverflow = useCallback(() => {
    // Jangan jalankan deteksi sebelum hydration selesai
    if (!isHydrated) return false;

    const element = descriptionRef.current;
    if (!element) return false;

    const paragraph = element.querySelector("p");
    if (!paragraph) return false;

    try {
      // Method 1: Simple scroll check (fallback)
      const simpleHorizontalOverflow =
        paragraph.scrollWidth > paragraph.clientWidth;
      const simpleVerticalOverflow =
        paragraph.scrollHeight > paragraph.clientHeight;

      // Method 2: Clone element without line-clamp
      const tempElement = paragraph.cloneNode(true) as HTMLElement;
      tempElement.style.position = "absolute";
      tempElement.style.visibility = "hidden";
      tempElement.style.height = "auto";
      tempElement.style.maxHeight = "none";
      tempElement.style.webkitLineClamp = "none";
      tempElement.style.webkitBoxOrient = "unset";
      tempElement.style.display = "block";
      tempElement.style.overflow = "visible";
      tempElement.style.width = paragraph.clientWidth + "px";
      tempElement.className = tempElement.className.replace(
        /line-clamp-\d+/g,
        ""
      );

      document.body.appendChild(tempElement);

      const actualHeight = tempElement.scrollHeight;
      const clampedHeight = paragraph.clientHeight;

      document.body.removeChild(tempElement);

      // Method 3: Text length heuristic (backup)
      const textLength = quiz?.description?.length || 0;
      const lengthHeuristic = textLength > 80; // Rough estimate for overflow

      // Combine all methods
      const horizontalOverflow = simpleHorizontalOverflow;
      const verticalOverflow = actualHeight > clampedHeight + 2; // Add 2px tolerance
      const isOverflowing =
        horizontalOverflow ||
        verticalOverflow ||
        (lengthHeuristic && clampedHeight < 30);

      console.log("🔍 Text overflow detection:", {
        method1_horizontal: simpleHorizontalOverflow,
        method1_vertical: simpleVerticalOverflow,
        method2_actualHeight: actualHeight,
        method2_clampedHeight: clampedHeight,
        method2_verticalOverflow: verticalOverflow,
        method3_textLength: textLength,
        method3_lengthHeuristic: lengthHeuristic,
        scrollWidth: paragraph.scrollWidth,
        clientWidth: paragraph.clientWidth,
        scrollHeight: paragraph.scrollHeight,
        clientHeight: paragraph.clientHeight,
        finalResult: isOverflowing,
        description: quiz?.description?.substring(0, 50) + "...",
        isHydrated,
        elementDimensions: {
          width: paragraph.offsetWidth,
          height: paragraph.offsetHeight,
        },
      });

      return isOverflowing;
    } catch (error) {
      console.error("❌ Error checking text overflow:", error);
      // Fallback: if description is long, assume overflow
      return (quiz?.description?.length || 0) > 80;
    }
  }, [quiz?.description, isHydrated]);

  useEffect(() => {
    if (quiz?.description && isHydrated) {
      console.log(
        "🚀 Starting overflow detection for:",
        quiz.description.substring(0, 50) + "..."
      );

      // Multiple detection attempts with increasing delays
      const attempts = [100, 300, 500, 1000]; // Try at 100ms, 300ms, 500ms, and 1s
      const timers: NodeJS.Timeout[] = [];

      attempts.forEach((delay, index) => {
        const timer = setTimeout(() => {
          console.log(
            `🔄 Overflow detection attempt ${index + 1} at ${delay}ms`
          );
          const isOverflowing = checkTextOverflow();

          if (isOverflowing || index === attempts.length - 1) {
            console.log(
              `✅ Final overflow result: ${isOverflowing} (attempt ${
                index + 1
              })`
            );
            setIsTextOverflowing(isOverflowing);

            // Clear remaining timers if we found overflow
            if (isOverflowing) {
              timers.slice(index + 1).forEach(clearTimeout);
            }
          }
        }, delay);

        timers.push(timer);
      });

      // Tambahkan event listener untuk resize window
      const handleResize = () => {
        console.log("🔄 Window resized, rechecking overflow");
        const isOverflowing = checkTextOverflow();
        setIsTextOverflowing(isOverflowing);
      };

      window.addEventListener("resize", handleResize);

      // Make functions available globally for manual testing
      if (typeof window !== "undefined") {
        (window as any).debugOverflow = () => {
          console.log("🔧 Manual overflow check triggered");
          const result = checkTextOverflow();
          setIsTextOverflowing(result);
          console.log("🔧 Manual check result:", result);
          return result;
        };

        (window as any).forceShowButton = () => {
          console.log("🔧 Force showing read more button");
          setIsTextOverflowing(true);
        };

        console.log(
          "🔧 Debug functions available: window.debugOverflow(), window.forceShowButton()"
        );
      }

      return () => {
        timers.forEach(clearTimeout);
        window.removeEventListener("resize", handleResize);
      };
    }
  }, [quiz?.description, checkTextOverflow, isHydrated]);

  useEffect(() => {
    if (gameSession?.countdown_started_at && gameSession.status === "active") {
      const interval = setInterval(() => {
        const now = new Date();
        const countdownStart = new Date(gameSession.countdown_started_at!);
        const remaining = Math.max(
          0,
          5 - Math.floor((now.getTime() - countdownStart.getTime()) / 1000)
        );

        setCountdownLeft(remaining);

        if (remaining <= 0) {
          clearInterval(interval);
          setCountdownLeft(null);
          router.push(`/quiz/${gameSession.id}`);
        }
      }, 1000);

      return () => clearInterval(interval);
    }
  }, [gameSession, router]);

  useEffect(() => {
    if (
      gameSession?.countdown_started_at &&
      hostParticipantId &&
      gameSession.status === "waiting"
    ) {
      const startTime = new Date(gameSession.countdown_started_at).getTime();
      const now = Date.now();
      const diff = Math.ceil((startTime + 5000 - now) / 1000); // 5 second countdown

      if (diff <= 0) {
        router.push(
          `/play-active/${resolvedParams.id}?participant=${hostParticipantId}`
        );
      } else {
        setCountdownLeft(diff);
        const interval = setInterval(() => {
          setCountdownLeft((prev) => {
            if (prev && prev > 1) return prev - 1;

            clearInterval(interval);
            router.push(
              `/play-active/${resolvedParams.id}?participant=${hostParticipantId}`
            );
            return 0;
          });
        }, 1000);
        return () => clearInterval(interval);
      }
    }
  }, [gameSession?.countdown_started_at, hostParticipantId]);

  const fetchUserProfile = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("username, avatar_url")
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

  const displayName = useMemo(() => {
    if (userProfile?.username) return userProfile.username;
    if (user && user.email) return user.email.split("@")[0];
    return "User";
  }, [userProfile, user]);

  const fetchQuizAndGameSession = async () => {
    try {
      // Fetching quiz and game session
      // Checking current user authentication

      if (!user?.id) {
        router.push("/auth/login");
        return;
      }

      if (!resolvedParams.id) {
        router.push("/dashboard");
        return;
      }

      // Ambil data quiz terlebih dahulu
      console.log("🔄 Fetching quiz data...");
      const { data: quizData, error: quizError } = await supabase
        .from("quizzes")
        .select(
          `
          id,
          title,
          description,
          is_public,
          creator_id,
          questions,
          profiles!quizzes_creator_id_fkey (
            username,
            avatar_url
          )
        `
        )
        .eq("id", resolvedParams.id)
        .single();

      if (quizError || !quizData) {
        console.error("❌ Quiz error:", quizError);
        toast.error(t("host.errors.quizNotFound"));
        router.push("/dashboard");
        return;
      }

      const quiz = quizData as unknown as SupabaseQuizResponse;

      // Get user's profile XID first
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("id")
        .eq("auth_user_id", user.id)
        .single();

      if (profileError || !profileData?.id) {
        console.error(
          "Could not find profile for user:",
          user.id,
          profileError
        );
        toast.error("Profile not found");
        router.push("/dashboard");
        return;
      }

      // Cek permission
      const isCreator = quiz.creator_id === profileData.id; // Compare XID with XID
      const isPublic = quiz.is_public;

      // Quiz private: hanya creator yang bisa host
      // Quiz public: semua user bisa host (dengan session terpisah)
      if (!isPublic && !isCreator) {
        toast.error(t("host.errors.noPermission"));
        // Redirect ke halaman sebelumnya atau dashboard sebagai fallback
        if (typeof window !== "undefined" && window.history.length > 1) {
          router.back();
        } else {
          router.push("/dashboard");
        }
        return;
      }

      // Cek apakah ada pertanyaan
      if (!quiz.questions || quiz.questions.length === 0) {
        toast.error(t("host.errors.noQuestions"));
        router.push("/dashboard");
        return;
      }

      console.log("✅ Quiz data fetched:", quiz.title);

      const processedQuiz: Quiz = {
        id: quiz.id,
        title: quiz.title,
        description: quiz.description,
        is_public: quiz.is_public,
        creator_id: quiz.creator_id,
        questions: quiz.questions,
        profiles: {
          username: quiz.profiles.username,
          avatar_url: quiz.profiles.avatar_url || null,
        },
      };

      setQuiz(processedQuiz);

      // Cari game session yang sudah ada dan masih waiting
      // Hanya cari session yang dibuat oleh user ini (waiting room protection)
      console.log("🔄 Looking for existing game session from this user...");
      const { data: existingSession, error: sessionError } = await supabase
        .from("game_sessions")
        .select("*, current_questions")
        .eq("quiz_id", resolvedParams.id)
        .eq("host_id", profileData.id) // Use profile XID instead of auth UUID
        .eq("status", "waiting")
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      if (sessionError && sessionError.code !== "PGRST116") {
        console.error("❌ Error fetching session:", sessionError);
        toast.error(t("host.errors.loadSession"));
        return;
      }

      if (!existingSession) {
        // Jika tidak ada session, redirect ke halaman settings untuk buat session baru
        console.log("❌ No existing session found, redirecting to settings");
        toast.error(t("host.errors.setupRequired"));
        router.push(`/host/${resolvedParams.id}/settings`);
        return;
      }

      console.log("✅ Found existing session:", existingSession.id);

      // Set data session dan pengaturan
      setGameSession({
        id: existingSession.id,
        game_pin: existingSession.game_pin,
        status: existingSession.status,
        countdown_started_at: existingSession.countdown_started_at,
        total_time_minutes: existingSession.total_time_minutes,
        game_end_mode: existingSession.game_end_mode,
        allow_join_after_start: existingSession.allow_join_after_start,
        question_limit: existingSession.question_limit,
        current_questions: existingSession.current_questions || [],
        participants: [],
      });

      // Set pengaturan dari session yang ada
      setTotalTimeMinutes(existingSession.total_time_minutes || 10);
      setGameEndMode(existingSession.game_end_mode || "first_finish");
      setAllowJoinAfterStart(existingSession.allow_join_after_start || false);
      setQuestionLimit(existingSession.question_limit || "all");

      // Simpan session ID ke localStorage
      localStorage.setItem(
        `host_session_${resolvedParams.id}`,
        existingSession.id
      );
    } catch (error) {
      // Error occurred while fetching quiz and creating session
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error occurred";

      if (!error || typeof error !== "object") {
        setError({
          type: "unknown",
          message: "Terjadi kesalahan tidak dikenal",
          details: errorMessage,
        });
      } else if (errorMessage.includes("not authenticated")) {
        setError({
          type: "permission",
          message: "Sesi login telah berakhir",
          details: "Silakan login ulang untuk melanjutkan",
        });
      } else if (errorMessage.includes("connection")) {
        setError({
          type: "connection",
          message: "Masalah koneksi database",
          details: "Periksa koneksi internet dan coba lagi",
        });
      } else {
        setError({
          type: "unknown",
          message: "Gagal menyiapkan game",
          details: errorMessage,
        });
      }
    } finally {
      // setLoading(false);
    }
  };

  const fetchParticipants = async () => {
    if (!gameSession) return;

    try {
      console.log("Fetching participants for session:", gameSession.id);

      const { data, error } = await supabase
        .from("game_sessions")
        .select("participants")
        .eq("id", gameSession.id)
        .single();

      if (error) {
        console.error("Error fetching participants:", error);
        throw error;
      }

      console.log("Fetched participants:", data);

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

      setGameSession((prev) =>
        prev
          ? {
              ...prev,
              participants: participantsWithProfiles,
            }
          : null
      );
    } catch (error) {
      console.error("Error fetching participants:", error);
    }
  };

  const copyGamePin = async () => {
    if (!gameSession) return;

    try {
      await navigator.clipboard.writeText(gameSession.game_pin);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error("Failed to copy:", error);
    }
  };

  const copyShareLink = async () => {
    if (!shareLink) return;

    try {
      await navigator.clipboard.writeText(shareLink);
      setLinkCopied(true);
      toast.success(t("host.success.linkCopied"));
      setTimeout(() => setLinkCopied(false), 2000);
    } catch (error) {
      console.error("Failed to copy link:", error);
      toast.error(t("host.errors.copyLink"));
    }
  };

  const shareToWhatsApp = () => {
    const message = `🎯 *GameforSmart*\n*${quiz?.title}*\n\nAyo main quiz bareng! 🎮\nTest pengetahuanmu dan menangkan hadiah!\n\n📌 PIN: *${gameSession?.game_pin}*\n👤 Host: ${quiz?.profiles?.username}\n\nKlik link untuk join:\n${window.location.origin}/join?pin=${gameSession?.game_pin}\n\n🏆 Gratis & Seru!`;
    const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(whatsappUrl, "_blank");
  };

  const shareToTelegram = () => {
    const message = `🎯 GameforSmart - ${quiz?.title}\n\nAyo main quiz bareng! 🎮\nTest pengetahuanmu dan menangkan hadiah!\n\nPIN: ${gameSession?.game_pin}\nHost: ${quiz?.profiles?.username}\n\nJoin sekarang:\n${window.location.origin}/join?pin=${gameSession?.game_pin}\n\n🏆 Gratis & Seru!`;
    const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(
      window.location.origin
    )}&text=${encodeURIComponent(message)}`;
    window.open(telegramUrl, "_blank");
  };

  const handleMouseMove = (event: React.MouseEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const halfWidth = rect.width / 2;
    x.set(event.clientX - rect.left - halfWidth);
  };

  const handleStartGame = () => {
    if (!gameSession || gameSession.participants.length === 0) return;
    setShowTimeSetup(true);
  };

  const startCountdownBeforeGame = async () => {
    if (!gameSession || !totalTimeMinutes) return;

    // Validasi countdown duration tidak lebih dari 10 detik
    const validatedCountdownDuration = validateCountdown(countdownDuration);

    const countdownStartTime = new Date(); // Waktu countdown dimulai
    const startedTime = new Date(
      countdownStartTime.getTime() + validatedCountdownDuration * 1000
    );

    // 1. Simpan ke Supabase terlebih dahulu
    const { error } = await supabase
      .from("game_sessions")
      .update({
        countdown_started_at: countdownStartTime.toISOString(),
        started_at: startedTime.toISOString(),
        status: "active",
        total_time_minutes: totalTimeMinutes,
        game_end_mode: gameEndMode,
        allow_join_after_start: allowJoinAfterStart,
        question_limit: questionLimit,
      })
      .eq("id", gameSession.id);

    if (error) {
      console.error("Gagal menyimpan waktu countdown:", error);
      return;
    }

    // 2. Jalankan countdown lokal di host untuk ditampilkan
    setCountdownLeft(validatedCountdownDuration);
    let secondsLeft = validatedCountdownDuration;

    const interval = setInterval(() => {
      secondsLeft -= 1;
      setCountdownLeft(validateCountdown(secondsLeft)); // Validasi countdown

      if (secondsLeft <= 0) {
        clearInterval(interval);

        // 3. Setelah countdown selesai, redirect ke halaman pengerjaan
        router.push(`/host-active/${gameSession.id}`);
      }
    }, 1000);
  };

  const joinAsHostAndStartCountdown = async () => {
    if (!gameSession) return;

    setIsJoining(true);
    setError(null);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (!user) {
        setError({
          type: "unknown",
          message: "Gagal memuat quiz",
          details: "tidak ada user yang terautentikasi",
        });
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("username")
        .eq("auth_user_id", user.id)
        .single();

      if (!profile) {
        setError({
          type: "unknown",
          message: "Gagal memuat quiz",
          details: "tidak ada profil yang ditemukan",
        });
        return;
      }

      // Get user's profile XID first
      const { data: profileData, error: hostProfileError } = await supabase
        .from("profiles")
        .select("id")
        .eq("auth_user_id", user.id)
        .single();

      if (hostProfileError || !profileData?.id) {
        console.error(
          "Could not find profile for user:",
          user.id,
          hostProfileError
        );
        setError({
          type: "unknown",
          message: "Gagal memuat profil",
          details: "Tidak dapat menemukan profil pengguna",
        });
        return;
      }

      // Add participant using RPC function if not already in participants JSONB
      const currentParticipants = gameSession.participants || [];
      const existingParticipant = currentParticipants.find(
        (p: any) =>
          p.user_id === profileData.id || p.nickname === profile.username
      );

      let participantId = existingParticipant?.id;

      if (!participantId) {
        // Generate new participant ID
        participantId = generateXID();

        // Create new participant object with user_id (XID)
        const newParticipant = {
          id: participantId,
          user_id: profileData.id, // Use profile XID instead of auth UUID
          nickname: profile.username,
          score: 0,
          started: null, // Will be set when participant actually starts working
          ended: null, // Will be set when participant finishes
        };

        // Add participant directly to participants JSONB
        const { error: updateError } = await supabase
          .from("game_sessions")
          .update({
            participants: [...currentParticipants, newParticipant],
          })
          .eq("id", gameSession.id);

        if (updateError) {
          console.error("Error adding host as participant:", updateError);
          setError({
            type: "unknown",
            message: "Gagal bergabung sebagai pemain",
            details: "Tidak dapat menyimpan data participant host",
          });
          return;
        }

        console.log(
          "✅ Host successfully added as participant with user_id:",
          user.id
        );

        // Commented out: RPC function approach (keeping for reference)
        /*
        // Use RPC function to add participant
        const { error: addParticipantError } = await supabase.rpc(
          "add_group_member",
          {
            p_group_id: gameSession.id,
            p_user_id: user.id,
            p_nickname: profile.username,
            p_role: "member",
            p_id: participantId,
          }
        );

        if (addParticipantError) {
          console.error("Error adding participant:", addParticipantError);
          // Fallback: update participants JSONB directly
          const newParticipant = {
            id: participantId,
            user_id: profileData.id, // Use profile XID instead of auth UUID
            nickname: profile.username,
            score: 0,
            started: null, // Will be set when participant actually starts working
            ended: null, // Will be set when participant finishes
          };

          const { error: updateError } = await supabase
            .from("game_sessions")
            .update({
              participants: [...currentParticipants, newParticipant],
            })
            .eq("id", gameSession.id);

          if (updateError) {
            console.error("Error updating participants:", updateError);
          }
        }
        */
      }

      // === START COUNTDOWN ===
      // Validasi countdown duration tidak lebih dari 10 detik
      const validatedCountdownDuration = validateCountdown(10);
      const now = new Date();
      const startedTime = new Date(
        now.getTime() + validatedCountdownDuration * 1000
      );

      // Get updated participants list (including the newly added host participant)
      const { data: sessionData, error: fetchError } = await supabase
        .from("game_sessions")
        .select("participants")
        .eq("id", gameSession.id)
        .single();

      if (fetchError) {
        console.error("Error fetching updated participants:", fetchError);
        setError({
          type: "unknown",
          message: "Gagal memulai countdown",
          details: "Tidak dapat mengambil data participant terbaru",
        });
        return;
      }

      // Keep participants as they are - started time will be set when they actually start working
      const updatedParticipants = (sessionData?.participants || []).map(
        (p: {
          id: string;
          user_id?: string;
          nickname: string;
          score: number;
          started?: string | null;
          ended?: string | null;
        }) => ({
          ...p,
          started: null, // Will be set when participant actually starts working on quiz
        })
      );

      const { error: updateError } = await supabase
        .from("game_sessions")
        .update({
          countdown_started_at: now.toISOString(),
          started_at: startedTime.toISOString(),
          status: "active",
          total_time_minutes: totalTimeMinutes,
          question_limit: questionLimit,
          participants: updatedParticipants, // Update participants with started time
        })
        .eq("id", gameSession.id);

      if (updateError) {
        setError({
          type: "unknown",
          message: "Gagal memulai countdown",
          details: "Gagal menyimpan waktu mulai",
        });
        return;
      }

      setHostParticipantId(participantId);
      setCountdownLeft(validatedCountdownDuration); // untuk ditampilkan di UI

      let secondsLeft = validatedCountdownDuration;
      const interval = setInterval(() => {
        secondsLeft -= 1;
        setCountdownLeft(validateCountdown(secondsLeft)); // Validasi countdown

        if (secondsLeft <= 0) {
          clearInterval(interval);
          router.push(
            `/play-active/${gameSession.id}?participant=${participantId}`
          );
        }
      }, 1000);
    } catch (err) {
      console.error(err);
      setError({
        type: "unknown",
        message: "Gagal memuat quiz",
        details: "Terjadi kesalahan saat bergabung sebagai host",
      });
    } finally {
      setIsJoining(false);
    }
  };

  const openKickDialog = (participant: { id: string; nickname: string }) => {
    setParticipantToKick(participant);
    setKickDialogOpen(true);
  };

  const kickParticipant = async () => {
    if (!gameSession || !participantToKick) return;

    try {
      // Remove participant from participants JSONB
      const currentParticipants = gameSession.participants || [];
      const updatedParticipants = currentParticipants.filter(
        (p: any) => p.id !== participantToKick.id
      );

      const { error } = await supabase
        .from("game_sessions")
        .update({
          participants: updatedParticipants,
        })
        .eq("id", gameSession.id);

      if (error) {
        console.error("Error kicking participant:", error);
        toast.error(t("host.errors.kickPlayer"));
        return;
      }

      toast.success(
        t("host.success.playerKicked", { nickname: participantToKick.nickname })
      );
      fetchParticipants(); // Refresh the participants list
      setKickDialogOpen(false);
      setParticipantToKick(null);
    } catch (error) {
      console.error("Error in kickParticipant:", error);
      toast.error(t("host.errors.kickPlayerGeneral"));
    }
  };

  const endSession = async () => {
    if (!gameSession) return;

    try {
      // Konfirmasi sebelum mengakhiri sesi
      if (
        !confirm(
          "Anda yakin ingin mengakhiri sesi ini? Semua data permainan akan disimpan."
        )
      ) {
        return;
      }

      // Update all participants to set ended time when game ends
      const currentParticipants = gameSession.participants || [];
      const endTime = new Date().toISOString();

      const participantsWithEndTime = currentParticipants.map((p: any) => {
        // Only update ended time if it's not already set
        if (!p.ended) {
          console.log(
            `⏰ Setting ended time for participant ${p.nickname} (host ended session)`
          );
          return {
            ...p,
            ended: endTime,
          };
        } else {
          console.log(
            `⏰ Participant ${p.nickname} already has ended time: ${p.ended}`
          );
          return p; // Keep existing ended time
        }
      });

      // Update status game menjadi finished
      const { error } = await supabase
        .from("game_sessions")
        .update({
          status: "finished",
          ended_at: endTime,
          participants: participantsWithEndTime, // Update participants with ended time
        })
        .eq("id", gameSession.id);

      if (error) throw error;

      // Get latest participants from current session data
      const latestParticipants = gameSession.participants || [];
      const participantsError = null;

      if (participantsError) {
        console.error("Error fetching latest participants:", participantsError);
      } else if (latestParticipants && latestParticipants.length > 0) {
        // Hitung skor untuk semua peserta
        console.log(
          `Calculating scores for ${latestParticipants.length} participants`
        );
        await Promise.all(
          latestParticipants.map(async (participant) => {
            try {
              await supabase.rpc("calculate_score", {
                session_id_input: gameSession.id,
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

      // Hapus sesi dari local storage untuk memastikan sesi benar-benar berakhir
      localStorage.removeItem(`host_session_${resolvedParams.id}`);

      toast.success(t("host.success.sessionEnded"));
      router.push("/dashboard");
    } catch (error) {
      console.error("Error ending session:", error);
      toast.error(t("host.errors.endSession"));
    }
  };

  // if (loading) {
  //   return (
  //     <div className="min-h-screen bg-gray-50 flex items-center justify-center">
  //       <div className="text-center">
  //         <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
  //         <p>Menyiapkan game...</p>
  //       </div>
  //     </div>
  //   );
  // }

  if (error) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center max-w-md">
          <div className="mb-4">
            <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              {error.message}
            </h2>
            <p className="text-gray-600 mb-4 text-sm">{error.details}</p>
          </div>

          <div className="space-y-3">
            {error.type === "permission" && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-left">
                <h3 className="font-semibold text-blue-800 mb-2">Solusi:</h3>
                <ul className="text-blue-700 text-sm space-y-1">
                  <li>
                    • Minta pembuat quiz untuk mengubah status menjadi public
                  </li>
                  <li>• Atau login dengan akun pembuat quiz</li>
                  <li>• Hubungi pembuat quiz untuk mendapatkan akses</li>
                </ul>
              </div>
            )}

            {error.type === "not_found" && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-left">
                <h3 className="font-semibold text-yellow-800 mb-2">
                  Kemungkinan penyebab:
                </h3>
                <ul className="text-yellow-700 text-sm space-y-1">
                  <li>• Quiz telah dihapus</li>
                  <li>• Link yang digunakan tidak valid</li>
                  <li>• Quiz belum dipublikasikan</li>
                </ul>
              </div>
            )}

            {error.type === "no_questions" && (
              <div className="bg-orange-50 border border-orange-200 rounded-lg p-4 text-left">
                <h3 className="font-semibold text-orange-800 mb-2">
                  Yang perlu dilakukan:
                </h3>
                <ul className="text-orange-700 text-sm space-y-1">
                  <li>• Buka halaman edit quiz</li>
                  <li>• Tambahkan minimal 1 pertanyaan</li>
                  <li>• Simpan perubahan</li>
                  <li>• Coba host ulang</li>
                </ul>
              </div>
            )}

            <div className="flex space-x-2">
              <Button
                onClick={fetchQuizAndGameSession}
                variant="outline"
                className="flex-1 bg-transparent border-gray-300 text-gray-700 hover:bg-gray-100"
              >
                Coba Lagi
              </Button>
              <Button
                onClick={() => router.push("/dashboard")}
                className="flex-1 bg-purple-600 hover:bg-purple-700"
              >
                Kembali ke Dashboard
              </Button>
            </div>
          </div>

          {error.type === "connection" && (
            <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded text-xs text-left">
              <p className="font-semibold text-red-800">Tips Debugging:</p>
              <ul className="text-red-700 mt-1 space-y-1">
                <li>• Periksa koneksi internet</li>
                <li>• Refresh halaman</li>
                <li>• Coba beberapa saat lagi</li>
              </ul>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Tampilkan loading state saat masih memuat quiz atau game session
  // Timeout untuk loading state sudah dideklarasikan di atas

  useEffect(() => {
    // Set timeout untuk loading state
    const timer = setTimeout(() => {
      if (loading || (!quiz && !error)) {
        setIsLoadingTimeout(true);
      }
    }, 10000); // 10 detik timeout

    return () => clearTimeout(timer);
  }, [loading, quiz, error]);

  if ((loading || (!quiz && !error)) && !isLoadingTimeout) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Memuat sesi game...</p>
        </div>
      </div>
    );
  }

  // Jika loading timeout, tampilkan opsi untuk reload
  if (isLoadingTimeout) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center max-w-md px-4">
          <div className="mb-6">
            <AlertCircle className="w-16 h-16 text-amber-500 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              Waktu loading habis
            </h2>
            <p className="text-gray-600 mb-4">
              Terjadi masalah saat memuat sesi game. Ini mungkin karena masalah
              koneksi atau sesi yang tidak valid.
            </p>
          </div>
          <div className="flex gap-4 justify-center">
            <Button
              onClick={() => {
                // Clear any stale session data
                try {
                  localStorage.removeItem(`host_session_${resolvedParams.id}`);
                } catch (e) {
                  console.error("Error clearing localStorage:", e);
                }
                // Reload the page to try creating a new session
                window.location.reload();
              }}
              className="bg-blue-600 hover:bg-blue-700"
            >
              Coba Lagi
            </Button>
            <Link href="/dashboard">
              <Button className="bg-purple-600 hover:bg-purple-700">
                Kembali ke Dashboard
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!quiz || !gameSession) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            Quiz tidak ditemukan
          </h2>
          <p className="text-gray-600 mb-4">
            Sesi game tidak ditemukan atau telah berakhir
          </p>
          <div className="flex gap-4 justify-center">
            <Button
              onClick={() => {
                // Clear any stale session data
                localStorage.removeItem(`host_session_${resolvedParams.id}`);
                // Reload the page to try creating a new session
                window.location.reload();
              }}
              className="bg-blue-600 hover:bg-blue-700"
            >
              Coba Lagi
            </Button>
            <Link href="/dashboard">
              <Button className="bg-purple-600 hover:bg-purple-700">
                Kembali ke Dashboard
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isCreator = quiz.creator_id === user?.id;

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-blue-50 text-gray-900 relative">
      {/* Header */}
      <motion.header
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="flex items-center justify-between px-4 py-4 md:px-6 lg:px-8 border-b border-gray-200/50 bg-white/80 backdrop-blur-sm"
      >
        <motion.div
          initial={{ x: -20, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="flex items-center justify-center h-10 w-auto"
        >
          <Image
            src="/images/gameforsmartlogo.png"
            alt="GameForSmart Logo"
            width={128}
            height={128}
            className="w-full h-full object-contain"
          />
        </motion.div>

        <motion.div
          initial={{ x: 20, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.2 }}
        >
          <div
            onClick={() => router.push(`/host/${resolvedParams.id}/settings`)}
            className="text-blue bg-transparent backdrop-blur-sm transition-all duration-300 hover:scale-110 cursor-pointer"
          >
            <Settings className="w-8 h-8" />
          </div>
        </motion.div>
      </motion.header>

      {/* Main Content */}
      <main className="mx-4 sm:mx-6 px-4 py-4">
        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.3 }}
          className="flex flex-col md:flex-row gap-6"
        >
          <div className="flex flex-col gap-6 md:w-[50%]">
            {/* Div 1 - Quiz Info Card (Top Left) */}
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.4 }}
              className=""
            >
              <Card className="bg-white/90 backdrop-blur-sm shadow-xl rounded-2xl border-0 overflow-hidden">
                <div className="bg-gradient-to-r from-purple-600 to-blue-600 px-6 py-4 text-white">
                  <CardHeader className="px-0 pt-0 pb-0 border-0">
                    <CardTitle className="text-xl font-bold">
                      {quiz.title}
                    </CardTitle>
                    {quiz.description && (
                      <div className="relative">
                        <div className="relative" ref={descriptionRef}>
                          <p
                            className={`text-purple-100 text-xs pr-14 lg:pr-16 ${
                              showFullDescription ? "" : "line-clamp-1"
                            }`}
                          >
                            {quiz.description}
                          </p>
                          {/* Tombol See more/less yang muncul jika teks overflow */}
                          {isHydrated &&
                            (isTextOverflowing || showFullDescription) && (
                              <button
                                onClick={() =>
                                  setShowFullDescription(!showFullDescription)
                                }
                                className="absolute bottom-0 right-0 w-fit h-fit underline text-xs text-purple-200 rounded-full p-0"
                              >
                                {showFullDescription
                                  ? "Read less"
                                  : "Read more"}
                              </button>
                            )}
                        </div>
                      </div>
                    )}
                  </CardHeader>
                </div>
                <CardContent className="py-2 px-4 lg:py-4 lg:px-6 space-y-4">
                  <div className="grid grid-cols-3 gap-2 lg:gap-4 text-center">
                    <motion.div
                      whileHover={{ scale: 1.05 }}
                      className="p-4 bg-gradient-to-br from-purple-50 to-purple-100 rounded-xl border border-purple-200"
                    >
                      <div className="text-3xl font-bold text-green-600">
                        {gameSession.current_questions
                          ? gameSession.current_questions.length
                          : questionLimit === "all"
                          ? quiz.questions.length
                          : questionLimit}
                      </div>
                      <div className="text-sm text-gray-600 font-medium">
                        {t("host.quiz.questions")}
                      </div>
                    </motion.div>
                    <motion.div
                      whileHover={{ scale: 1.05 }}
                      className="p-4 bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl border border-blue-200"
                    >
                      <div className="text-3xl font-bold text-blue-600">
                        {gameSession.participants.length}
                      </div>
                      <div className="text-sm text-gray-600 font-medium">
                        {t("host.quiz.players")}
                      </div>
                    </motion.div>
                    <motion.div
                      whileHover={{ scale: 1.05 }}
                      className="p-4 bg-gradient-to-br from-green-50 to-green-100 rounded-xl border border-green-200"
                    >
                      <div className="text-3xl font-bold text-purple-600">
                        {gameSession?.total_time_minutes || totalTimeMinutes}
                      </div>
                      <div className="text-sm text-gray-600 font-medium">
                        {t("host.quiz.time")}
                      </div>
                    </motion.div>
                  </div>
                  <div className="flex items-center justify-between text-sm text-gray-600">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-10 w-10 bg-gradient-to-br from-purple-600 to-blue-600 border-2 border-white shadow-lg">
                        {quiz.profiles.avatar_url ? (
                          <AvatarImage
                            src={quiz.profiles.avatar_url}
                            alt={user?.email || ""}
                            className="object-cover w-full h-full"
                          />
                        ) : null}
                        <AvatarFallback className="bg-white text-purple-600 font-bold">
                          {displayName?.charAt(0).toUpperCase() || "U"}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <div className="font-semibold text-gray-800">
                          {t("host.quiz.maker")} {quiz.profiles.username}
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <motion.div
                        whileHover={{ scale: 1.05 }}
                        className={`px-3 py-1 rounded-full text-xs font-medium ${
                          quiz.is_public
                            ? "bg-green-100 text-green-700 border border-green-200"
                            : "bg-orange-100 text-orange-700 border border-orange-200"
                        }`}
                      >
                        {quiz.is_public
                          ? t("host.quiz.public")
                          : t("host.quiz.private")}
                      </motion.div>

                      {isCreator && (
                        <motion.div
                          whileHover={{ scale: 1.05 }}
                          className="px-3 py-1 bg-purple-100 text-purple-700 rounded-full text-xs font-medium border border-purple-200"
                        >
                          {t("host.quiz.yourQuiz")}
                        </motion.div>
                      )}
                    </div>
                  </div>
                  <div>
                    <motion.div
                      initial={{ y: 20, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{ duration: 0.5, delay: 0.9 }}
                      className="space-y-3 pt-4 border-t border-gray-200"
                    >
                      {/* Main Action Buttons */}
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                        <motion.div whileHover={{ scale: 1.02 }}>
                          <Button
                            onClick={startCountdownBeforeGame}
                            className="w-full h-12 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white text-base font-semibold rounded-xl transition-all duration-300 shadow-lg hover:shadow-xl"
                            disabled={
                              gameSession.participants.length === 0 ||
                              !timeValue ||
                              timeValue < 1
                            }
                          >
                            <Play className="w-5 h-5 mr-2" />
                            {t("host.buttons.startGame")}
                          </Button>
                        </motion.div>
                        {gameSession?.status === "waiting" &&
                          !gameSession?.countdown_started_at && (
                            <motion.div whileHover={{ scale: 1.02 }}>
                              <Button
                                onClick={joinAsHostAndStartCountdown}
                                disabled={isJoining}
                                className="w-full h-12 border-2 border-green-600 text-green-600 hover:bg-green-50 hover:text-green-700 bg-transparent text-base font-semibold rounded-xl transition-all duration-300"
                              >
                                {isJoining ? (
                                  <div className="flex items-center">
                                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-green-600 mr-2"></div>
                                    {t("host.buttons.starting")}
                                  </div>
                                ) : (
                                  <>
                                    <User className="w-5 h-5 mr-2" />
                                    {t("host.buttons.joinAsPlayer")}
                                  </>
                                )}
                              </Button>
                            </motion.div>
                          )}
                      </div>

                      {/* Invitation Buttons */}
                      {gameSession?.status === "waiting" &&
                        !gameSession?.countdown_started_at && (
                          <motion.div
                            className="grid grid-cols-2 gap-3 mt-4"
                            initial={{ y: 20, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            transition={{ duration: 0.4, delay: 1.0 }}
                          >
                            <motion.div whileHover={{ scale: 1.02 }}>
                              <Button
                                onClick={() => setShowGroupInviteDialog(true)}
                                variant="outline"
                                className="w-full h-10 border-2 border-blue-500 text-blue-600 hover:bg-blue-50 hover:text-blue-700 bg-transparent text-sm font-medium rounded-xl transition-all duration-300"
                              >
                                <Users className="w-4 h-4 mr-2" />
                                Invite Groups
                              </Button>
                            </motion.div>
                            <motion.div whileHover={{ scale: 1.02 }}>
                              <Button
                                onClick={() => setShowPlayerInviteDialog(true)}
                                variant="outline"
                                className="w-full h-10 border-2 border-purple-500 text-purple-600 hover:bg-purple-50 hover:text-purple-700 bg-transparent text-sm font-medium rounded-xl transition-all duration-300"
                              >
                                <UserPlus className="w-4 h-4 mr-2" />
                                Invite Friends
                              </Button>
                            </motion.div>
                          </motion.div>
                        )}
                    </motion.div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            {/* Div 2 - Parricipant Card (Bottom Left) */}
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.5 }}
              className=""
            >
              <Card className="bg-white/90 backdrop-blur-sm shadow-xl rounded-2xl border-0 overflow-hidden">
                {/* Countdown sedang berlangsung */}
                {countdownLeft !== null && countdownLeft > 0 ? (
                  <CardContent className="p-8 text-center bg-gradient-to-br from-purple-50 via-blue-50 to-indigo-50 flex items-center justify-center h-full relative overflow-hidden">
                    {/* Background decoration */}
                    <div className="absolute inset-0 opacity-10">
                      <div className="absolute top-4 left-4 w-16 h-16 bg-purple-400 rounded-full blur-xl animate-pulse"></div>
                      <div className="absolute bottom-4 right-4 w-20 h-20 bg-blue-400 rounded-full blur-xl animate-pulse delay-1000"></div>
                      <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-32 h-32 bg-indigo-300 rounded-full blur-2xl animate-pulse delay-500"></div>
                    </div>

                    <motion.div
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.5 }}
                      className="space-y-6 relative z-10"
                    >
                      {/* Countdown Circle */}
                      <div className="relative mx-auto">
                        <motion.div
                          animate={{
                            scale: [1, 1.05, 1],
                            rotate: [0, 5, -5, 0],
                          }}
                          transition={{
                            duration: 1,
                            repeat: Infinity,
                            ease: "easeInOut",
                          }}
                          className="w-32 h-32 bg-gradient-to-br from-purple-600 via-blue-600 to-indigo-600 rounded-full flex items-center justify-center mx-auto shadow-2xl border-4 border-white/30"
                        >
                          <motion.h2
                            key={countdownLeft} // This will trigger animation on number change
                            initial={{ scale: 0.5, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{
                              type: "spring",
                              stiffness: 300,
                              damping: 20,
                            }}
                            className="text-6xl font-black text-white"
                          >
                            {countdownLeft}
                          </motion.h2>
                        </motion.div>

                        {/* Floating clock icon */}
                        <motion.div
                          animate={{
                            y: [-5, 5, -5],
                            rotate: [0, 10, -10, 0],
                          }}
                          transition={{
                            duration: 2,
                            repeat: Infinity,
                            ease: "easeInOut",
                          }}
                          className="absolute -top-3 -right-3 w-12 h-12 bg-white rounded-full flex items-center justify-center shadow-lg border-2 border-purple-200"
                        >
                          <Clock className="w-6 h-6 text-purple-600" />
                        </motion.div>
                      </div>

                      {/* Text content */}
                      <motion.div
                        initial={{ y: 20, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ duration: 0.5, delay: 0.2 }}
                        className="space-y-2"
                      >
                        <p className="text-2xl font-bold bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent">
                          {t("host.countdown.startingIn", {
                            seconds: countdownLeft,
                          })}
                        </p>
                        <motion.p
                          animate={{ opacity: [0.7, 1, 0.7] }}
                          transition={{
                            duration: 2,
                            repeat: Infinity,
                            ease: "easeInOut",
                          }}
                          className="text-gray-600 font-medium"
                        >
                          {t("host.countdown.getReady")}
                        </motion.p>
                      </motion.div>

                      {/* Progress dots */}
                      <div className="flex justify-center space-x-2">
                        {[...Array(3)].map((_, i) => (
                          <motion.div
                            key={i}
                            animate={{
                              scale: [1, 1.2, 1],
                              opacity: [0.3, 1, 0.3],
                            }}
                            transition={{
                              duration: 1.5,
                              repeat: Infinity,
                              delay: i * 0.2,
                              ease: "easeInOut",
                            }}
                            className="w-3 h-3 bg-gradient-to-r from-purple-400 to-blue-400 rounded-full"
                          />
                        ))}
                      </div>
                    </motion.div>
                  </CardContent>
                ) : (
                  <motion.div
                    initial={{ y: 20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ duration: 0.6, delay: 0.7 }}
                    className=""
                  >
                    <Card className="bg-white/90 backdrop-blur-sm shadow-xl rounded-2xl border-0 overflow-hidden">
                      <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-4 text-white">
                        <CardHeader className="pb-0 px-0 pt-0 border-0">
                          <div className="flex items-center gap-3 justify-center">
                            <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
                              <Users className="w-5 h-5 text-white" />
                            </div>
                            <div className="text-left">
                              <CardTitle className="text-xl font-bold">
                                {t("host.players.title", {
                                  count: gameSession.participants.length,
                                })}
                              </CardTitle>
                              <p className="text-blue-100 text-xs">
                                {t("host.players.subtitle")}
                              </p>
                            </div>
                          </div>
                        </CardHeader>
                      </div>
                      <CardContent className="p-4">
                        {gameSession.participants.length === 0 ? (
                          <motion.div
                            initial={{ scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ duration: 0.5, delay: 0.8 }}
                            className="text-center py-7"
                          >
                            <h3 className="text-base font-semibold text-gray-700 mb-1">
                              {t("host.players.waiting")}
                            </h3>
                            <p className="text-gray-500 text-xs">
                              {t("host.players.sharePin")}
                            </p>
                          </motion.div>
                        ) : (
                          <motion.div
                            initial={{ y: 20, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            transition={{ duration: 0.5, delay: 0.8 }}
                            className="space-y-4"
                          >
                            {/* Carousel Container */}
                            <div className="relative">
                              {/* Sliding Container */}
                              <div className="overflow-hidden">
                                <motion.div
                                  className="flex"
                                  animate={{
                                    x: `-${currentSlide * 100}%`,
                                  }}
                                  transition={{
                                    type: "spring",
                                    stiffness: 300,
                                    damping: 30,
                                  }}
                                >
                                  {Array.from(
                                    { length: totalSlides },
                                    (_, slideIndex) => (
                                      <div
                                        key={slideIndex}
                                        className="w-full flex-shrink-0"
                                      >
                                        <div
                                          className={`grid gap-3 px-2 ${
                                            itemsPerPage === 3
                                              ? "grid-cols-3"
                                              : itemsPerPage === 4
                                              ? "grid-cols-4"
                                              : "grid-cols-5"
                                          }`}
                                        >
                                          {gameSession.participants
                                            .slice(
                                              slideIndex * itemsPerPage,
                                              (slideIndex + 1) * itemsPerPage
                                            )
                                            .map((participant, index) => (
                                              <motion.div
                                                key={participant.id}
                                                initial={{
                                                  scale: 0.9,
                                                  opacity: 0,
                                                }}
                                                animate={{
                                                  scale: 1,
                                                  opacity: 1,
                                                }}
                                                transition={{
                                                  duration: 0.3,
                                                  delay: index * 0.1,
                                                }}
                                                whileHover={{ scale: 1 }}
                                                className="relative p-3 bg-gradient-to-br from-white to-gray-50 rounded-xl border border-gray-200 hover:border-purple-300 hover:shadow-lg transition-all duration-300"
                                              >
                                                {/* Kick Button - Top Right */}
                                                <div className="absolute top-1 right-1 z-10">
                                                  <Button
                                                    onClick={(e) => {
                                                      e.stopPropagation();
                                                      openKickDialog({
                                                        id: participant.id,
                                                        nickname:
                                                          participant.nickname,
                                                      });
                                                    }}
                                                    variant="ghost"
                                                    size="sm"
                                                    className="h-5 w-5 p-4 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-full"
                                                    title="Keluarkan pemain"
                                                  >
                                                    <UserX className="h-3 w-3" />
                                                  </Button>
                                                </div>

                                                {/* Profile Content - Center */}
                                                <div className="flex flex-col items-center justify-center space-y-2 pt-2">
                                                  <div className="relative">
                                                    <Avatar className="w-12 h-12 border-2 border-white shadow-lg">
                                                      {(() => {
                                                        // Extract avatar URL from profiles
                                                        let avatarUrl = null;

                                                        if (
                                                          participant.profiles
                                                        ) {
                                                          if (
                                                            Array.isArray(
                                                              participant.profiles
                                                            )
                                                          ) {
                                                            avatarUrl =
                                                              participant
                                                                .profiles[0]
                                                                ?.avatar_url;
                                                          } else {
                                                            avatarUrl =
                                                              participant
                                                                .profiles
                                                                .avatar_url;
                                                          }
                                                        }

                                                        // Show AvatarImage if we have a valid URL
                                                        if (
                                                          avatarUrl &&
                                                          avatarUrl.trim() !==
                                                            ""
                                                        ) {
                                                          return (
                                                            <AvatarImage
                                                              src={avatarUrl}
                                                              alt={
                                                                participant.nickname
                                                              }
                                                              className="object-cover w-full h-full"
                                                            />
                                                          );
                                                        }

                                                        return null;
                                                      })()}
                                                      <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-600 text-white font-bold text-xs">
                                                        {participant.nickname
                                                          .charAt(0)
                                                          .toUpperCase()}
                                                      </AvatarFallback>
                                                    </Avatar>

                                                    {/* Country Flag Badge - Top Left of Avatar */}
                                                    {(Array.isArray(
                                                      participant.profiles
                                                    )
                                                      ? participant.profiles[0]
                                                          ?.country
                                                      : participant.profiles
                                                          ?.country) &&
                                                      (Array.isArray(
                                                        participant.profiles
                                                      )
                                                        ? participant
                                                            .profiles[0]
                                                            ?.country
                                                        : participant.profiles
                                                            ?.country) !==
                                                        "none" && (
                                                        <div className="absolute -top-0.5 left-1.5 transform -translate-x-1/2 w-4 h-4 rounded-full overflow-hidden shadow-md border border-sky-400">
                                                          <CountryFlag
                                                            countryCode={
                                                              Array.isArray(
                                                                participant.profiles
                                                              )
                                                                ? participant
                                                                    .profiles[0]
                                                                    ?.country
                                                                : participant
                                                                    .profiles
                                                                    ?.country
                                                            }
                                                          />
                                                        </div>
                                                      )}
                                                  </div>
                                                  <div className="font-semibold text-gray-800 text-xs text-center line-clamp-1 leading-tight">
                                                    {participant.nickname}
                                                  </div>
                                                </div>
                                              </motion.div>
                                            ))}
                                        </div>
                                      </div>
                                    )
                                  )}
                                </motion.div>
                              </div>

                              {/* Navigation Arrows */}
                              {totalSlides > 1 && (
                                <>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className={`absolute left-0 top-1/2 -translate-y-1/2 -translate-x-2 z-10 h-8 w-8 rounded-full bg-white shadow-lg border hover:bg-gray-50 ${
                                      !canGoPrev
                                        ? "opacity-50 cursor-not-allowed"
                                        : ""
                                    }`}
                                    onClick={prevSlide}
                                    disabled={!canGoPrev}
                                  >
                                    <ChevronLeft className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className={`absolute right-0 top-1/2 -translate-y-1/2 translate-x-2 z-10 h-8 w-8 rounded-full bg-white shadow-lg border hover:bg-gray-50 ${
                                      !canGoNext
                                        ? "opacity-50 cursor-not-allowed"
                                        : ""
                                    }`}
                                    onClick={nextSlide}
                                    disabled={!canGoNext}
                                  >
                                    <ChevronRight className="h-4 w-4" />
                                  </Button>
                                </>
                              )}
                            </div>

                            {/* Slide Indicators */}
                            {totalSlides > 1 && (
                              <div className="flex justify-center space-x-1.5 mt-4">
                                {Array.from(
                                  { length: totalSlides },
                                  (_, index) => (
                                    <button
                                      key={index}
                                      className={`w-1.5 h-1.5 rounded-full transition-all duration-200 ${
                                        currentSlide === index
                                          ? "bg-purple-600 w-4"
                                          : "bg-gray-300 hover:bg-gray-400"
                                      }`}
                                      onClick={() => goToSlide(index)}
                                      aria-label={`Go to slide ${index + 1}`}
                                      title={`Slide ${index + 1}`}
                                    />
                                  )
                                )}
                              </div>
                            )}
                          </motion.div>
                        )}
                      </CardContent>
                    </Card>
                  </motion.div>
                )}
              </Card>
            </motion.div>
          </div>

          <div className="flex flex-col gap-6 md:w-[50%]">
            {/* Div 3 - Game PIN Card (Top Right) */}
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.6 }}
              className=""
            >
              <Card className="bg-white/90 backdrop-blur-sm shadow-xl rounded-2xl border-0 overflow-hidden pb-3">
                <div className="bg-gradient-to-r from-green-600 to-emerald-600 p-4 text-white">
                  <CardHeader className="pb-0 px-0 pt-0 border-0">
                    <div className="flex items-center gap-3 justify-center">
                      <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
                        <Globe className="w-5 h-5 text-white" />
                      </div>
                      <div className="text-left">
                        <CardTitle className="text-xl font-bold">
                          {t("host.gamePin.title")}
                        </CardTitle>
                        <p className="text-green-100 text-xs">
                          {t("host.gamePin.subtitle")}
                        </p>
                      </div>
                    </div>
                  </CardHeader>
                </div>
                <CardContent className="p-4 space-y-4">
                  <motion.div
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.5, delay: 0.7 }}
                    className="text-center space-y-2"
                  >
                    <div className="flex items-center justify-center gap-2">
                      <motion.div
                        whileHover={{ scale: 1.05 }}
                        className="text-5xl lg:text-6xl font-black bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent tracking-wider"
                      >
                        {gameSession.game_pin}
                      </motion.div>
                      <motion.div
                        whileHover={{ scale: 1.1 }}
                        className="relative"
                      >
                        <Button
                          onClick={copyGamePin}
                          onMouseEnter={() => setIsHovered(true)}
                          onMouseLeave={() => setIsHovered(false)}
                          onMouseMove={handleMouseMove}
                          variant="ghost"
                          size="icon"
                          className="w-8 h-8 text-purple-600 hover:bg-purple-50 rounded-xl transition-all duration-300"
                        >
                          {copied ? (
                            <Check className="w-4 h-4" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </Button>
                      </motion.div>
                    </div>
                  </motion.div>

                  <motion.div
                    initial={{ y: 20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ duration: 0.5, delay: 0.8 }}
                    className="flex justify-center"
                  >
                    <div
                      className="w-48 h-48 lg:w-64 lg:h-64 border-2 border-gray-200 rounded-2xl p-2 bg-white shadow-lg cursor-pointer hover:shadow-xl transition-shadow duration-300 hover:scale-105 transform"
                      onClick={() => setShowQRDialog(true)}
                      title="Click to view larger QR code"
                    >
                      <QRCodeSVG
                        value={`${window.location.origin}/join?pin=${gameSession.game_pin}`}
                        size={240}
                        className="w-full h-full"
                        bgColor="#FFFFFF"
                        fgColor="#4C1D95"
                        level="H"
                      />
                    </div>
                  </motion.div>

                  <motion.div
                    initial={{ y: 20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ duration: 0.5, delay: 0.9 }}
                    className="text-center space-y-3"
                  >
                    <p className="text-gray-600 font-medium text-sm">
                      📱 {t("host.gamePin.scanQR")}
                    </p>

                    {/* Share Link Section */}
                    <div className="border-t border-gray-200 pt-3 space-y-3">
                      {/* <p className="text-gray-600 font-medium text-sm">
                          🔗 Bagikan Link
                        </p> */}

                      {/* Link Display and Copy */}
                      <div className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg border">
                        <LinkIcon className="w-4 h-4 text-gray-400 flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs text-gray-600 truncate font-mono">
                            {shareLink}
                          </p>
                        </div>
                        <Button
                          onClick={copyShareLink}
                          variant="ghost"
                          size="sm"
                          className="h-8 px-2 text-purple-600 hover:bg-purple-50"
                        >
                          {linkCopied ? (
                            <Check className="w-4 h-4" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </Button>
                      </div>

                      {/* Share Buttons */}
                      <div className="flex gap-2 justify-center">
                        <motion.div
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                        >
                          <Button
                            onClick={shareToWhatsApp}
                            variant="outline"
                            size="sm"
                            className="h-9 px-3 bg-green-50 border-green-200 text-green-700 hover:bg-green-100 hover:border-green-300"
                          >
                            <svg
                              className="w-4 h-4 mr-1"
                              viewBox="0 0 24 24"
                              fill="currentColor"
                            >
                              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893A11.821 11.821 0 0020.885 3.488" />
                            </svg>
                            WhatsApp
                          </Button>
                        </motion.div>

                        <motion.div
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                        >
                          <Button
                            onClick={shareToTelegram}
                            variant="outline"
                            size="sm"
                            className="h-9 px-3 bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100 hover:border-blue-300"
                          >
                            <svg
                              className="w-4 h-4 mr-1"
                              viewBox="0 0 24 24"
                              fill="currentColor"
                            >
                              <path d="m9.417 15.181-.397-.131c-.956-.3-2.023-.633-2.023-1.468 0-.31.151-.66.57-.98.29-.224.633-.309.909-.309.585 0 .996.184 1.379.568.38.383.38 1.045.38 1.045v.309c0 .472-.086.92-.258 1.303-.086.191-.188.363-.29.535-.086.145-.172.29-.172.454 0 .224.172.454.57.688.397.234.996.234 1.482.234.688 0 1.379-.138 1.896-.534.517-.397.741-.996.741-1.689 0-.535-.086-1.045-.258-1.482-.172-.437-.431-.827-.741-1.131-.31-.309-.688-.517-1.131-.688-.443-.172-.996-.258-1.689-.258-1.379 0-2.454.431-3.173 1.303-.719.872-1.045 2.023-1.045 3.402 0 .535.086 1.045.258 1.482.172.437.431.827.741 1.131.31.309.688.517 1.131.688.443.172.996.258 1.689.258 1.379 0 2.454-.431 3.173-1.303.719-.872 1.045-2.023 1.045-3.402 0-.535-.086-1.045-.258-1.482z" />
                              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 00-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z" />
                            </svg>
                            Telegram
                          </Button>
                        </motion.div>
                      </div>
                    </div>
                  </motion.div>
                </CardContent>
              </Card>
            </motion.div>
          </div>
        </motion.div>
      </main>

      {/* Kick Dialog */}
      <Dialog open={kickDialogOpen} onOpenChange={setKickDialogOpen}>
        <DialogContent className="sm:max-w-md gap-0">
          <DialogHeader className="mb-0 pb-0 border-b-0">
            <DialogTitle className="flex items-center gap-2 text-xl sm:text-2xl font-bold">
              <div className="relative bg-gradient-to-br from-red-500 to-orange-600 p-2 rounded-lg">
                <UserX className="h-5 w-5 text-white" />
              </div>
              <span className="bg-gradient-to-r from-red-600 to-orange-600 bg-clip-text text-transparent">
                {t("host.dialogs.kickPlayer.title")}
              </span>
            </DialogTitle>
            <DialogDescription>
              {t("host.dialogs.kickPlayer.description", {
                nickname: participantToKick?.nickname || "",
              })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex flex-row justify-end gap-2 mt-4">
            <Button
              variant="outline"
              onClick={() => setKickDialogOpen(false)}
              className="flex-1 sm:flex-initial"
            >
              {t("host.dialogs.cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={kickParticipant}
              className="flex-1 sm:flex-initial"
            >
              <UserX className="mr-2 h-4 w-4" />
              {t("host.dialogs.kick")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Group Selection Dialog */}
      <GroupSelectionDialog
        isOpen={showInvitationDialog}
        onClose={() => setShowInvitationDialog(false)}
        gameTitle={quiz?.title || ""}
        gamePin={gameSession?.game_pin || ""}
        sessionId={gameSession?.id || ""}
      />

      {/* Group Invitation Dialog */}
      <GroupSelectionDialog
        isOpen={showGroupInviteDialog}
        onClose={() => setShowGroupInviteDialog(false)}
        gameTitle={quiz?.title || "Quiz"}
        gamePin={gameSession?.game_pin || ""}
        sessionId={gameSession?.id}
      />

      {/* Player Invitation Dialog */}
      <InvitePlayerDialog
        isOpen={showPlayerInviteDialog}
        onClose={() => setShowPlayerInviteDialog(false)}
        gameTitle={quiz?.title || "Quiz"}
        gamePin={gameSession?.game_pin || ""}
        sessionId={gameSession?.id}
      />

      {/* QR Code Dialog */}
      <Dialog open={showQRDialog} onOpenChange={setShowQRDialog}>
        <DialogContent className="max-w-[95vw] sm:max-w-md md:max-w-lg lg:max-w-xl p-2 sm:p-4 gap-0">
          <DialogHeader className="mb-0">
            <DialogTitle>QR Code</DialogTitle>
          </DialogHeader>

          <div className="flex items-center justify-center p-2 sm:p-4">
            {/* QR Code - Maximum Size */}
            <div className="w-full max-w-[320px] sm:max-w-[400px] md:max-w-[480px] lg:max-w-[560px] aspect-square border-2 border-gray-200 rounded-2xl p-4 sm:p-6 bg-white shadow-lg">
              <QRCodeSVG
                value={`${window.location.origin}/join?pin=${gameSession?.game_pin}`}
                size={512}
                className="w-full h-full"
                bgColor="#FFFFFF"
                fgColor="#4C1D95"
                level="H"
              />
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function HostGamePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <GamePageWithLoading
      animation="slide"
      customLoadingMessage="Loading host room..."
    >
      <HostGamePageContent params={params} />
    </GamePageWithLoading>
  );
}

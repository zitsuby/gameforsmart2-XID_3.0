"use client";

import { use, useEffect, useState, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/lib/supabase";
import { generateXID } from "@/lib/id-generator";
import {
  getAllResponses,
  getParticipantResponses,
  addOrUpdateResponse,
  isOptimizedStructure,
  type ResponsesData,
  type LegacyResponse,
} from "@/lib/responses-utils";
import {
  Trophy,
  ChevronLeft,
  ChevronRight,
  CheckCircle,
  Circle,
  Gamepad2,
  HelpCircle,
  Flag,
  AlertCircle,
  Clock,
  Users,
  Target,
  Zap,
  Star,
  ArrowRight,
  ArrowLeft,
  BookOpen,
  Brain,
  NotebookPen,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { GamePageWithLoading } from "@/components/ui/page-with-loading";
import { useI18n } from "@/hooks/use-i18n";
import Image from "next/image";

interface Answer {
  id: string;
  answer: string;
  image?: string;
}

interface Question {
  id: string;
  question: string;
  points: number;
  image?: string;
  correct: string;
  type: string;
  answers: Answer[];
}

interface PlayerAnswer {
  question_id: string;
  answer_id: string;
  // response_time removed in simplified structure
}

interface GameState {
  sessionId: string;
  participantId: string;
  totalQuestions: number;
  status: string;
  questions: Question[];
  score: number;
  rank: number;
  totalPlayers: number;
  totalTimeMinutes: number | null;
  gameStartTime: Date | null;
  timeLeft: number;
  gameEndMode?: "first_finish" | "wait_timer";
  allowJoinAfterStart?: boolean;
  questionLimit?: string;
  totalAvailableQuestions?: number;
}

function PlayActiveGamePageContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();
  const participantId = searchParams.get("participant");
  const { t } = useI18n();

  const [gameState, setGameState] = useState<GameState | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [playerAnswers, setPlayerAnswers] = useState<Map<string, PlayerAnswer>>(
    new Map()
  );
  const [isConnected, setIsConnected] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showFinishConfirmation, setShowFinishConfirmation] = useState(false);
  const [doubtfulQuestions, setDoubtfulQuestions] = useState<Set<string>>(
    new Set()
  );
  const [questionTransition, setQuestionTransition] = useState(false);
  const [selectedAnswerId, setSelectedAnswerId] = useState<string | null>(null);
  const [showStats, setShowStats] = useState(false);
  const [hasShownCompletionDialog, setHasShownCompletionDialog] =
    useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const pollRef = useRef<NodeJS.Timeout | null>(null);
  const mountedRef = useRef(false);
  const submitTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastSubmissionRef = useRef<{
    questionId: string;
    answerId: string;
    timestamp: number;
  } | null>(null);
  const pendingRequests = useRef<Set<string>>(new Set());
  const processedResponses = useRef<Set<string>>(new Set());

  // New refs for local storage sync
  const syncTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const pendingAnswers = useRef<Map<string, PlayerAnswer>>(new Map());
  const lastSyncAttempt = useRef<number>(0);

  // Simple obfuscation function (not cryptographically secure, just to deter casual inspection)
  const obfuscateData = (data: string): string => {
    return btoa(data.split("").reverse().join(""));
  };

  const deobfuscateData = (data: string): string => {
    try {
      return atob(data).split("").reverse().join("");
    } catch {
      return data; // Return original if deobfuscation fails
    }
  };

  // Local Storage Functions for Answer Backup (with obfuscation)
  const saveAnswersToLocalStorage = (answers: Map<string, PlayerAnswer>) => {
    if (typeof window !== "undefined" && gameState) {
      const storageKey = `gfs_${gameState.sessionId.slice(
        -8
      )}_${gameState.participantId.slice(-8)}`;
      const answersArray = Array.from(answers.entries()).map(
        ([questionId, answer]) => ({
          q: questionId.slice(-8), // Only store last 8 chars of question ID
          a: answer.answer_id,
        })
      );

      try {
        const dataToStore = JSON.stringify({
          d: answersArray, // 'd' for data
          t: Date.now(), // 't' for timestamp
          v: 1, // 'v' for version
        });

        localStorage.setItem(storageKey, obfuscateData(dataToStore));
        console.log(
          `💾 Saved ${answersArray.length} answers to localStorage (obfuscated)`
        );
      } catch (error) {
        console.error("Error saving answers to localStorage:", error);
      }
    }
  };

  const loadAnswersFromLocalStorage = (): Map<string, PlayerAnswer> => {
    if (typeof window !== "undefined" && gameState) {
      const storageKey = `gfs_${gameState.sessionId.slice(
        -8
      )}_${gameState.participantId.slice(-8)}`;

      // Also check for old format for backward compatibility
      const oldStorageKey = `answers_${gameState.sessionId}_${gameState.participantId}`;

      try {
        let stored = localStorage.getItem(storageKey);
        let isOldFormat = false;

        // Fallback to old format if new format not found
        if (!stored) {
          stored = localStorage.getItem(oldStorageKey);
          isOldFormat = true;
        }

        if (stored) {
          let data;

          if (isOldFormat) {
            // Handle old format
            data = JSON.parse(stored);

            if (
              data.answers &&
              data.sessionId === gameState.sessionId &&
              data.participantId === gameState.participantId &&
              Date.now() - data.timestamp < 3600000
            ) {
              const answersMap = new Map<string, PlayerAnswer>();
              data.answers.forEach((item: any) => {
                answersMap.set(item.questionId, {
                  question_id: item.question_id,
                  answer_id: item.answer_id,
                });
              });

              console.log(
                `📥 Loaded ${answersMap.size} answers from localStorage (old format)`
              );
              // Migrate to new format
              saveAnswersToLocalStorage(answersMap);
              localStorage.removeItem(oldStorageKey);
              return answersMap;
            }
          } else {
            // Handle new obfuscated format
            const deobfuscated = deobfuscateData(stored);
            data = JSON.parse(deobfuscated);

            // Validate data structure and freshness (max 1 hour old)
            if (data.d && data.v === 1 && Date.now() - data.t < 3600000) {
              const answersMap = new Map<string, PlayerAnswer>();

              // Match shortened question IDs with full IDs from gameState
              data.d.forEach((item: any) => {
                const fullQuestionId = gameState.questions.find(
                  (q) => q.id.slice(-8) === item.q
                )?.id;

                if (fullQuestionId) {
                  answersMap.set(fullQuestionId, {
                    question_id: fullQuestionId,
                    answer_id: item.a,
                  });
                }
              });

              console.log(
                `📥 Loaded ${answersMap.size} answers from localStorage (obfuscated)`
              );
              return answersMap;
            }
          }

          // Remove stale or invalid data
          console.log("🗑️ Removing stale/invalid localStorage answers");
          localStorage.removeItem(storageKey);
          if (isOldFormat) localStorage.removeItem(oldStorageKey);
        }
      } catch (error) {
        console.error("Error loading answers from localStorage:", error);
        // Clean up potentially corrupted data
        localStorage.removeItem(storageKey);
        localStorage.removeItem(oldStorageKey);
      }
    }

    return new Map();
  };

  const clearAnswersFromLocalStorage = () => {
    if (typeof window !== "undefined" && gameState) {
      const storageKey = `gfs_${gameState.sessionId.slice(
        -8
      )}_${gameState.participantId.slice(-8)}`;
      const oldStorageKey = `answers_${gameState.sessionId}_${gameState.participantId}`;

      localStorage.removeItem(storageKey);
      localStorage.removeItem(oldStorageKey); // Clean up old format too
      console.log("🗑️ Cleared answers from localStorage");
    }
  };

  // Helper function to check if response exists for a question
  const checkResponseExists = async (questionId: string): Promise<boolean> => {
    if (!gameState) return false;

    try {
      const { data: sessionData } = await supabase
        .from("game_sessions")
        .select("responses")
        .eq("id", gameState.sessionId)
        .single();

      const responses = sessionData?.responses || [];
      const participantResponses = getParticipantResponses(
        responses,
        gameState.participantId,
        gameState.sessionId
      );
      const existingResponse = participantResponses.find(
        (r: any) => r.question_id === questionId
      );

      if (existingResponse) {
        console.log(
          `📋 Response entry exists for question ${questionId}:`,
          existingResponse
        );
        return true;
      } else {
        console.log(`📋 No response entry found for question ${questionId}`);
        return false;
      }
    } catch (error) {
      console.error(
        `❌ Error checking response entry for question ${questionId}:`,
        error
      );
      return false;
    }
  };

  // Helper function to update participant started time with retry mechanism
  const updateParticipantStartedTime = async (
    sessionId: string,
    participantId: string,
    retryCount: number = 0
  ): Promise<void> => {
    const maxRetries = 3;
    const retryDelay = 1000; // 1 second

    try {
      console.log(
        `🔧 Updating started time for participant: ${participantId} (attempt ${
          retryCount + 1
        })`
      );

      // Get current participants with retry
      const { data: sessionData, error: sessionError } = await supabase
        .from("game_sessions")
        .select("participants")
        .eq("id", sessionId)
        .single();

      if (sessionError) {
        console.error("Error fetching session data:", sessionError);

        // Retry if it's a temporary error and we haven't exceeded max retries
        if (
          retryCount < maxRetries &&
          (sessionError.code === "PGRST116" ||
            sessionError.message?.includes("timeout"))
        ) {
          console.log(
            `🔄 Retrying in ${retryDelay}ms... (${
              retryCount + 1
            }/${maxRetries})`
          );
          setTimeout(() => {
            updateParticipantStartedTime(
              sessionId,
              participantId,
              retryCount + 1
            );
          }, retryDelay);
        }
        return;
      }

      const participants = sessionData?.participants || [];
      const currentParticipant = participants.find(
        (p: any) => p.id === participantId
      );

      console.log(`📊 Current participant data:`, currentParticipant);

      // Only update if participant exists and started time is not yet set
      // Check for both null and undefined values, and empty strings
      if (
        currentParticipant &&
        (currentParticipant.started === null ||
          currentParticipant.started === undefined ||
          currentParticipant.started === "" ||
          !currentParticipant.started)
      ) {
        const startedTime = new Date().toISOString();
        const updatedParticipants = participants.map((p: any) =>
          p.id === participantId ? { ...p, started: startedTime } : p
        );

        console.log(`🔄 Attempting to update participants array:`, {
          participantId,
          startedTime,
          participantsBefore: participants.length,
          participantsAfter: updatedParticipants.length,
        });

        const { error: updateError } = await supabase
          .from("game_sessions")
          .update({ participants: updatedParticipants })
          .eq("id", sessionId);

        if (updateError) {
          console.error("Error updating participants:", updateError);

          // Retry if it's a temporary error and we haven't exceeded max retries
          if (
            retryCount < maxRetries &&
            (updateError.code === "PGRST116" ||
              updateError.message?.includes("timeout"))
          ) {
            console.log(
              `🔄 Retrying update in ${retryDelay}ms... (${
                retryCount + 1
              }/${maxRetries})`
            );
            setTimeout(() => {
              updateParticipantStartedTime(
                sessionId,
                participantId,
                retryCount + 1
              );
            }, retryDelay);
          }
          return;
        }

        console.log(
          `✅ Updated participant started time: ${participantId} at ${startedTime}`
        );

        // Verify the update was successful
        setTimeout(async () => {
          try {
            const { data: verifyData } = await supabase
              .from("game_sessions")
              .select("participants")
              .eq("id", sessionId)
              .single();

            const verifyParticipant = verifyData?.participants?.find(
              (p: any) => p.id === participantId
            );
            if (verifyParticipant?.started) {
              console.log(
                `✅ Verified participant started time: ${verifyParticipant.started}`
              );
            } else {
              console.warn(
                `⚠️ Verification failed - started time still not set for ${participantId}`
              );
              // One more retry if verification fails
              if (retryCount < maxRetries) {
                updateParticipantStartedTime(
                  sessionId,
                  participantId,
                  retryCount + 1
                );
              }
            }
          } catch (verifyError) {
            console.error("Error verifying started time update:", verifyError);
          }
        }, 500); // Verify after 500ms
      } else if (currentParticipant && currentParticipant.started) {
        console.log(
          `⏰ Participant already has started time: ${currentParticipant.started}`
        );
      } else {
        console.warn(`⚠️ Participant not found: ${participantId}`);

        // If participant not found, retry a few times as they might be added by another process
        if (retryCount < maxRetries) {
          console.log(
            `🔄 Participant not found, retrying in ${retryDelay}ms... (${
              retryCount + 1
            }/${maxRetries})`
          );
          setTimeout(() => {
            updateParticipantStartedTime(
              sessionId,
              participantId,
              retryCount + 1
            );
          }, retryDelay);
        }
      }
    } catch (error) {
      console.error("Error updating participant started time:", error);

      // Retry on unexpected errors
      if (retryCount < maxRetries) {
        console.log(
          `🔄 Unexpected error, retrying in ${retryDelay}ms... (${
            retryCount + 1
          }/${maxRetries})`
        );
        setTimeout(() => {
          updateParticipantStartedTime(
            sessionId,
            participantId,
            retryCount + 1
          );
        }, retryDelay);
      }
    }
  };

  // Enhanced batch sync function
  const batchSyncAnswers = async (
    answersToSync: Map<string, PlayerAnswer>
  ): Promise<boolean> => {
    if (!gameState || answersToSync.size === 0) return true;

    try {
      console.log(`🔄 Batch syncing ${answersToSync.size} answers...`);

      const { data: sessionData } = await supabase
        .from("game_sessions")
        .select("responses")
        .eq("id", gameState.sessionId)
        .single();

      const responses = sessionData?.responses || [];
      let updatedResponses = [...responses];

      // Process all answers in batch
      for (const [questionId, answer] of answersToSync.entries()) {
        const participantResponses = getParticipantResponses(
          updatedResponses,
          gameState.participantId,
          gameState.sessionId
        );

        // Find existing response or create new one
        let existingResponse = participantResponses.find(
          (r: any) => r.question_id === questionId
        );

        const newResponse = {
          id: existingResponse?.id || generateXID(),
          participant_id: gameState.participantId,
          session_id: gameState.sessionId,
          question_id: questionId,
          answer_id: answer.answer_id,
        };

        updatedResponses = addOrUpdateResponse(
          updatedResponses,
          gameState.sessionId,
          newResponse
        );
      }

      const { error } = await supabase
        .from("game_sessions")
        .update({ responses: updatedResponses })
        .eq("id", gameState.sessionId);

      if (error) {
        console.error("Error in batch sync:", error);
        return false;
      }

      console.log(
        `✅ Successfully synced ${answersToSync.size} answers to database`
      );
      return true;
    } catch (error) {
      console.error("Error in batchSyncAnswers:", error);
      return false;
    }
  };

  // Debounced sync function to avoid too frequent calls
  const debouncedSync = () => {
    if (syncTimeoutRef.current) {
      clearTimeout(syncTimeoutRef.current);
    }

    syncTimeoutRef.current = setTimeout(async () => {
      const now = Date.now();

      // Avoid too frequent sync attempts (min 2 seconds between attempts)
      if (now - lastSyncAttempt.current < 2000) {
        console.log("⏳ Skipping sync - too frequent");
        return;
      }

      if (pendingAnswers.current.size > 0) {
        lastSyncAttempt.current = now;
        const answersToSync = new Map(pendingAnswers.current);

        const success = await batchSyncAnswers(answersToSync);

        if (success) {
          // Remove successfully synced answers from pending
          for (const questionId of answersToSync.keys()) {
            pendingAnswers.current.delete(questionId);
          }
          console.log(
            `🎯 Cleared ${answersToSync.size} answers from pending queue`
          );
        } else {
          console.warn("⚠️ Batch sync failed, answers remain in pending queue");
        }
      }
    }, 1500); // 1.5 second debounce
  };

  // Legacy function for backward compatibility - now uses batch sync
  const saveResponseAnswer = async (
    questionId: string,
    answerId: string
  ): Promise<boolean> => {
    if (!gameState) return false;

    // Add to pending answers for batch sync
    pendingAnswers.current.set(questionId, {
      question_id: questionId,
      answer_id: answerId,
    });

    // Trigger debounced sync
    debouncedSync();

    // For immediate feedback, return true (actual sync happens in background)
    return true;
  };

  const startTimers = (gameData: GameState) => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (pollRef.current) clearInterval(pollRef.current);

    if (
      gameData.totalTimeMinutes &&
      gameData.gameStartTime &&
      gameData.status === "active"
    ) {
      timerRef.current = setInterval(() => {
        const now = new Date();
        const totalTimeMs = gameData.totalTimeMinutes! * 60 * 1000;
        const endTime = new Date(
          gameData.gameStartTime!.getTime() + totalTimeMs
        );
        const remaining = Math.max(0, endTime.getTime() - now.getTime());
        const timeLeftSeconds = Math.ceil(remaining / 1000);

        if (remaining <= 0) {
          if (timerRef.current) clearInterval(timerRef.current);
          (async () => {
            try {
              console.log(
                "⏰ Time ran out - updating participant ended time and calculating score"
              );

              // Get current participants data
              const { data: sessionData, error: sessionError } = await supabase
                .from("game_sessions")
                .select("participants, status")
                .eq("id", gameData.sessionId)
                .single();

              if (sessionError) {
                console.error("Error fetching session data:", sessionError);
              } else if (sessionData) {
                const currentParticipants = sessionData.participants || [];
                const endTime = new Date().toISOString();

                // Update participants: set ended time only for current participant if not already set
                const updatedParticipants = currentParticipants.map(
                  (participant: any) => {
                    if (
                      participant.id === gameData.participantId &&
                      !participant.ended
                    ) {
                      console.log(
                        `⏰ Setting ended time for current participant ${participant.nickname} (time up)`
                      );
                      return {
                        ...participant,
                        ended: endTime,
                      };
                    }
                    return participant;
                  }
                );

                // Update participants data if there are changes
                if (
                  JSON.stringify(currentParticipants) !==
                  JSON.stringify(updatedParticipants)
                ) {
                  await supabase
                    .from("game_sessions")
                    .update({ participants: updatedParticipants })
                    .eq("id", gameData.sessionId);
                }

                // If game status is still active, update it to finished (time up scenario)
                if (sessionData.status === "active") {
                  console.log("⏰ Time up - updating game status to finished");
                  await supabase
                    .from("game_sessions")
                    .update({
                      status: "finished",
                      ended_at: endTime,
                    })
                    .eq("id", gameData.sessionId);
                }
              }

              await supabase.rpc("calculate_score", {
                session_id_input: gameData.sessionId,
                participant_id_input: gameData.participantId,
              });
            } catch (error) {
              console.error("Error handling time up scenario:", error);
            } finally {
              router.push(
                `/results/${resolvedParams.id}?participant=${participantId}`
              );
            }
          })();
          return;
        }

        setGameState((prev) =>
          prev ? { ...prev, timeLeft: timeLeftSeconds } : null
        );
      }, 1000);
    }

    pollRef.current = setInterval(async () => {
      try {
        const { data: session, error } = await supabase
          .from("game_sessions")
          .select("status")
          .eq("id", resolvedParams.id)
          .single();

        if (!error && session.status === "finished") {
          try {
            console.log("🔴 Host ended game - calculating final score");

            await supabase.rpc("calculate_score", {
              session_id_input: gameData.sessionId,
              participant_id_input: gameData.participantId,
            });
          } catch (err) {
            console.error(
              "Error calculating score when game is finished:",
              err
            );
          } finally {
            router.push(
              `/results/${resolvedParams.id}?participant=${participantId}`
            );
          }
        }
        setIsConnected(true);
      } catch (error) {
        setIsConnected(false);
      }
    }, 3000);
  };

  // Pre-load and cache questions in localStorage (SECURE - without correct answers)
  const preloadQuestionsToCache = async (
    questions: Question[],
    sessionId: string,
    participantId: string
  ) => {
    try {
      const cacheKey = `gfs_qc_${sessionId.slice(-8)}_${participantId.slice(
        -8
      )}`;

      // Remove sensitive data (correct answers) before caching
      const sanitizedQuestions = questions.map((q) => ({
        id: q.id,
        question: q.question,
        points: q.points,
        image: q.image,
        type: q.type,
        // ❌ REMOVED: correct field (security risk)
        answers: q.answers.map((a) => ({
          id: a.id,
          answer: a.answer,
          image: a.image,
          // ❌ REMOVED: is_correct field if it exists
        })),
      }));

      const questionsWithMetadata = {
        q: sanitizedQuestions, // 'q' for questions
        t: new Date().toISOString(), // 't' for timestamp
        s: sessionId.slice(-8), // 's' for session (shortened)
        p: participantId.slice(-8), // 'p' for participant (shortened)
        c: questions.length, // 'c' for count
        v: 2, // 'v' for version (v2 = secure)
      };

      // Obfuscate the cached data
      const obfuscatedData = obfuscateData(
        JSON.stringify(questionsWithMetadata)
      );
      localStorage.setItem(cacheKey, obfuscatedData);

      console.log(
        `💾 Cached ${questions.length} questions to localStorage for faster navigation (SECURE - no answers)`
      );

      // Pre-load images in background (use original questions for image URLs)
      preloadImages(questions);
    } catch (error) {
      console.error("Error caching questions to localStorage:", error);
    }
  };

  // Pre-load images for better performance
  const preloadImages = (questions: Question[]) => {
    questions.forEach((question, questionIndex) => {
      // Preload question image
      // Backward compatibility: support both 'img' and 'image'
      const questionImage = question.img ?? question.image;
      if (questionImage) {
        const questionImg = new (window as any).Image();
        questionImg.onload = () =>
          console.log(`Preloaded question ${questionIndex + 1} image`);
        questionImg.onerror = () =>
          console.warn(`Failed to preload question ${questionIndex + 1} image`);
        questionImg.src = questionImage;
      }

      // Preload answer images
      question.answers?.forEach((answer, answerIndex) => {
        // Backward compatibility: support both 'img' and 'image'
        const answerImage = answer.img ?? answer.image;
        if (answerImage) {
          const answerImg = new (window as any).Image();
          answerImg.onload = () =>
            console.log(
              `Preloaded question ${questionIndex + 1} answer ${
                answerIndex + 1
              } image`
            );
          answerImg.onerror = () =>
            console.warn(
              `Failed to preload question ${questionIndex + 1} answer ${
                answerIndex + 1
              } image`
            );
          answerImg.src = answer.image;
        }
      });
    });
  };

  // Load questions from cache if available (SECURE format)
  const loadQuestionsFromCache = (sessionId: string, participantId: string) => {
    try {
      const cacheKey = `gfs_qc_${sessionId.slice(-8)}_${participantId.slice(
        -8
      )}`;
      const oldCacheKey = `questions_cache_${sessionId}_${participantId}`;

      let cached = localStorage.getItem(cacheKey);
      let isOldFormat = false;

      // Fallback to old format for backward compatibility
      if (!cached) {
        cached = localStorage.getItem(oldCacheKey);
        isOldFormat = true;
      }

      if (cached) {
        let questionsData;

        if (isOldFormat) {
          // Handle old format (INSECURE - contains correct answers)
          questionsData = JSON.parse(cached);

          if (
            questionsData.questions &&
            questionsData.sessionId === sessionId &&
            questionsData.participantId === participantId
          ) {
            console.log(
              `📥 Loaded ${questionsData.questions.length} questions from cache (OLD FORMAT - MIGRATING)`
            );

            // Migrate to secure format and remove old cache
            preloadQuestionsToCache(
              questionsData.questions,
              sessionId,
              participantId
            );
            localStorage.removeItem(oldCacheKey);

            return questionsData.questions;
          }
        } else {
          // Handle new secure format
          const deobfuscated = deobfuscateData(cached);
          questionsData = JSON.parse(deobfuscated);

          if (
            questionsData.q &&
            questionsData.v === 2 &&
            questionsData.s === sessionId.slice(-8) &&
            questionsData.p === participantId.slice(-8)
          ) {
            console.log(
              `📥 Loaded ${questionsData.q.length} questions from cache (SECURE FORMAT)`
            );

            // Note: These questions don't have correct answers - that's intentional for security
            return questionsData.q;
          }
        }
      }
    } catch (error) {
      console.error("Error loading questions from cache:", error);
      // Clean up potentially corrupted cache
      const cacheKey = `gfs_qc_${sessionId.slice(-8)}_${participantId.slice(
        -8
      )}`;
      const oldCacheKey = `questions_cache_${sessionId}_${participantId}`;
      localStorage.removeItem(cacheKey);
      localStorage.removeItem(oldCacheKey);
    }
    return null;
  };

  // Load shuffled questions from cache if available
  const loadShuffledQuestionsFromCache = (
    sessionId: string,
    participantId: string
  ) => {
    try {
      const shuffledCacheKey = `gfs_sq_${sessionId.slice(
        -8
      )}_${participantId.slice(-8)}`;
      const oldCacheKey = `shuffled_questions_${sessionId}_${participantId}`;

      let cached = localStorage.getItem(shuffledCacheKey);
      let isOldFormat = false;

      // Fallback to old format for backward compatibility
      if (!cached) {
        cached = localStorage.getItem(oldCacheKey);
        isOldFormat = true;
      }

      if (cached) {
        let questionsData;

        if (isOldFormat) {
          // Handle old format (INSECURE - contains correct answers)
          questionsData = JSON.parse(cached);

          if (
            questionsData.questions &&
            questionsData.sessionId === sessionId &&
            questionsData.participantId === participantId &&
            questionsData.timestamp
          ) {
            const cacheAge =
              new Date().getTime() -
              new Date(questionsData.timestamp).getTime();
            const maxAge = 24 * 60 * 60 * 1000; // 24 hours

            if (cacheAge <= maxAge) {
              console.log(
                `📥 Loaded ${questionsData.questions.length} shuffled questions from cache (OLD FORMAT - MIGRATING)`
              );

              // Migrate to secure format and remove old cache
              saveShuffledQuestionsToCache(
                questionsData.questions,
                sessionId,
                participantId
              );
              localStorage.removeItem(oldCacheKey);

              return questionsData.questions;
            } else {
              localStorage.removeItem(oldCacheKey);
            }
          }
        } else {
          // Handle new secure format
          const deobfuscated = deobfuscateData(cached);
          questionsData = JSON.parse(deobfuscated);

          if (
            questionsData.q &&
            questionsData.v === 2 &&
            questionsData.s === sessionId.slice(-8) &&
            questionsData.p === participantId.slice(-8)
          ) {
            const cacheAge =
              new Date().getTime() - new Date(questionsData.t).getTime();
            const maxAge = 24 * 60 * 60 * 1000; // 24 hours

            if (cacheAge <= maxAge) {
              console.log(
                `📥 Loaded ${questionsData.q.length} shuffled questions from cache (SECURE FORMAT)`
              );

              // Note: These questions don't have correct answers - that's intentional for security
              return questionsData.q;
            } else {
              console.log(
                "🗑️ Secure shuffled questions cache expired, removing..."
              );
              localStorage.removeItem(shuffledCacheKey);
            }
          }
        }
      }
    } catch (error) {
      console.error("Error loading shuffled questions from cache:", error);
      // Clean up potentially corrupted cache
      const shuffledCacheKey = `gfs_sq_${sessionId.slice(
        -8
      )}_${participantId.slice(-8)}`;
      const oldCacheKey = `shuffled_questions_${sessionId}_${participantId}`;
      localStorage.removeItem(shuffledCacheKey);
      localStorage.removeItem(oldCacheKey);
    }
    return null;
  };

  // Save shuffled questions to cache (WITHOUT correct answers for security)
  const saveShuffledQuestionsToCache = (
    questions: Question[],
    sessionId: string,
    participantId: string
  ) => {
    try {
      const shuffledCacheKey = `gfs_sq_${sessionId.slice(
        -8
      )}_${participantId.slice(-8)}`;

      // Remove sensitive data (correct answers) before caching
      const sanitizedQuestions = questions.map((q) => ({
        id: q.id,
        question: q.question,
        points: q.points,
        image: q.image,
        type: q.type,
        // ❌ REMOVED: correct field (security risk)
        answers: q.answers.map((a) => ({
          id: a.id,
          answer: a.answer,
          image: a.image,
          // ❌ REMOVED: is_correct field if it exists
        })),
      }));

      const questionsWithMetadata = {
        q: sanitizedQuestions, // 'q' for questions
        t: new Date().toISOString(), // 't' for timestamp
        s: sessionId.slice(-8), // 's' for session (shortened)
        p: participantId.slice(-8), // 'p' for participant (shortened)
        c: questions.length, // 'c' for count
        v: 2, // 'v' for version (v2 = secure)
      };

      // Obfuscate the cached data
      const obfuscatedData = obfuscateData(
        JSON.stringify(questionsWithMetadata)
      );
      localStorage.setItem(shuffledCacheKey, obfuscatedData);

      console.log(
        `💾 Cached ${questions.length} shuffled questions for participant ${participantId} (SECURE - no answers)`
      );
    } catch (error) {
      console.error("Error caching shuffled questions:", error);
    }
  };

  // Clean up old cache entries (including insecure ones)
  const cleanupOldCache = () => {
    try {
      const keys = Object.keys(localStorage);
      const questionsCacheKeys = keys.filter(
        (key) =>
          key.startsWith("questions_cache_") || // OLD INSECURE FORMAT
          key.startsWith("shuffled_questions_") || // OLD INSECURE FORMAT
          key.startsWith("gfs_sq_") || // NEW SECURE SHUFFLED FORMAT
          key.startsWith("gfs_qc_") || // NEW SECURE QUESTIONS FORMAT
          key.startsWith("answers_") || // OLD ANSWER FORMAT
          key.startsWith("gfs_") // NEW ANSWER FORMAT
      );

      questionsCacheKeys.forEach((key) => {
        try {
          // Immediately remove old insecure questions cache
          if (key.startsWith("questions_cache_")) {
            localStorage.removeItem(key);
            console.log(
              `🔒 SECURITY: Removed insecure questions cache: ${key}`
            );
            return;
          }

          // Immediately remove old insecure shuffled questions cache
          if (key.startsWith("shuffled_questions_")) {
            localStorage.removeItem(key);
            console.log(`🔒 SECURITY: Removed insecure shuffled cache: ${key}`);
            return;
          }

          // Immediately remove old answer format
          if (key.startsWith("answers_")) {
            localStorage.removeItem(key);
            console.log(`🔒 SECURITY: Removed old answer format: ${key}`);
            return;
          }

          const cached = localStorage.getItem(key);
          if (cached) {
            let data;
            let cacheAge;

            // Handle different formats
            if (
              key.startsWith("gfs_sq_") ||
              key.startsWith("gfs_qc_") ||
              key.startsWith("gfs_")
            ) {
              // New obfuscated format
              try {
                const deobfuscated = deobfuscateData(cached);
                data = JSON.parse(deobfuscated);
                cacheAge = new Date().getTime() - new Date(data.t).getTime();
              } catch {
                // Invalid obfuscated data
                localStorage.removeItem(key);
                console.log(`🗑️ Removed corrupted obfuscated cache: ${key}`);
                return;
              }
            } else {
              // Old format
              data = JSON.parse(cached);
              cacheAge =
                new Date().getTime() - new Date(data.timestamp).getTime();
            }

            const maxAge = 24 * 60 * 60 * 1000; // 24 hours

            if (cacheAge > maxAge) {
              localStorage.removeItem(key);
              console.log(`🗑️ Removed expired cache entry: ${key}`);
            }
          }
        } catch (e) {
          localStorage.removeItem(key);
          console.log(`🗑️ Removed invalid cache entry: ${key}`);
        }
      });
    } catch (error) {
      console.error("Error cleaning up cache:", error);
    }
  };

  // Force cleanup of all insecure cache entries
  const forceCleanupInsecureCache = () => {
    try {
      const keys = Object.keys(localStorage);
      let removedCount = 0;

      keys.forEach((key) => {
        if (
          key.startsWith("questions_cache_") ||
          key.startsWith("shuffled_questions_") ||
          key.startsWith("answers_")
        ) {
          localStorage.removeItem(key);
          removedCount++;
          console.log(`🔒 FORCE CLEANUP: Removed insecure cache: ${key}`);
        }
      });

      if (removedCount > 0) {
        console.log(
          `🔒 SECURITY: Force removed ${removedCount} insecure cache entries`
        );
      }
    } catch (error) {
      console.error("Error in force cleanup:", error);
    }
  };

  const loadGameData = async () => {
    try {
      console.log(`🚀 Loading game data for participant: ${participantId}`);

      // Force cleanup insecure cache on every load
      forceCleanupInsecureCache();

      // Make cleanup function available globally for manual cleanup
      if (typeof window !== "undefined") {
        (window as any).cleanupInsecureCache = forceCleanupInsecureCache;
        console.log(
          "🔧 Manual cleanup available: window.cleanupInsecureCache()"
        );
      }

      // Early attempt to set started time - this ensures it's set as soon as possible
      if (participantId) {
        console.log(
          `🔧 Early attempt to set started time for: ${participantId}`
        );
        updateParticipantStartedTime(resolvedParams.id, participantId);
      }

      const { data: session, error: sessionError } = await supabase
        .from("game_sessions")
        .select(
          "id, status, quiz_id, total_time_minutes, started_at, game_end_mode, allow_join_after_start, question_limit, current_questions"
        )
        .eq("id", resolvedParams.id)
        .single();

      if (sessionError) throw sessionError;

      if (session.status === "finished") {
        router.push(
          `/results/${resolvedParams.id}?participant=${participantId}`
        );
        return;
      }

      if (session.status === "waiting") {
        router.push(`/play/${resolvedParams.id}?participant=${participantId}`);
        return;
      }

      // First, try to load shuffled questions from cache
      let finalQuestions = loadShuffledQuestionsFromCache(
        session.id,
        participantId!
      );
      let shouldCacheOriginal = false;
      let shouldCacheShuffled = false;

      if (finalQuestions) {
        console.log(
          "🎯 Using cached shuffled questions - no re-shuffling needed!"
        );
      } else {
        // Load original questions from cache or database
        let questions = loadQuestionsFromCache(session.id, participantId!);

        // Use current_questions from session if available, otherwise fallback to quiz table
        if (!questions) {
          if (
            session.current_questions &&
            session.current_questions.length > 0
          ) {
            console.log("Using current_questions from session...");
            questions = session.current_questions;
            shouldCacheOriginal = true; // Cache the session questions
          } else {
            console.log(
              "No current_questions in session, fetching from quiz table..."
            );
            const { data: quizData, error: questionsError } = await supabase
              .from("quizzes")
              .select("questions")
              .eq("id", session.quiz_id)
              .single();

            if (questionsError) throw questionsError;

            questions = quizData?.questions || [];
            shouldCacheOriginal = true; // Mark for caching after processing
          }
        }

        finalQuestions = questions;

        // If using current_questions from session, we need to shuffle them for each player
        if (session.current_questions && session.current_questions.length > 0) {
          console.log("🔀 Shuffling current_questions for participant...");
          console.log(
            `Input validation: questions length = ${questions.length}, participantId = ${participantId}`
          );

          // Validate inputs before calling shuffle function
          if (!participantId || participantId.trim() === "") {
            console.warn(
              "No valid participant ID for shuffling, using original order"
            );
            finalQuestions = questions;
          } else {
            // Use the new database function to shuffle questions for this player
            console.log("Calling shuffle_questions_for_player with:", {
              questionsCount: questions.length,
              participantId: participantId.trim(),
              firstQuestionId: questions[0]?.id,
            });

            const { data: shuffledQuestions, error: shuffleError } =
              await supabase.rpc("shuffle_questions_for_player", {
                p_questions: questions,
                p_participant_id: participantId.trim(),
              });

            if (shuffleError) {
              console.error("Error shuffling questions:", shuffleError);
              console.error(
                "Shuffle error details:",
                JSON.stringify(shuffleError, null, 2)
              );

              // Check if it's a function overload conflict
              if (
                shuffleError.code === "PGRST203" &&
                shuffleError.message?.includes(
                  "Could not choose the best candidate function"
                )
              ) {
                console.warn(
                  "⚠️ Function overload conflict detected. Please run script 96-fix-function-overload-conflict.sql to fix database functions."
                );
              }

              // Fallback to original questions if shuffle fails
              finalQuestions = questions;
              console.log(
                "⚠️ Using original question order due to shuffle error"
              );
            } else if (
              shuffledQuestions &&
              Array.isArray(shuffledQuestions) &&
              shuffledQuestions.length > 0
            ) {
              finalQuestions = shuffledQuestions;
              shouldCacheShuffled = true; // Mark shuffled questions for caching
              console.log(
                `✅ Questions shuffled for participant ${participantId}`
              );
            } else {
              console.warn(
                "Shuffle function returned empty/invalid result, using original questions"
              );
              finalQuestions = questions;
            }
          }
        }
      }

      // Answer shuffling removed per user request
      console.log("✅ Using original answer order (answer shuffling disabled)");

      // Get participants from game_sessions.participants JSONB
      const { data: sessionData, error: participantsError } = await supabase
        .from("game_sessions")
        .select("participants")
        .eq("id", resolvedParams.id)
        .single();

      if (participantsError) throw participantsError;

      const allParticipants = (sessionData?.participants || []).sort(
        (a: any, b: any) => (b.score || 0) - (a.score || 0)
      );
      const participant = allParticipants.find(
        (p: any) => p.id === participantId
      );

      if (!participant) throw new Error("Participant not found in session");

      console.log(`👤 Participant found:`, participant);

      // Get existing answers from game_sessions.responses JSONB
      const { data: responsesData, error: answersError } = await supabase
        .from("game_sessions")
        .select("responses")
        .eq("id", resolvedParams.id)
        .single();

      if (answersError) throw answersError;

      const existingAnswers = getParticipantResponses(
        responsesData?.responses || [],
        participantId!,
        session.id
      );

      // Since we're using current_questions, we don't need to handle question consistency
      // All players get the same set of questions from current_questions
      console.log(
        `✅ Using ${finalQuestions.length} questions for participant ${participantId}`
      );

      // Cache questions to localStorage for faster future loads
      if (shouldCacheOriginal && finalQuestions.length > 0) {
        await preloadQuestionsToCache(
          finalQuestions,
          session.id,
          participantId!
        );
      }

      // Cache shuffled questions separately to prevent re-shuffling on refresh
      if (shouldCacheShuffled && finalQuestions.length > 0) {
        saveShuffledQuestionsToCache(
          finalQuestions,
          session.id,
          participantId!
        );
      }

      const answersMap = new Map<string, PlayerAnswer>();
      existingAnswers?.forEach((answer: any) => {
        if (answer.answer_id) {
          // Only add if answer_id is not null
          answersMap.set(answer.question_id, {
            question_id: answer.question_id,
            answer_id: answer.answer_id,
          });
        }
      });

      const rank =
        allParticipants.findIndex((p: any) => p.id === participantId) + 1;
      const gameStartTime = session.started_at
        ? new Date(session.started_at)
        : null;

      let timeLeft = 0;
      if (session.total_time_minutes && gameStartTime) {
        const now = new Date();
        const totalTimeMs = session.total_time_minutes * 60 * 1000;
        const endTime = new Date(gameStartTime.getTime() + totalTimeMs);
        const remaining = Math.max(0, endTime.getTime() - now.getTime());
        timeLeft = Math.ceil(remaining / 1000);
      }

      const initialGameState: GameState = {
        sessionId: session.id,
        participantId: participantId!,
        totalQuestions: finalQuestions.length,
        status: session.status,
        questions: finalQuestions.map((q: Question) => ({
          ...q,
          answers: Array.isArray(q.answers) ? q.answers : [],
        })),
        score: participant.score,
        rank: rank,
        totalPlayers: allParticipants.length,
        totalTimeMinutes: session.total_time_minutes,
        gameStartTime: gameStartTime,
        timeLeft: timeLeft,
        gameEndMode: session.game_end_mode || "wait_timer",
        allowJoinAfterStart: session.allow_join_after_start || false,
        questionLimit: session.question_limit || "all",
        totalAvailableQuestions: finalQuestions.length,
      };

      setGameState(initialGameState);

      // Merge database answers with localStorage backup
      const localAnswers = loadAnswersFromLocalStorage();
      const mergedAnswers = new Map(answersMap);

      // Add any answers from localStorage that aren't in database
      let recoveredCount = 0;
      for (const [questionId, localAnswer] of localAnswers.entries()) {
        if (!mergedAnswers.has(questionId)) {
          mergedAnswers.set(questionId, localAnswer);
          // Add to pending sync queue
          pendingAnswers.current.set(questionId, localAnswer);
          recoveredCount++;
        }
      }

      if (recoveredCount > 0) {
        console.log(`🔄 Recovered ${recoveredCount} answers from localStorage`);
        // Trigger immediate sync for recovered answers
        debouncedSync();
      }

      setPlayerAnswers(mergedAnswers);
      loadDoubtfulQuestionsFromStorage(session.id, participantId!);

      console.log(
        `✅ Game data loaded successfully with ${finalQuestions.length} questions (${mergedAnswers.size} answers loaded)`
      );

      startTimers(initialGameState);

      // Update participant started time when they first load the quiz
      await updateParticipantStartedTime(session.id, participantId!);
    } catch (error) {
      console.error("Error loading game data:", error);
    } finally {
      setLoading(false);
    }
  };

  const saveDoubtfulQuestionsToStorage = (questionIds: Set<string>) => {
    if (typeof window !== "undefined" && gameState) {
      const storageKey = `doubtful_${gameState.sessionId}_${gameState.participantId}`;
      localStorage.setItem(storageKey, JSON.stringify(Array.from(questionIds)));
    }
  };

  const loadDoubtfulQuestionsFromStorage = (
    sessionId: string,
    participantId: string
  ) => {
    if (typeof window !== "undefined") {
      const storageKey = `doubtful_${sessionId}_${participantId}`;
      const storedData = localStorage.getItem(storageKey);
      if (storedData) {
        try {
          const questionIds = JSON.parse(storedData);
          setDoubtfulQuestions(new Set(questionIds));
        } catch (e) {
          console.error(
            "Error parsing doubtful questions from localStorage:",
            e
          );
        }
      }
    }
  };

  useEffect(() => {
    if (!participantId) {
      router.push("/join");
      return;
    }
    if (!mountedRef.current) {
      mountedRef.current = true;

      // Clean up old cache entries on mount
      cleanupOldCache();

      loadGameData();
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (pollRef.current) clearInterval(pollRef.current);
      if (submitTimeoutRef.current) clearTimeout(submitTimeoutRef.current);

      // Clear all tracking refs
      pendingRequests.current.clear();
      processedResponses.current.clear();
    };
  }, []);

  // Update participant started time when gameState becomes available
  useEffect(() => {
    if (gameState && participantId) {
      updateParticipantStartedTime(gameState.sessionId, participantId);
    }
  }, [gameState?.sessionId, participantId]);

  // Auto-show completion dialog when all questions are answered
  useEffect(() => {
    if (gameState && playerAnswers.size > 0) {
      // Use Set to ensure unique question IDs to prevent duplicates
      const uniqueAnsweredQuestions = new Set(
        Array.from(playerAnswers.values())
          .filter(
            (answer) => answer.answer_id && answer.answer_id.trim() !== ""
          )
          .map((answer) => answer.question_id)
      );
      const answeredCount = Math.min(
        uniqueAnsweredQuestions.size,
        gameState.totalQuestions
      );

      // Reset the flag if user has removed answers and is no longer complete
      if (
        answeredCount < gameState.totalQuestions &&
        hasShownCompletionDialog
      ) {
        setHasShownCompletionDialog(false);
      }

      // Additional validation: ensure we don't exceed total questions
      if (answeredCount > gameState.totalQuestions) {
        console.warn(
          `Answered count (${answeredCount}) exceeds total questions (${gameState.totalQuestions}). This shouldn't happen.`
        );
        return;
      }

      // Show finish confirmation dialog when all questions are answered
      // Add a small delay to prevent showing immediately after answering the last question
      // Only show if it hasn't been shown before
      if (
        answeredCount === gameState.totalQuestions &&
        !showFinishConfirmation &&
        !hasShownCompletionDialog
      ) {
        const timer = setTimeout(() => {
          setShowFinishConfirmation(true);
          setHasShownCompletionDialog(true); // Mark as shown
        }, 800); // 800ms delay for smooth UX

        return () => clearTimeout(timer);
      }
    }
  }, [
    playerAnswers,
    gameState,
    showFinishConfirmation,
    hasShownCompletionDialog,
  ]);

  // Cleanup and final sync on unmount
  useEffect(() => {
    return () => {
      // Clear all timers
      if (timerRef.current) clearInterval(timerRef.current);
      if (pollRef.current) clearInterval(pollRef.current);
      if (submitTimeoutRef.current) clearTimeout(submitTimeoutRef.current);
      if (syncTimeoutRef.current) clearTimeout(syncTimeoutRef.current);

      // Final sync attempt for any pending answers
      if (pendingAnswers.current.size > 0) {
        console.log(
          `🔄 Final sync attempt for ${pendingAnswers.current.size} pending answers`
        );
        batchSyncAnswers(pendingAnswers.current).then((success) => {
          if (success) {
            console.log("✅ Final sync completed successfully");
          } else {
            console.warn(
              "⚠️ Final sync failed - answers remain in localStorage"
            );
          }
        });
      }
    };
  }, []);

  const handleQuestionNavigation = async (targetIndex: number) => {
    if (
      !gameState ||
      targetIndex < 0 ||
      targetIndex >= gameState.totalQuestions ||
      targetIndex === currentQuestionIndex
    )
      return;

    // Additional validation: ensure the target question exists in our allowed questions list
    const targetQuestion = gameState.questions[targetIndex];
    if (!targetQuestion) {
      console.error("Target question not found in allowed questions list");
      return;
    }

    setQuestionTransition(true);

    try {
      // Load existing answer for target question if it exists
      const { data: sessionData } = await supabase
        .from("game_sessions")
        .select("responses")
        .eq("id", gameState.sessionId)
        .single();

      const responses = sessionData?.responses || [];
      const participantResponses = getParticipantResponses(
        responses,
        gameState.participantId,
        gameState.sessionId
      );
      const existingResponse = participantResponses.find(
        (r: any) => r.question_id === targetQuestion.id
      );

      // Update UI state if answer exists
      if (existingResponse && existingResponse.answer_id) {
        setPlayerAnswers((prev) => {
          const newMap = new Map(prev);
          newMap.set(targetQuestion.id, {
            question_id: targetQuestion.id,
            answer_id: existingResponse.answer_id || "",
          });
          return newMap;
        });
      }

      // Update current question index
      setCurrentQuestionIndex(targetIndex);
      console.log(`✅ Navigated to question ${targetIndex + 1}`);
    } catch (error) {
      console.error("Error during navigation:", error);
      // Still update UI for graceful degradation
      setCurrentQuestionIndex(targetIndex);
    } finally {
      // Reset transition after UI update
      setTimeout(() => setQuestionTransition(false), 150);
    }
  };

  const selectAnswer = async (answerId: string) => {
    if (!gameState || isSubmitting) return;

    const currentQuestion = gameState.questions[currentQuestionIndex];
    if (!currentQuestion) return;

    // Validate that the answer belongs to the current question
    const validAnswer = currentQuestion.answers.find(
      (answer) => answer.id === answerId
    );
    if (!validAnswer) {
      console.error("Invalid answer ID for current question");
      return;
    }

    // Prevent duplicate submissions
    const now = Date.now();
    const lastSubmission = lastSubmissionRef.current;

    if (
      lastSubmission &&
      lastSubmission.questionId === currentQuestion.id &&
      lastSubmission.answerId === answerId &&
      now - lastSubmission.timestamp < 500
    ) {
      console.log("Duplicate submission detected, ignoring");
      return;
    }

    // Record this submission
    lastSubmissionRef.current = {
      questionId: currentQuestion.id,
      answerId: answerId,
      timestamp: now,
    };

    setSelectedAnswerId(answerId);
    setIsSubmitting(true);

    // Add haptic feedback for mobile
    if (navigator.vibrate) {
      navigator.vibrate(50);
    }

    // Update UI immediately for instant feedback
    setPlayerAnswers((prev) => {
      const newMap = new Map(prev);
      newMap.set(currentQuestion.id, {
        question_id: currentQuestion.id,
        answer_id: answerId,
      });

      // Save to localStorage immediately for backup
      saveAnswersToLocalStorage(newMap);

      return newMap;
    });

    // Ensure participant started time is set when they first interact
    // This is a safety net in case the initial calls failed
    if (participantId) {
      updateParticipantStartedTime(gameState.sessionId, participantId);
    }

    // Save to database (now uses batch sync)
    const saveSuccess = await saveResponseAnswer(currentQuestion.id, answerId);

    if (saveSuccess) {
      console.log(
        `✅ Answer queued for sync: ${answerId} for question ${currentQuestion.id}`
      );
    } else {
      console.error(
        `❌ Failed to queue answer: ${answerId} for question ${currentQuestion.id}`
      );
    }

    // Navigate to next question after a short delay
    setTimeout(async () => {
      setIsSubmitting(false);
      setSelectedAnswerId(null);

      // Check if all questions are answered
      const answeredCount = Array.from(playerAnswers.values()).filter(
        (answer) => answer.answer_id && answer.answer_id.trim() !== ""
      ).length;
      const allQuestionsAnswered = answeredCount >= gameState.totalQuestions;

      let targetQuestionIndex: number | null = null;

      if (allQuestionsAnswered) {
        // Sequential navigation when all questions are answered (review mode)
        const nextSequentialIndex = currentQuestionIndex + 1;
        if (nextSequentialIndex < gameState.totalQuestions) {
          targetQuestionIndex = nextSequentialIndex;
        } else {
          targetQuestionIndex = 0; // Wrap around
        }
      } else {
        // Smart navigation to next unanswered question
        targetQuestionIndex = getNextUnansweredQuestion(currentQuestionIndex);
      }

      if (targetQuestionIndex !== null) {
        await handleQuestionNavigation(targetQuestionIndex);
      }
    }, 150);
  };

  const handleFinishClick = () => {
    console.log(
      `🎯 Player clicked finish button (gameEndMode: ${gameState?.gameEndMode})`
    );
    setShowFinishConfirmation(true);
  };

  const confirmSubmitQuiz = async () => {
    setShowFinishConfirmation(false);
    if (!gameState) return;

    try {
      // Force sync all pending answers before submitting
      if (pendingAnswers.current.size > 0) {
        console.log(
          `🔄 Force syncing ${pendingAnswers.current.size} pending answers before submit...`
        );
        const syncSuccess = await batchSyncAnswers(pendingAnswers.current);

        if (syncSuccess) {
          pendingAnswers.current.clear();
          console.log("✅ All answers synced successfully before submit");
        } else {
          console.warn(
            "⚠️ Some answers failed to sync - proceeding with submit anyway"
          );
        }
      }

      // Clear localStorage after successful sync
      clearAnswersFromLocalStorage();
      // Update participant's ended timestamp
      const { data: sessionData } = await supabase
        .from("game_sessions")
        .select("participants")
        .eq("id", gameState.sessionId)
        .single();

      if (sessionData?.participants) {
        const updatedParticipants = sessionData.participants.map((p: any) => {
          if (p.id === gameState.participantId) {
            return {
              ...p,
              ended: new Date().toISOString(), // Set ended time when quiz is submitted
            };
          }
          return p;
        });

        await supabase
          .from("game_sessions")
          .update({ participants: updatedParticipants })
          .eq("id", gameState.sessionId);
      }

      if (gameState.gameEndMode === "first_finish") {
        console.log(
          `🏁 First finish mode: Player submitted quiz, ending game session ${gameState.sessionId}`
        );

        await supabase
          .from("game_sessions")
          .update({ status: "finished", ended_at: new Date().toISOString() })
          .eq("id", gameState.sessionId);

        // Update all participants' ended time
        if (sessionData?.participants) {
          const allParticipantsEnded = sessionData.participants.map(
            (p: any) => ({
              ...p,
              ended: p.ended || new Date().toISOString(), // Set ended time for all participants
            })
          );

          await supabase
            .from("game_sessions")
            .update({ participants: allParticipantsEnded })
            .eq("id", gameState.sessionId);

          // Calculate scores for all participants
          await Promise.all(
            allParticipantsEnded.map(async (participant: any) => {
              try {
                await supabase.rpc("calculate_score", {
                  session_id_input: gameState.sessionId,
                  participant_id_input: participant.id,
                });
              } catch (error) {
                console.error(
                  `Error calculating score for participant ${participant.id}:`,
                  error
                );
              }
            })
          );
        }
      } else {
        // Calculate score for current participant only
        const { error } = await supabase.rpc("calculate_score", {
          session_id_input: gameState.sessionId,
          participant_id_input: gameState.participantId,
        });
        if (error) console.error("Error calculating score:", error);
      }
    } catch (err) {
      console.error("Failed to submit quiz:", err);
    }

    router.push(`/results/${resolvedParams.id}?participant=${participantId}`);
  };

  const toggleDoubtful = (questionId: string) => {
    setDoubtfulQuestions((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(questionId)) {
        newSet.delete(questionId);
      } else {
        newSet.add(questionId);
      }
      if (gameState) {
        saveDoubtfulQuestionsToStorage(newSet);
      }
      return newSet;
    });
  };

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`;
  };

  // Smart navigation: find next unanswered question
  const getNextUnansweredQuestion = (
    currentIndex: number,
    excludeCurrentQuestion: boolean = true
  ): number | null => {
    if (!gameState) return null;

    const totalQuestions = gameState.totalQuestions;
    const unansweredQuestions: number[] = [];

    // Collect all unanswered question indices
    for (let i = 0; i < totalQuestions; i++) {
      // Skip current question if excludeCurrentQuestion is true (it's being answered right now)
      if (excludeCurrentQuestion && i === currentIndex) {
        continue;
      }

      const question = gameState.questions[i];
      const playerAnswer = playerAnswers.get(question.id);
      const isAnswered =
        playerAnswer &&
        playerAnswer.answer_id &&
        playerAnswer.answer_id.trim() !== "";

      if (!isAnswered) {
        unansweredQuestions.push(i);
      }
    }

    // If no unanswered questions, return null
    if (unansweredQuestions.length === 0) {
      return null;
    }

    // If only one unanswered question, return it
    if (unansweredQuestions.length === 1) {
      return unansweredQuestions[0];
    }

    // Find next unanswered question after current index
    let nextIndex = unansweredQuestions.find((index) => index > currentIndex);

    // If no unanswered questions after current, wrap around to first unanswered
    if (nextIndex === undefined) {
      nextIndex = unansweredQuestions[0];
    }

    return nextIndex;
  };

  const getTimerColor = (timeLeft: number) => {
    if (timeLeft <= 60) return "text-red-500 bg-red-50 border-red-200";
    if (timeLeft <= 300)
      return "text-yellow-600 bg-yellow-50 border-yellow-200";
    return "text-green-600 bg-green-50 border-green-200";
  };

  const getAnswerColorClasses = (
    colorIndex: number,
    isSelected: boolean,
    isSubmitting: boolean
  ) => {
    const answerColors = [
      "#e74c3c", // Red
      "#3498db", // Blue
      "#2ecc71", // Green
      "#f1c40f", // Yellow
    ];
    const color = answerColors[colorIndex] || "#e74c3c";
    const baseClasses =
      "transition-all duration-300 transform hover:scale-[1.02] hover:shadow-lg";

    if (isSelected && isSubmitting) {
      return `${baseClasses} bg-gradient-to-r from-blue-500 to-purple-600 text-white border-transparent shadow-xl scale-[1.02]`;
    }

    if (isSelected) {
      return `${baseClasses} bg-gradient-to-r from-blue-500 to-purple-600 text-white border-transparent shadow-lg`;
    }

    switch (color) {
      case "red":
        return `${baseClasses} border-red-300 hover:bg-red-50 hover:border-red-400 bg-white`;
      case "blue":
        return `${baseClasses} border-blue-300 hover:bg-blue-50 hover:border-blue-400 bg-white`;
      case "yellow":
        return `${baseClasses} border-yellow-300 hover:bg-yellow-50 hover:border-yellow-400 bg-white`;
      case "green":
        return `${baseClasses} border-green-300 hover:bg-green-50 hover:border-green-400 bg-white`;
      default:
        return `${baseClasses} border-gray-300 hover:bg-gray-50 hover:border-gray-400 bg-white`;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 flex items-center justify-center">
        <div className="text-center">
          <div className="relative">
            <div className="animate-spin rounded-full h-16 w-16 border-4 border-blue-200 border-t-blue-600 mx-auto mb-6"></div>
            <div
              className="absolute inset-0 rounded-full h-16 w-16 border-4 border-purple-200 border-t-purple-600 mx-auto animate-spin"
              style={{
                animationDirection: "reverse",
                animationDuration: "1.5s",
              }}
            ></div>
          </div>
          <div className="space-y-2">
            <p className="text-xl font-semibold text-gray-800">
              {t("playActive.loading.title")}
            </p>
            <p className="text-sm text-gray-600">
              {t("playActive.loading.subtitle")}
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!gameState) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md bg-white/80 backdrop-blur-xl shadow-2xl border-0 animate-in fade-in-50 slide-in-from-bottom-4">
          <CardContent className="p-8 text-center">
            <div className="w-16 h-16 bg-gradient-to-br from-red-500 to-pink-600 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-8 h-8 text-white" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              {t("playActive.error.gameNotFound")}
            </h2>
            <p className="text-gray-600 mb-6">
              {t("playActive.error.gameNotAvailable")}
            </p>
            <Button
              onClick={() => router.push("/join")}
              className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white w-full"
            >
              {t("playActive.error.backToJoin")}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const currentQuestion = gameState.questions[currentQuestionIndex];
  const currentAnswer = playerAnswers.get(currentQuestion?.id || "");

  // Count only questions that have a valid answer_id (actually answered questions)
  // Use Set to ensure unique question IDs to prevent duplicates
  const uniqueAnsweredQuestions = new Set(
    Array.from(playerAnswers.values())
      .filter((answer) => answer.answer_id && answer.answer_id.trim() !== "")
      .map((answer) => answer.question_id)
  );
  const answeredCount = Math.min(
    uniqueAnsweredQuestions.size,
    gameState.totalQuestions
  );
  const totalQuestions = gameState.totalQuestions;
  const progressPercentage = (answeredCount / totalQuestions) * 100;

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
      {/* Enhanced Header */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-xl border-b border-white/20 shadow-sm">
        <div className="container mx-auto px-4 py-4">
          <div className="flex flex-col lg:flex-row gap-4 items-center justify-between">
            {/* Logo and Title */}
            <div className="flex items-center justify-center h-10 w-auto">
              <Image
                src="/images/gameforsmartlogo.png"
                alt="GameForSmart Logo"
                width={128}
                height={128}
                className="w-full h-full object-contain"
              />
            </div>

            {/* Stats and Timer */}
            <div className="flex items-center gap-3 flex-wrap justify-center">
              {/* Timer */}
              {gameState.totalTimeMinutes && gameState.status === "active" && (
                <Badge
                  variant="outline"
                  className={`${getTimerColor(
                    gameState.timeLeft
                  )} text-lg px-4 py-2 font-mono animate-in slide-in-from-top-2`}
                >
                  <Clock className="w-4 h-4 mr-2" />
                  {formatTime(gameState.timeLeft)}
                </Badge>
              )}

              {/* Game Mode */}
              <Badge
                variant="outline"
                className={`${
                  gameState.gameEndMode === "first_finish"
                    ? "bg-orange-50 text-orange-700 border-orange-200"
                    : "bg-blue-50 text-blue-700 border-blue-200"
                }`}
              >
                {gameState.gameEndMode === "first_finish"
                  ? t("playActive.header.gameMode.firstFinish")
                  : t("playActive.header.gameMode.timedMode")}
              </Badge>

              {/* Players Count */}
              <Badge
                variant="outline"
                className="bg-purple-50 text-purple-700 border-purple-200"
              >
                <Users className="w-3 h-3 mr-1" />
                {gameState.totalPlayers} {t("playActive.header.players")}
              </Badge>
            </div>
          </div>

          {/* Stats Panel */}
          {showStats && (
            <div className="mt-4 p-4 bg-white/60 backdrop-blur-sm rounded-xl border border-white/20 animate-in slide-in-from-top-2">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                <div>
                  <p className="text-2xl font-bold text-blue-600">
                    {gameState.score}
                  </p>
                  <p className="text-xs text-gray-600">
                    {t("playActive.stats.currentScore")}
                  </p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-purple-600">
                    #{gameState.rank}
                  </p>
                  <p className="text-xs text-gray-600">
                    {t("playActive.stats.yourRank")}
                  </p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-green-600">
                    {answeredCount}
                  </p>
                  <p className="text-xs text-gray-600">
                    {t("playActive.stats.answered")}
                  </p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-orange-600">
                    {doubtfulQuestions.size}
                  </p>
                  <p className="text-xs text-gray-600">
                    {t("playActive.stats.doubtful")}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </header>

      <main className="container mx-auto px-4 py-6">
        <div className="flex flex-col xl:flex-row gap-6">
          {/* Question Card */}
          {currentQuestion && (
            <div className="flex-1">
              <Card
                className={`bg-white/90 backdrop-blur-sm shadow-2xl border-0 transition-all duration-500 ${
                  questionTransition
                    ? "opacity-50 scale-95"
                    : "opacity-100 scale-100"
                }`}
              >
                <CardHeader className="pb-4">
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant="outline"
                        className="bg-blue-50 text-blue-700 border-blue-200"
                      >
                        <BookOpen className="w-3 h-3 mr-1" />
                        {t("playActive.question.title", {
                          number: currentQuestionIndex + 1,
                        })}
                      </Badge>
                      {currentQuestion.points > 0 && (
                        <Badge
                          variant="outline"
                          className="bg-yellow-50 text-yellow-700 border-yellow-200"
                        >
                          <Star className="w-3 h-3 mr-1" />
                          {currentQuestion.points}{" "}
                          {t("playActive.question.points")}
                        </Badge>
                      )}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className={`transition-all duration-300 ${
                        doubtfulQuestions.has(currentQuestion.id)
                          ? "bg-red-50 border-red-300 text-red-700 hover:bg-red-100"
                          : "bg-gray-50 border-gray-300 text-gray-700 hover:bg-gray-100"
                      }`}
                      onClick={() => toggleDoubtful(currentQuestion.id)}
                    >
                      <Flag
                        className={`w-4 h-4 mr-1 ${
                          doubtfulQuestions.has(currentQuestion.id)
                            ? "text-red-600"
                            : "text-gray-600"
                        }`}
                      />
                      {doubtfulQuestions.has(currentQuestion.id)
                        ? t("playActive.question.removeFlag")
                        : t("playActive.question.flag")}
                    </Button>
                  </div>

                  <CardTitle className="text-xl md:text-2xl text-gray-900 leading-relaxed">
                    {currentQuestion.question}
                  </CardTitle>

                  {currentQuestion.image && (
                    <div className="mt-6 flex justify-center">
                      <div className="relative overflow-hidden rounded-2xl shadow-lg max-w-md">
                        <img
                          src={currentQuestion.image || "/placeholder.svg"}
                          alt="Question Image"
                          className="w-full h-auto object-cover transition-transform duration-300 hover:scale-105"
                        />
                      </div>
                    </div>
                  )}
                </CardHeader>

                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {currentQuestion.answers.map((answer, index) => {
                      const isSelected = currentAnswer?.answer_id === answer.id;
                      const isCurrentlySubmitting =
                        isSubmitting && selectedAnswerId === answer.id;

                      return (
                        <Button
                          key={answer.id}
                          onClick={() => selectAnswer(answer.id)}
                          disabled={isSubmitting}
                          variant="outline"
                          className={`p-6 h-auto text-left justify-start text-wrap border-2 relative overflow-hidden transition-all duration-200 ${getAnswerColorClasses(
                            index,
                            isSelected,
                            isCurrentlySubmitting
                          )}`}
                        >
                          {isCurrentlySubmitting && (
                            <div className="absolute inset-0 bg-gradient-to-r from-blue-500/20 to-purple-600/20 animate-pulse"></div>
                          )}

                          <div className="flex items-center space-x-4 relative z-10">
                            <div
                              className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm transition-all duration-300 ${
                                isSelected
                                  ? "bg-white text-blue-600 shadow-lg"
                                  : "bg-gradient-to-br from-blue-100 to-purple-100 text-blue-700"
                              }`}
                            >
                              {String.fromCharCode(65 + index)}
                            </div>

                            <div className="flex-1 min-w-0">
                              <div className="text-base md:text-lg font-medium break-words">
                                {answer.answer}
                              </div>
                              {answer.image && (
                                <div className="mt-3">
                                  <img
                                    src={answer.image || "/placeholder.svg"}
                                    alt="Answer Image"
                                    className="w-full max-h-32 object-contain rounded-lg border border-gray-200"
                                  />
                                </div>
                              )}
                            </div>

                            {isSelected && (
                              <CheckCircle className="w-6 h-6 text-white animate-in zoom-in-50" />
                            )}

                            {isCurrentlySubmitting && (
                              <div className="w-6 h-6">
                                <div className="animate-spin rounded-full h-6 w-6 border-2 border-white border-t-transparent"></div>
                              </div>
                            )}
                          </div>
                        </Button>
                      );
                    })}
                  </div>
                </CardContent>
                <CardContent className="p-6 relative z-10">
                  <div className="flex flex-col items-center justify-center gap-4 w-full">
                    <div className="flex items-center justify-between w-full gap-4">
                      {/* Previous Button */}
                      <div className="relative group">
                        <Button
                          onClick={async () =>
                            await handleQuestionNavigation(
                              currentQuestionIndex - 1
                            )
                          }
                          disabled={currentQuestionIndex === 0}
                          variant="outline"
                          size="lg"
                          className={`
              relative overflow-hidden bg-white/80 hover:bg-white border-2 
              transition-all duration-500 ease-out transform hover:scale-105 
              disabled:opacity-30 disabled:hover:scale-100 disabled:cursor-not-allowed
              ${
                currentQuestionIndex === 0
                  ? "border-gray-200 text-gray-400"
                  : "border-blue-200 text-blue-700 hover:border-blue-300 hover:shadow-lg hover:shadow-blue-100"
              }
             px-4 py-2 sm:px-6 sm:py-3 rounded-xl font-medium
            `}
                        >
                          <ArrowLeft className="w-5 h-5 sm:mr-2 transition-transform duration-300 group-hover:-translate-x-1" />
                          <span className="relative z-10">
                            {t("playActive.navigation.previous")}
                          </span>
                        </Button>
                      </div>

                      {/* Center Content - Progress or Finish Button */}
                      <div className="w-fit hidden sm:block">
                        {answeredCount === totalQuestions && (
                          <div className="relative group">
                            <Button
                              onClick={handleFinishClick}
                              size="lg"
                              className="
                  w-full bg-gradient-to-r from-green-500 via-emerald-500 to-teal-500 
                  hover:from-green-600 hover:via-emerald-600 hover:to-teal-600 
                  text-white px-8 py-4 rounded-xl font-bold text-lg
                  shadow-lg hover:shadow-xl
                  transition-all duration-300 transform hover:scale-105
                  border-0
                "
                            >
                              <span>
                                {t("playActive.navigation.completeQuiz")}
                              </span>
                            </Button>
                          </div>
                        )}
                      </div>

                      {/* Next Button */}
                      <div className="relative group">
                        <Button
                          onClick={async () =>
                            await handleQuestionNavigation(
                              currentQuestionIndex + 1
                            )
                          }
                          disabled={currentQuestionIndex === totalQuestions - 1}
                          variant="outline"
                          size="lg"
                          className={`
              relative overflow-hidden bg-white/80 hover:bg-white border-2 
              transition-all duration-500 ease-out transform hover:scale-105 
              disabled:opacity-30 disabled:hover:scale-100 disabled:cursor-not-allowed
              ${
                currentQuestionIndex === totalQuestions - 1
                  ? "border-gray-200 text-gray-400"
                  : "border-purple-200 text-purple-700 hover:border-purple-300 hover:shadow-lg hover:shadow-purple-100"
              }
              px-4 py-2 sm:px-6 sm:py-3 rounded-xl font-medium
            `}
                        >
                          <span className="relative z-10">
                            {t("playActive.navigation.next")}
                          </span>
                          <ArrowRight className="w-5 h-5 sm:mr-2 transition-transform duration-300 group-hover:translate-x-1" />
                        </Button>
                      </div>
                    </div>

                    {/* Center Content - Progress or Finish Button mobile */}
                    <div className="flex-1 max-w-xs block sm:hidden">
                      {answeredCount === totalQuestions && (
                        <div className="relative group">
                          <Button
                            onClick={handleFinishClick}
                            size="lg"
                            className="
                  w-full bg-gradient-to-r from-green-500 via-emerald-500 to-teal-500 
                  hover:from-green-600 hover:via-emerald-600 hover:to-teal-600 
                  text-white px-8 py-4 rounded-xl font-bold text-lg
                  shadow-lg hover:shadow-xl
                  transition-all duration-300 transform hover:scale-105
                  border-0
                "
                          >
                            <span>
                              {t("playActive.navigation.completeQuiz")}
                            </span>
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Sidebar */}
          <div className="xl:w-80">
            <Card className="bg-white/90 backdrop-blur-sm shadow-2xl border-0 sticky top-24">
              <CardContent className="p-6">
                {/* Progress Section */}
                <div className="mb-6">
                  <div className="flex justify-between items-center mb-3">
                    <span className="text-sm font-semibold text-gray-700 flex items-center">
                      <Brain className="w-4 h-4 mr-2 text-purple-600" />
                      {t("playActive.sidebar.progress")}
                    </span>
                    <span className="text-sm text-gray-600 font-mono">
                      {currentQuestionIndex + 1}/{totalQuestions}
                    </span>
                  </div>
                  <Progress
                    value={progressPercentage}
                    className="w-full h-3 mb-2 bg-gray-200"
                  />
                  <div className="flex justify-between text-xs text-gray-500">
                    <span>
                      {answeredCount} {t("playActive.sidebar.answered")}
                    </span>
                    <span>
                      {Math.round(progressPercentage)}%{" "}
                      {t("playActive.sidebar.complete")}
                    </span>
                  </div>
                </div>

                {/* Question Grid */}
                <div className="mb-6">
                  <h3 className="text-sm font-semibold text-gray-700 mb-3">
                    {t("playActive.sidebar.questions")}
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {(() => {
                      const questionsPerPage = 20;
                      const totalPages = Math.ceil(
                        gameState.questions.length / questionsPerPage
                      );
                      const startIndex = (currentPage - 1) * questionsPerPage;
                      const endIndex = Math.min(
                        startIndex + questionsPerPage,
                        gameState.questions.length
                      );
                      const questionsToShow = gameState.questions.slice(
                        startIndex,
                        endIndex
                      );

                      return questionsToShow.map((question, idx) => {
                        const index = startIndex + idx;
                        const playerAnswer = playerAnswers.get(question.id);
                        const isAnswered =
                          playerAnswer &&
                          playerAnswer.answer_id &&
                          playerAnswer.answer_id.trim() !== "";
                        const isDoubtful = doubtfulQuestions.has(question.id);
                        const isCurrent = index === currentQuestionIndex;

                        return (
                          <Button
                            key={index}
                            onClick={async () =>
                              await handleQuestionNavigation(index)
                            }
                            variant="outline"
                            size="sm"
                            className={`w-12 h-12 p-0 rounded-xl font-bold transition-all duration-300 ${
                              isCurrent
                                ? "bg-gradient-to-br from-blue-500 to-purple-600 text-white shadow-lg scale-110 border-transparent"
                                : isDoubtful
                                ? "bg-red-500 text-white border-red-400 hover:bg-red-600"
                                : isAnswered
                                ? "bg-green-500 text-white border-green-400 hover:bg-green-600"
                                : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                            }`}
                          >
                            {index + 1}
                          </Button>
                        );
                      });
                    })()}
                  </div>

                  {/* Pagination Controls */}
                  {(() => {
                    const questionsPerPage = 20;
                    const totalPages = Math.ceil(
                      gameState.questions.length / questionsPerPage
                    );

                    if (totalPages <= 1) return null;

                    return (
                      <div className="mt-4 pt-4 border-t border-gray-200">
                        <div className="flex items-center justify-between">
                          <button
                            onClick={() =>
                              setCurrentPage((prev) => Math.max(1, prev - 1))
                            }
                            disabled={currentPage === 1}
                            className="w-6 h-6 flex items-center justify-center bg-white/80 hover:bg-white border border-blue-200 text-blue-700 hover:border-blue-300 disabled:opacity-30 disabled:cursor-not-allowed rounded-full transition-all duration-300 hover:shadow-md"
                          >
                            <ChevronLeft className="w-3 h-3" />
                          </button>

                          <div className="flex items-center gap-1">
                            {Array.from(
                              { length: totalPages },
                              (_, i) => i + 1
                            ).map((pageNum) => {
                              // Show first page, last page, current page, and pages around current
                              const showPage =
                                pageNum === 1 ||
                                pageNum === totalPages ||
                                (pageNum >= currentPage - 1 &&
                                  pageNum <= currentPage + 1);

                              const showEllipsisBefore =
                                pageNum === currentPage - 2 && currentPage > 3;
                              const showEllipsisAfter =
                                pageNum === currentPage + 2 &&
                                currentPage < totalPages - 2;

                              if (showEllipsisBefore || showEllipsisAfter) {
                                return (
                                  <span
                                    key={pageNum}
                                    className="px-1 text-xs text-gray-400"
                                  >
                                    ...
                                  </span>
                                );
                              }

                              if (!showPage) return null;

                              return (
                                <button
                                  key={pageNum}
                                  onClick={() => setCurrentPage(pageNum)}
                                  className={`w-6 h-6 flex items-center justify-center rounded-full text-xs font-semibold transition-all duration-300 ${
                                    currentPage === pageNum
                                      ? "bg-gradient-to-br from-blue-500 to-purple-600 text-white border-transparent shadow-md"
                                      : "bg-white text-gray-700 border border-gray-300 hover:bg-gray-50 hover:border-blue-300"
                                  }`}
                                >
                                  {pageNum}
                                </button>
                              );
                            })}
                          </div>

                          <button
                            onClick={() =>
                              setCurrentPage((prev) =>
                                Math.min(totalPages, prev + 1)
                              )
                            }
                            disabled={currentPage === totalPages}
                            className="w-6 h-6 flex items-center justify-center bg-white/80 hover:bg-white border border-purple-200 text-purple-700 hover:border-purple-300 disabled:opacity-30 disabled:cursor-not-allowed rounded-full transition-all duration-300 hover:shadow-md"
                          >
                            <ChevronRight className="w-3 h-3" />
                          </button>
                        </div>

                        <div className="mt-2 text-center">
                          <span className="text-xs text-gray-500 font-medium">
                            {t("playActive.sidebar.pagination.page")}{" "}
                            {currentPage} / {totalPages}
                          </span>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Legend */}
                <div className="text-xs flex sm:flex-row lg:flex-col gap-2">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 bg-gradient-to-br from-blue-500 to-purple-600 rounded"></div>
                      <span className="text-gray-600">
                        {t("playActive.sidebar.legend.current")}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 bg-green-500 rounded"></div>
                      <span className="text-gray-600">
                        {t("playActive.sidebar.legend.answered")}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 bg-red-500 rounded"></div>
                      <span className="text-gray-600">
                        {t("playActive.sidebar.legend.flagged")}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 bg-gray-300 rounded"></div>
                      <span className="text-gray-600">
                        {t("playActive.sidebar.legend.unanswered")}
                      </span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Navigation Controls */}
      </main>

      {/* Finish Confirmation Dialog */}
      <Dialog
        open={showFinishConfirmation}
        onOpenChange={(open) => {
          setShowFinishConfirmation(open);
          // If dialog is being closed (open = false), ensure it doesn't show again
          if (!open) {
            setHasShownCompletionDialog(true);
          }
        }}
      >
        <DialogContent className="sm:max-w-md bg-white/95 backdrop-blur-xl gap-0">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl">
            <NotebookPen className="sm:w-12 sm:h-12 w-8 h-8 mr-2 text-blue-600" />
              {t("playActive.dialog.title")}
            </DialogTitle>
          </DialogHeader>

          <div className="py-0 space-y-4">
            {doubtfulQuestions.size > 0 && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-lg animate-in fade-in-50">
                <p className="text-sm text-red-700 flex items-center">
                  <Flag className="h-6 w-6 mr-2 text-red-600" />
                  {t("playActive.dialog.flaggedQuestions", {
                    count: doubtfulQuestions.size,
                  })}
                </p>
              </div>
            )}

            {gameState && playerAnswers.size < gameState.totalQuestions && (
              <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg animate-in fade-in-50">
                <p className="text-sm text-yellow-700 flex items-center">
                  <AlertCircle className="h-4 w-4 mr-2 text-yellow-600" />
                  {t("playActive.dialog.unansweredQuestions", {
                    count: gameState.totalQuestions - playerAnswers.size,
                  })}
                </p>
              </div>
            )}

            <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-sm text-blue-700">
                {t("playActive.dialog.warningMessage")}
              </p>
            </div>
          </div>

          <DialogFooter className="flex justify-between flex-row gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowFinishConfirmation(false)}
              className="flex-1"
            >
              {t("playActive.dialog.reviewAnswers")}
            </Button>
            <Button
              type="button"
              className={`text-white flex-1 ${
                gameState?.gameEndMode === "first_finish"
                  ? "bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-600 hover:to-red-700 shadow-lg"
                  : "bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700"
              }`}
              onClick={confirmSubmitQuiz}
            >
              {t("playActive.dialog.submitQuiz")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function PlayActiveGamePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <GamePageWithLoading
      animation="zoom"
      customLoadingMessage="Loading interactive quiz experience..."
    >
      <PlayActiveGamePageContent params={params} />
    </GamePageWithLoading>
  );
}

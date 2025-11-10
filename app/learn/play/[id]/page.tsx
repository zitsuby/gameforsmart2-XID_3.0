"use client";

import { use, useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { generateXID } from "@/lib/id-generator";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/auth-context";
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Trophy,
  Target,
  CheckCircle,
  XCircle,
  BookOpen,
  Play,
  Square,
  Brain,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { GamePageWithLoading } from "@/components/ui/page-with-loading";
import { toast } from "sonner";
import { useI18n } from "@/hooks/use-i18n";

interface Question {
  id: string;
  question_text: string;
  time_limit: number;
  points: number;
  order_index: number;
  image_url?: string;
  answers: Array<{
    id: string;
    answer_text: string;
    is_correct: boolean;
    color: string;
    order_index: number;
    image_url?: string;
  }>;
}

interface LearnSession {
  id: string;
  quiz_id: string;
  user_id: string;
  status: string;
  total_time_minutes: number;
  question_limit: string;
  questions?: any[]; // JSONB array of questions directly in session
  responses?: {
    answers: Array<{
      id: string;
      answer_id: string;
      question_id: string;
    }>;
    point: number;
  };
  started_at: string | null;
  ended_at: string | null;
  quizzes: {
    id: string;
    title: string;
    description: string | null;
    questions?: any[];
  } | null;
}

interface LearnResponse {
  id: string;
  session_id: string;
  question_id: string;
  answer_id: string | null;
  is_correct: boolean | null;
  points: number;
  started_at: string | null;
  ended_at: string | null;
  cumulative_time?: number; // Total time spent on this question in milliseconds (for high precision)
}

function LearnPlayPageContent({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const router = useRouter();
  const { user } = useAuth();
  const { t } = useI18n();

  const [learnSession, setLearnSession] = useState<LearnSession | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showFinishConfirmation, setShowFinishConfirmation] = useState(false);
  const [hasShownCompletionDialog, setHasShownCompletionDialog] =
    useState(false);
  const [responses, setResponses] = useState<Map<string, LearnResponse>>(
    new Map()
  );
  const [authLoading, setAuthLoading] = useState(true);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [activeQuestionTracker, setActiveQuestionTracker] = useState<{
    questionId: string | null;
    startedAt: Date | null;
  }>({ questionId: null, startedAt: null });

  // Track current visit start time for cumulative calculation
  const [currentVisitStartTime, setCurrentVisitStartTime] =
    useState<Date | null>(null);

  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Helper function to update cumulative time with millisecond precision
  // Note: Cumulative time tracking is removed from JSONB, this function is now a no-op
  const updateCumulativeTime = async (
    questionId: string,
    additionalMilliseconds: number
  ): Promise<number> => {
    // Cumulative time is no longer stored in responses JSONB
    // This function is kept for compatibility but does nothing
    console.log(
      `⏰ Cumulative time tracking disabled for question ${questionId}: +${(
        additionalMilliseconds / 1000
      ).toFixed(2)}s`
    );
    return additionalMilliseconds;
  };

  // Update cumulative time on unmount (when user leaves page)
  useEffect(() => {
    return () => {
      // Update cumulative time for current question when component unmounts
      if (activeQuestionTracker.questionId && currentVisitStartTime) {
        (async () => {
          try {
            const visitDurationMs =
              new Date().getTime() - currentVisitStartTime.getTime();
            if (visitDurationMs > 0) {
              await updateCumulativeTime(
                activeQuestionTracker.questionId!,
                visitDurationMs
              );
              console.log(
                `⏰ Updated cumulative time on unmount: +${(
                  visitDurationMs / 1000
                ).toFixed(2)}s (${visitDurationMs}ms)`
              );
            }
          } catch (error) {
            console.warn("Unmount cumulative time update failed:", error);
          }
        })();
      }
    };
  }, [
    activeQuestionTracker.questionId,
    currentVisitStartTime,
    resolvedParams.id,
  ]);

  useEffect(() => {
    // Wait for auth to load, then check user
    const timer = setTimeout(() => {
      setAuthLoading(false);
      if (!user) {
        router.push("/auth/login");
        return;
      }
      fetchProfileAndLoadData();
    }, 2000); // 2 second timeout for auth loading

    if (user) {
      clearTimeout(timer);
      setAuthLoading(false);
      fetchProfileAndLoadData();
    }

    return () => clearTimeout(timer);
  }, [user, resolvedParams.id]);

  const fetchProfileAndLoadData = async () => {
    if (!user) return;

    try {
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("id")
        .eq("auth_user_id", user.id)
        .single();

      if (profileError || !profile) {
        console.error("Error fetching profile:", profileError);
        toast.error(t("learnPlay.errors.profileNotFound"));
        router.push("/dashboard");
        return;
      }

      console.log("✅ Profile ID loaded:", profile.id);
      setProfileId(profile.id);

      // Now load learn data with the profile ID
      loadLearnData(profile.id);
    } catch (error) {
      console.error("Error fetching profile:", error);
      toast.error(t("learnPlay.errors.loadingError"));
      router.push("/dashboard");
    }
  };

  // Timer effect
  useEffect(() => {
    if (
      learnSession &&
      learnSession.status === "active" &&
      learnSession.started_at
    ) {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
      }

      const updateTimer = () => {
        const now = new Date();
        const startTime = new Date(learnSession.started_at!);
        const totalTimeMs = learnSession.total_time_minutes * 60 * 1000;
        const endTime = new Date(startTime.getTime() + totalTimeMs);
        const remaining = Math.max(0, endTime.getTime() - now.getTime());
        const timeLeftSeconds = Math.ceil(remaining / 1000);

        setTimeLeft(timeLeftSeconds);

        if (remaining <= 0) {
          // Time's up - finish the session and calculate points
          handleFinishLearn();
        }
      };

      updateTimer();
      timerIntervalRef.current = setInterval(updateTimer, 1000);

      return () => {
        if (timerIntervalRef.current) {
          clearInterval(timerIntervalRef.current);
        }
      };
    }
  }, [learnSession]);

  // Show completion dialog when all questions answered (but don't auto-finish)
  useEffect(() => {
    if (questions.length > 0) {
      const answeredCount = Array.from(responses.values()).filter(
        (response) => response.answer_id && response.answer_id.trim() !== ""
      ).length;

      if (answeredCount === questions.length && !hasShownCompletionDialog) {
        setHasShownCompletionDialog(true);
        setShowFinishConfirmation(true);
        console.log("📝 All questions answered - showing completion dialog");
      }
    }
  }, [responses, questions.length, hasShownCompletionDialog]);

  // Set question start time when navigating to a new question
  useEffect(() => {
    if (questions.length > 0) {
      const currentQuestion = questions[currentQuestionIndex];
      const existingResponse = responses.get(currentQuestion?.id);

      // Update cumulative time for the previous question
      if (
        activeQuestionTracker.questionId &&
        activeQuestionTracker.questionId !== currentQuestion.id &&
        currentVisitStartTime
      ) {
        (async () => {
          try {
            const visitDurationMs =
              new Date().getTime() - currentVisitStartTime.getTime();
            if (visitDurationMs > 0) {
              await updateCumulativeTime(
                activeQuestionTracker.questionId!,
                visitDurationMs
              );
              console.log(
                `⏰ Updated cumulative time for previous question (auto-navigation): +${(
                  visitDurationMs / 1000
                ).toFixed(2)}s (${visitDurationMs}ms)`
              );
            }
          } catch (error) {
            console.error(
              "Error updating cumulative time for previous question:",
              error
            );
          }
        })();
      }

      // Set active question tracker immediately for UI responsiveness
      const startedAt = new Date();
      setActiveQuestionTracker({
        questionId: currentQuestion.id,
        startedAt: startedAt,
      });

      // Set current visit start time for cumulative tracking
      setCurrentVisitStartTime(startedAt);

      // No need to create response entries when navigating between questions
      // Responses are only created when user actually selects an answer
      if (existingResponse) {
        console.log(
          `🔄 Question ${
            currentQuestionIndex + 1
          } already has response (revisiting)`
        );
      } else {
        console.log(
          `📝 Question ${
            currentQuestionIndex + 1
          } ready for answer (no response yet)`
        );
      }
    }
  }, [currentQuestionIndex, questions, responses, resolvedParams.id]);

  const loadLearnData = async (userProfileId: string) => {
    try {
      setLoading(true);

      console.log("🔍 Loading learn session with profile ID:", userProfileId);

      // ✅ Fetch learn session with quiz data in one optimized query
      const { data: sessionData, error: sessionError } = await supabase
        .from("learn_sessions")
        .select(
          `
          *,
          quizzes (
            id,
            title,
            description
          )
        `
        )
        .eq("id", resolvedParams.id)
        .eq("user_id", userProfileId) // Use profile XID instead of auth UUID
        .single();

      console.log("📊 Session fetch result:", {
        hasData: !!sessionData,
        hasError: !!sessionError,
        errorDetails: sessionError
          ? {
              code: sessionError.code,
              message: sessionError.message,
              details: sessionError.details,
              hint: sessionError.hint,
            }
          : null,
      });

      if (sessionError) {
        console.error("Error fetching learn session:", sessionError);
        toast.error(t("learnPlay.errors.sessionNotFound"));
        router.push("/dashboard");
        return;
      }

      setLearnSession(sessionData);

      // ✅ Process JSONB questions directly from session data
      console.log("🔍 DEBUG: Raw session data:", sessionData);
      console.log("🔍 DEBUG: Session questions:", sessionData.questions);
      console.log("🔍 DEBUG: Session responses:", sessionData.responses);

      const allQuestions = Array.isArray(sessionData.questions)
        ? sessionData.questions.sort(
            (a: any, b: any) => (a.order_index || 0) - (b.order_index || 0)
          )
        : [];

      console.log("🔍 DEBUG: Processed allQuestions:", allQuestions);
      console.log("🔍 DEBUG: allQuestions length:", allQuestions.length);

      // Check if questions are in old format (question_text) or new format (question)
      if (allQuestions.length > 0) {
        console.log("🔍 DEBUG: First question structure:", allQuestions[0]);
        console.log(
          "🔍 DEBUG: Has question_text?",
          !!allQuestions[0]?.question_text
        );
        console.log("🔍 DEBUG: Has question?", !!allQuestions[0]?.question);
        console.log(
          "🔍 DEBUG: Has answers array?",
          Array.isArray(allQuestions[0]?.answers)
        );
        if (
          Array.isArray(allQuestions[0]?.answers) &&
          allQuestions[0].answers.length > 0
        ) {
          console.log(
            "🔍 DEBUG: First answer structure:",
            allQuestions[0].answers[0]
          );
        }
      }

      // ✅ Transform questions to match expected interface format
      let selectedQuestions = allQuestions.map((q: any) => {
        // Handle both old and new JSONB formats
        const transformedQuestion = {
          id: q.id,
          question_text: q.question_text || q.question || "", // Support both formats
          time_limit: q.time_limit || 20, // Default 20 seconds
          points: q.points || 1000, // Default 1000 points
          order_index: q.order_index || 0,
          image_url: q.image_url || q.image || null,
          answers: Array.isArray(q.answers)
            ? q.answers.map((a: any, index: number) => ({
                id: a.id || index.toString(),
                answer_text: a.answer_text || a.answer || "",
                is_correct:
                  a.is_correct ||
                  q.correct === a.id ||
                  q.correct === index.toString(),
                color: a.color || "#e74c3c",
                order_index: a.order_index || index,
                image_url: a.image_url || a.image || null,
              }))
            : [],
        };

        console.log("🔄 Transformed question:", transformedQuestion);
        return transformedQuestion;
      });

      console.log("🔄 All transformed questions:", selectedQuestions);

      // Questions are already in the correct order from session.questions JSONB
      // No need to reorder since they were shuffled and limited during session creation

      console.log(
        "📝 Final question order:",
        selectedQuestions.map((q: any) => q.id)
      );
      console.log(
        "📝 Final selectedQuestions count:",
        selectedQuestions.length
      );
      console.log("📝 Setting questions to state...");
      setQuestions(selectedQuestions);

      if (selectedQuestions.length === 0) {
        console.error("❌ NO QUESTIONS FOUND! Check quiz data in database.");
        toast.error("Tidak ada soal ditemukan dalam kuis ini.");
      }

      // Process existing responses from session JSONB
      const sessionResponses = sessionData.responses || {
        answers: [],
        point: 0,
      };
      const responsesArray = Array.isArray(sessionResponses.answers)
        ? sessionResponses.answers
        : [];

      if (responsesArray.length > 0) {
        const responseMap = new Map();

        responsesArray.forEach((response: any) => {
          responseMap.set(response.question_id, response);
        });
        setResponses(responseMap);

        // Set initial question start time
        const currentQuestion = selectedQuestions[0];
        if (currentQuestion) {
          const existingResponse = responseMap.get(currentQuestion.id);
          const startedAt = new Date();

          // Always use current time for consistent timing
          setActiveQuestionTracker({
            questionId: currentQuestion.id,
            startedAt: startedAt,
          });

          // Set current visit start time for cumulative tracking
          setCurrentVisitStartTime(startedAt);

          if (existingResponse) {
            // Reset last visit timing for existing response using JSONB approach
            (async () => {
              try {
                // Get current session responses from JSONB
                const { data: sessionData } = await supabase
                  .from("learn_sessions")
                  .select("responses")
                  .eq("id", resolvedParams.id)
                  .single();

                const currentResponses = Array.isArray(sessionData?.responses)
                  ? sessionData.responses
                  : [];

                // Find and update the response for this question
                const responseIndex = currentResponses.findIndex(
                  (r: any) => r.question_id === currentQuestion.id
                );

                if (responseIndex >= 0) {
                  const updatedResponses = [...currentResponses];
                  updatedResponses[responseIndex] = {
                    ...updatedResponses[responseIndex],
                    started_at: startedAt.toISOString(),
                    ended_at: null,
                    updated_at: new Date().toISOString(),
                  };

                  // Update session with modified responses
                  await supabase
                    .from("learn_sessions")
                    .update({
                      responses: updatedResponses,
                      updated_at: new Date().toISOString(),
                    })
                    .eq("id", resolvedParams.id);

                  console.log(
                    `🔄 Reset last visit timing for first question on load`
                  );
                }
              } catch (error) {
                console.error("Error resetting timing on load:", error);
              }
            })();
          } else {
            // Create initial response entry in JSONB for first question
            (async () => {
              try {
                // Get current session responses from JSONB
                const { data: sessionData } = await supabase
                  .from("learn_sessions")
                  .select("responses")
                  .eq("id", resolvedParams.id)
                  .single();

                const currentResponses = Array.isArray(sessionData?.responses)
                  ? sessionData.responses
                  : [];

                // Check if response already exists for this question
                const existingResponseIndex = currentResponses.findIndex(
                  (r: any) => r.question_id === currentQuestion.id
                );

                let updatedResponses;
                if (existingResponseIndex >= 0) {
                  // Response already exists, no need to update
                  console.log(
                    `Response already exists for first question on load`
                  );
                  return;
                } else {
                  // Create new response
                  const newResponse = {
                    id: generateXID(),
                    question_id: currentQuestion.id,
                    answer_id: null,
                  };

                  updatedResponses = [...currentResponses, newResponse];
                }

                // Update session with modified responses
                const { error: updateError } = await supabase
                  .from("learn_sessions")
                  .update({
                    responses: {
                      ...(sessionData?.responses || {}),
                      answers: updatedResponses,
                    },
                  })
                  .eq("id", resolvedParams.id);

                if (updateError) {
                  console.error(
                    "Error creating initial response:",
                    updateError
                  );
                } else {
                  console.log(`✅ Created initial response for first question`);
                }
              } catch (error) {
                console.error(
                  "Error creating initial response for first question:",
                  error
                );
              }
            })();
          }
        }
      } else {
        // No existing responses, first question ready for answers
        if (selectedQuestions.length > 0) {
          const currentQuestion = selectedQuestions[0];
          const startedAt = new Date();

          setActiveQuestionTracker({
            questionId: currentQuestion.id,
            startedAt: startedAt,
          });

          // Set current visit start time for cumulative tracking
          setCurrentVisitStartTime(startedAt);

          console.log(
            `📝 First question ready for answer (no existing responses)`
          );
        }
      }

      // Start session if not started
      if (sessionData.status === "waiting") {
        await supabase
          .from("learn_sessions")
          .update({
            status: "active",
            started_at: new Date().toISOString(),
          })
          .eq("id", resolvedParams.id);

        setLearnSession((prev) =>
          prev
            ? {
                ...prev,
                status: "active",
                started_at: new Date().toISOString(),
              }
            : null
        );
      }
    } catch (error) {
      console.error("Error loading learn data:", error);
      toast.error(t("learnPlay.errors.loadingData"));
    } finally {
      setLoading(false);
    }
  };

  const selectAnswer = async (answerId: string) => {
    if (isSubmitting) return;

    // Optimistic UI update
    setIsSubmitting(true);
    setSelectedAnswer(answerId);

    try {
      const currentQuestion = questions[currentQuestionIndex];
      const selectedAnswerData = currentQuestion.answers.find(
        (a) => a.id === answerId
      );
      const isCorrect = selectedAnswerData?.is_correct || false;

      // ✅ Debug answer selection and correctness
      console.log("🔍 ANSWER SELECTION DEBUG:", {
        questionId: currentQuestion.id,
        questionText: currentQuestion.question_text,
        selectedAnswerId: answerId,
        selectedAnswerData,
        isCorrect,
        allAnswers: currentQuestion.answers.map((a) => ({
          id: a.id,
          text: a.answer_text,
          is_correct: a.is_correct,
        })),
      });
      const points = isCorrect ? currentQuestion.points : 0;

      // Get proper timing from activeQuestionTracker (same as play-active)
      const startedAt =
        activeQuestionTracker.questionId === currentQuestion.id &&
        activeQuestionTracker.startedAt
          ? activeQuestionTracker.startedAt
          : new Date();

      // Update local responses immediately (ended_at will be set on navigation)
      const responseData = {
        session_id: resolvedParams.id,
        question_id: currentQuestion.id,
        answer_id: answerId,
        is_correct: isCorrect,
        points: points,
        started_at: startedAt.toISOString(),
        ended_at: null, // ended_at will be set when leaving question
      } as LearnResponse;

      // Update responses state immediately
      setResponses(
        (prev) => new Map(prev.set(currentQuestion.id, responseData))
      );

      console.log(
        `💾 Answer saved locally for question ${
          currentQuestionIndex + 1
        }. Total answered: ${
          Array.from(responses.values()).filter(
            (response) => response.answer_id && response.answer_id.trim() !== ""
          ).length + 1
        }/${questions.length}`
      );

      // Auto advance to next question only if it's a new answer (not changing existing answer)
      const existingResponse = responses.get(currentQuestion.id);
      const isNewAnswer =
        !existingResponse ||
        !existingResponse.answer_id ||
        existingResponse.answer_id.trim() === "";

      console.log(`🔍 Answer status check:`, {
        questionId: currentQuestion.id.slice(-6),
        existingResponse: !!existingResponse,
        isNewAnswer,
        willNavigate: isNewAnswer,
      });

      const navigateToNext = () => {
        setIsSubmitting(false);

        console.log(`📊 Navigation analysis:`, {
          currentIndex: currentQuestionIndex + 1,
          totalQuestions: questions.length,
          answeredBeforeAction: Array.from(responses.values()).filter(
            (response) => response.answer_id && response.answer_id.trim() !== ""
          ).length,
          isLastQuestion: currentQuestionIndex === questions.length - 1,
          answeredQuestionIds: Array.from(responses.values())
            .filter(
              (response) =>
                response.answer_id && response.answer_id.trim() !== ""
            )
            .map((response) => response.question_id.slice(-6)),
          currentQuestionId: currentQuestion.id.slice(-6),
          isNewAnswer,
          existingResponse: !!existingResponse,
        });

        // Create temporary responses map to simulate the state after answering
        const tempResponses = new Map(responses);
        tempResponses.set(currentQuestion.id, {
          id: "temp",
          session_id: resolvedParams.id,
          question_id: currentQuestion.id,
          answer_id: answerId, // Use actual answerId instead of selectedAnswer
          is_correct: false,
          points: 0,
          started_at: null,
          ended_at: null,
        });

        // Check if all questions are answered (or will be answered after this)
        const allAnsweredCount = Array.from(tempResponses.values()).filter(
          (response) => response.answer_id && response.answer_id.trim() !== ""
        ).length;
        const allQuestionsAnswered = allAnsweredCount >= questions.length;

        console.log(`🔍 Navigation mode analysis:`, {
          allQuestionsAnswered,
          currentAnsweredCount: Array.from(responses.values()).filter(
            (response) => response.answer_id && response.answer_id.trim() !== ""
          ).length,
          afterAnswerCount: allAnsweredCount,
          totalQuestions: questions.length,
          isNewAnswer,
          willNavigate: allQuestionsAnswered || isNewAnswer, // Navigate in review mode OR when new answer
        });

        if (allQuestionsAnswered) {
          // Sequential navigation when all questions are answered (review mode)
          // This applies to both new answers AND existing answer changes/reviews
          const nextSequentialIndex = currentQuestionIndex + 1;

          if (nextSequentialIndex < questions.length) {
            // Go to next question sequentially
            console.log(
              `📖 Review mode: Moving sequentially from question ${
                currentQuestionIndex + 1
              } to question ${nextSequentialIndex + 1} (${
                isNewAnswer ? "new answer" : "answer review/change"
              })`
            );
            handleQuestionNavigation(nextSequentialIndex);
          } else {
            // Wrap around to first question
            console.log(
              `🔄 Review mode: Wrapping around from question ${
                currentQuestionIndex + 1
              } to question 1 (${
                isNewAnswer ? "new answer" : "answer review/change"
              })`
            );
            handleQuestionNavigation(0);
          }
        } else if (isNewAnswer) {
          // Smart navigation to next unanswered question when not all answered
          // This only applies to NEW answers, not existing answer changes
          const unansweredQuestions = questions
            .map((q, index) => ({ question: q, index }))
            .filter(({ question }) => {
              const response = tempResponses.get(question.id);
              return (
                !response ||
                !response.answer_id ||
                response.answer_id.trim() === ""
              );
            });

          console.log(`🎯 Smart navigation - unanswered questions:`, {
            total: unansweredQuestions.length,
            indexes: unansweredQuestions.map(({ index }) => index + 1),
            questionIds: unansweredQuestions.map(({ question }) =>
              question.id.slice(-6)
            ),
          });

          // Navigate to next unanswered question
          if (unansweredQuestions.length > 0) {
            // If we're at the last question and there are still unanswered questions
            if (
              currentQuestionIndex === questions.length - 1 &&
              unansweredQuestions.length > 0
            ) {
              const targetIndex = unansweredQuestions[0].index;
              console.log(
                `🔄 AUTO-REDIRECT: At last question (${
                  currentQuestionIndex + 1
                }), redirecting to first unanswered question at index ${
                  targetIndex + 1
                }`
              );
              handleQuestionNavigation(targetIndex);
              return;
            }

            // For other questions, find next unanswered after current position
            const nextUnanswered = unansweredQuestions.find(
              ({ index }) => index > currentQuestionIndex
            );

            if (nextUnanswered) {
              console.log(
                `⏭️ Going to next unanswered at index ${
                  nextUnanswered.index + 1
                }`
              );
              handleQuestionNavigation(nextUnanswered.index);
            } else {
              // If no unanswered after current, wrap to first unanswered
              const firstUnanswered = unansweredQuestions[0];
              console.log(
                `🔄 Wrapping to first unanswered at index ${
                  firstUnanswered.index + 1
                }`
              );
              handleQuestionNavigation(firstUnanswered.index);
            }
          } else {
            console.log(`✅ All questions will be answered after this`);
            // If no unanswered questions left but not at last question, go to next question
            if (currentQuestionIndex < questions.length - 1) {
              console.log(
                `📖 No unanswered left, going to next question for review`
              );
              handleQuestionNavigation(currentQuestionIndex + 1);
            }
          }
        } else {
          // If changing existing answer but not all questions answered yet, still navigate for better UX
          console.log(
            `🔄 Changing existing answer in incomplete quiz - navigate to next question`
          );
          if (currentQuestionIndex < questions.length - 1) {
            handleQuestionNavigation(currentQuestionIndex + 1);
          }
        }
      };

      // Start navigation after short visual feedback delay
      // Use a slightly longer delay to ensure state is properly updated
      setTimeout(navigateToNext, 300);

      // Save to database in background using JSONB approach
      (async () => {
        try {
          // Get current session responses from JSONB
          const { data: sessionData } = await supabase
            .from("learn_sessions")
            .select("responses")
            .eq("id", resolvedParams.id)
            .single();

          const currentResponses = sessionData?.responses || {
            answers: [],
            point: 0,
          };
          const currentAnswers = Array.isArray(currentResponses.answers)
            ? currentResponses.answers
            : [];

          // Find existing response for this question
          const existingResponseIndex = currentAnswers.findIndex(
            (r: any) => r.question_id === currentQuestion.id
          );

          // Additional validation: if response already has the same answer, skip
          if (
            existingResponseIndex >= 0 &&
            currentAnswers[existingResponseIndex].answer_id === answerId
          ) {
            console.log(
              "Answer already exists in database, skipping duplicate"
            );
            return;
          }

          let updatedAnswers;
          let updatedPoints = currentResponses.point || 0;

          if (existingResponseIndex >= 0) {
            // Update existing response
            updatedAnswers = [...currentAnswers];
            updatedAnswers[existingResponseIndex] = {
              ...updatedAnswers[existingResponseIndex],
              answer_id: answerId,
            };

            // Don't calculate points here - points will be calculated at finish
            updatedPoints = currentResponses.point || 0;

            console.log(`✅ Answer updated in database:`, {
              answerId,
              isCorrect,
              points,
              questionText: currentQuestion.question_text,
              selectedText: selectedAnswerData?.answer_text,
            });
          } else {
            // Create new response
            const newResponse = {
              id: generateXID(),
              question_id: currentQuestion.id,
              answer_id: answerId,
            };

            updatedAnswers = [...currentAnswers, newResponse];
            // Don't calculate points here - points will be calculated at finish
            updatedPoints = currentResponses.point || 0;

            console.log(`✅ Answer saved to database:`, {
              answerId,
              isCorrect,
              points,
              questionText: currentQuestion.question_text,
              selectedText: selectedAnswerData?.answer_text,
            });
          }

          // Update session with modified responses
          const { error: updateError } = await supabase
            .from("learn_sessions")
            .update({
              responses: {
                answers: updatedAnswers,
                point: updatedPoints,
              },
              updated_at: new Date().toISOString(),
            })
            .eq("id", resolvedParams.id);

          if (updateError) {
            console.error("Error saving response:", updateError);
            throw updateError;
          }
        } catch (error) {
          console.error("Background save failed:", error);
        }
      })();
    } catch (error) {
      console.error("Error selecting answer:", error);
      toast.error(t("learnPlay.errors.selectingAnswer"));
      setIsSubmitting(false);
    }
  };

  const handleQuestionNavigation = (targetIndex: number) => {
    if (
      targetIndex < 0 ||
      targetIndex >= questions.length ||
      targetIndex === currentQuestionIndex
    )
      return;

    // Update cumulative time for the previous question in background
    if (activeQuestionTracker.questionId && currentVisitStartTime) {
      (async () => {
        try {
          const visitDurationMs =
            new Date().getTime() - currentVisitStartTime.getTime();
          if (visitDurationMs > 0) {
            await updateCumulativeTime(
              activeQuestionTracker.questionId!,
              visitDurationMs
            );
            console.log(
              `⏰ Updated cumulative time for question ${
                questions.findIndex(
                  (q) => q.id === activeQuestionTracker.questionId
                ) + 1
              } (manual navigation): +${(visitDurationMs / 1000).toFixed(
                2
              )}s (${visitDurationMs}ms)`
            );
          }
        } catch (error) {
          console.error(
            "Error updating cumulative time for previous question:",
            error
          );
        }
      })();
    }

    setCurrentQuestionIndex(targetIndex);

    // Check if target question is already answered
    const targetQuestion = questions[targetIndex];
    const existingResponse = responses.get(targetQuestion.id);

    if (existingResponse) {
      setSelectedAnswer(existingResponse.answer_id);
      // Always reset start time to current time for accurate visit timing
      const startTime = new Date();
      setActiveQuestionTracker({
        questionId: targetQuestion.id,
        startedAt: startTime,
      });

      // Set current visit start time for cumulative tracking
      setCurrentVisitStartTime(startTime);

      // No need to reset timing for existing responses in simplified structure
      console.log(
        `🔄 Navigated to existing question ${
          targetIndex + 1
        } (manual navigation)`
      );
    } else {
      setSelectedAnswer(null);
      // Set new start time for unanswered questions and create database entry
      const startedAt = new Date();
      setActiveQuestionTracker({
        questionId: targetQuestion.id,
        startedAt: startedAt,
      });

      // Set current visit start time for cumulative tracking
      setCurrentVisitStartTime(startedAt);

      // No need to create response entries when navigating
      // Responses are only created when user selects an answer
      console.log(
        `📝 Question ${targetIndex + 1} ready for answer (navigation)`
      );
    }

    // Reset submitting state when navigating
    setIsSubmitting(false);
  };

  const handleNextQuestion = () => {
    // Simple sequential navigation (same as play-active)
    const nextIndex = currentQuestionIndex + 1;
    if (nextIndex < questions.length) {
      handleQuestionNavigation(nextIndex);
    }
  };

  const handlePreviousQuestion = () => {
    // Simple sequential navigation (same as play-active)
    const prevIndex = currentQuestionIndex - 1;
    if (prevIndex >= 0) {
      handleQuestionNavigation(prevIndex);
    }
  };

  const handleFinishLearn = async () => {
    try {
      const finishTime = new Date().toISOString();

      console.log(
        "🎯 User confirmed submission - finishing session without calculating points"
      );

      // Get current responses and just update status without calculating points
      const { data: sessionData } = await supabase
        .from("learn_sessions")
        .select("responses")
        .eq("id", resolvedParams.id)
        .single();

      const currentResponses = sessionData?.responses || {
        answers: [],
        point: 0,
      };

      // Update session status without calculating points (results page will handle calculation)
      await supabase
        .from("learn_sessions")
        .update({
          status: "finished",
          ended_at: finishTime,
          responses: {
            ...currentResponses,
            point: 0, // Set to 0, results page will calculate and update
          },
        })
        .eq("id", resolvedParams.id);

      console.log(
        "✅ Session marked as finished, points will be calculated on results page"
      );

      toast.success(t("learnPlay.success.completed"));
      router.push(`/learn/results/${resolvedParams.id}`);
    } catch (error) {
      console.error("Error finishing learn session:", error);
      toast.error(t("learnPlay.errors.finishingSession"));
    }
  };

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`;
  };

  if (loading || authLoading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto mb-4"></div>
          <p className="text-gray-600">
            {authLoading
              ? t("learnPlay.loading.authentication")
              : t("learnPlay.loading.questions")}
          </p>
        </div>
      </div>
    );
  }

  if (!learnSession || !questions.length) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            {t("learnPlay.errors.sessionNotFound")}
          </h2>
          <Button onClick={() => router.push("/dashboard")}>
            {t("learnPlay.actions.backToDashboard")}
          </Button>
        </div>
      </div>
    );
  }

  const currentQuestion = questions[currentQuestionIndex];

  // Count questions that have actual answers (not just responses entries)
  const answeredCount = Array.from(responses.values()).filter(
    (response) => response.answer_id && response.answer_id.trim() !== ""
  ).length;

  // Calculate progress based on answered questions, not current question index
  const progress = (answeredCount / questions.length) * 100;

  console.log("🎯 RENDER DEBUG:");
  console.log("  - questions.length:", questions.length);
  console.log("  - currentQuestionIndex:", currentQuestionIndex);
  console.log("  - currentQuestion:", currentQuestion);
  console.log("  - currentQuestion exists?", !!currentQuestion);
  console.log("  - answeredCount:", answeredCount);
  console.log("  - progress:", Math.round(progress) + "%");

  // Check if all questions have been answered (not just have response entries)
  const allQuestionsAnswered = answeredCount === questions.length;

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
      {/* Enhanced Header */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-xl border-b border-white/20 shadow-sm">
        <div className="container mx-auto px-4 py-4">
          <div className="flex flex-col lg:flex-row gap-4 items-center justify-between">
            {/* Logo and Title */}
            <div className="flex items-center space-x-3">
              <Button
                onClick={() => router.push("/dashboard")}
                variant="outline"
                size="sm"
                className="border-gray-200 mr-2"
              >
                <ArrowLeft className="w-4 h-4 mr-1" />
                {t("learnPlay.navigation.exit")}
              </Button>
              <div className="relative">
                <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg">
                  <BookOpen className="w-7 h-7 text-white" />
                </div>
                <div className="absolute -top-1 -right-1 w-4 h-4 bg-green-500 rounded-full border-2 border-white animate-pulse"></div>
              </div>
              <div>
                <span className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                  {learnSession.quizzes?.title || "Quiz"}
                </span>
                <p className="text-xs text-gray-500">
                  {t("learnPlay.header.practiceMode")}
                </p>
              </div>
            </div>

            {/* Stats and Timer */}
            <div className="flex items-center gap-3 flex-wrap justify-center">
              {/* Timer */}
              <Badge
                variant="outline"
                className={`${
                  timeLeft <= 60
                    ? "text-red-500 bg-red-50 border-red-200"
                    : timeLeft <= 300
                    ? "text-yellow-600 bg-yellow-50 border-yellow-200"
                    : "text-green-600 bg-green-50 border-green-200"
                } text-lg px-4 py-2 font-mono animate-in slide-in-from-top-2`}
              >
                <Clock className="w-4 h-4 mr-2" />
                {formatTime(timeLeft)}
              </Badge>

              {/* Practice Mode Badge */}
              <Badge
                variant="outline"
                className="bg-blue-50 text-blue-700 border-blue-200"
              >
                <Brain className="w-3 h-3 mr-1" />
                {t("learnPlay.header.learnMode")}
              </Badge>

              {/* Questions Progress */}
              <Badge
                variant="outline"
                className="bg-purple-50 text-purple-700 border-purple-200"
              >
                <Target className="w-3 h-3 mr-1" />
                {answeredCount}/{questions.length}{" "}
                {t("learnPlay.header.questions")}
              </Badge>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6">
        <div className="flex flex-col xl:flex-row gap-6">
          {/* Question Card */}
          {currentQuestion ? (
            <div className="flex-1">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentQuestionIndex}
                  initial={{ opacity: 0, x: 50 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -50 }}
                  transition={{ duration: 0.3 }}
                >
                  <Card className="bg-white/90 backdrop-blur-sm shadow-2xl border-0">
                    <CardHeader className="pb-4">
                      <div className="flex justify-between items-start mb-4">
                        <div className="flex items-center gap-2">
                          <Badge
                            variant="outline"
                            className="bg-blue-50 text-blue-700 border-blue-200"
                          >
                            <BookOpen className="w-3 h-3 mr-1" />
                            {t("learnPlay.question.title", {
                              number: currentQuestionIndex + 1,
                            })}
                          </Badge>
                          {currentQuestion.points > 0 && (
                            <Badge
                              variant="outline"
                              className="bg-yellow-50 text-yellow-700 border-yellow-200"
                            >
                              <Trophy className="w-3 h-3 mr-1" />
                              {currentQuestion.points}{" "}
                              {t("learnPlay.question.points")}
                            </Badge>
                          )}
                        </div>
                      </div>

                      <CardTitle className="text-xl md:text-2xl text-gray-900 leading-relaxed">
                        {currentQuestion.question_text}
                      </CardTitle>

                      {currentQuestion.image_url && (
                        <div className="mt-6 flex justify-center">
                          <div className="relative overflow-hidden rounded-2xl shadow-lg max-w-md">
                            <img
                              src={
                                currentQuestion.image_url || "/placeholder.svg"
                              }
                              alt="Question Image"
                              className="w-full h-auto object-cover transition-transform duration-300 hover:scale-105"
                            />
                          </div>
                        </div>
                      )}
                    </CardHeader>

                    <CardContent>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {currentQuestion.answers
                          .sort((a, b) => a.order_index - b.order_index)
                          .map((answer, index) => {
                            const isSelected = selectedAnswer === answer.id;

                            const getAnswerColorClasses = (
                              color: string,
                              isSelected: boolean,
                              isSubmitting: boolean
                            ) => {
                              const baseClasses =
                                "transition-all duration-300 transform hover:scale-[1.02] hover:shadow-lg border-2";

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

                            return (
                              <Button
                                key={answer.id}
                                onClick={() => selectAnswer(answer.id)}
                                disabled={isSubmitting}
                                variant="outline"
                                className={`p-6 h-auto text-left justify-start text-wrap relative overflow-hidden ${getAnswerColorClasses(
                                  answer.color,
                                  isSelected,
                                  isSubmitting
                                )}`}
                              >
                                {isSubmitting && isSelected && (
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
                                    <div className="text-base md:text-lg font-medium break-words whitespace-normal leading-relaxed">
                                      {answer.answer_text}
                                    </div>
                                    {answer.image_url && (
                                      <div className="mt-3">
                                        <img
                                          src={
                                            answer.image_url ||
                                            "/placeholder.svg"
                                          }
                                          alt="Answer Image"
                                          className="w-full max-h-32 object-contain rounded-lg border border-gray-200"
                                        />
                                      </div>
                                    )}
                                  </div>

                                  {isSelected && (
                                    <CheckCircle className="w-6 h-6 text-white animate-in zoom-in-50" />
                                  )}

                                  {isSubmitting && isSelected && (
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
                              onClick={handlePreviousQuestion}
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
                              <span className="relative z-10 hidden sm:block">
                                {t("learnPlay.navigation.previous")}
                              </span>
                            </Button>
                          </div>

                          {/* Center Content - Progress or Finish Button */}
                          <div className="w-fit hidden sm:block">
                            {allQuestionsAnswered && (
                              <div className="relative group">
                                <Button
                                  onClick={() =>
                                    setShowFinishConfirmation(true)
                                  }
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
                                    {t("learnPlay.actions.completeQuiz")}
                                  </span>
                                </Button>
                              </div>
                            )}
                          </div>

                          {/* Next Button */}
                          <div className="relative group">
                            <Button
                              onClick={handleNextQuestion}
                              disabled={
                                currentQuestionIndex === questions.length - 1
                              }
                              variant="outline"
                              size="lg"
                              className={`
                            relative overflow-hidden bg-white/80 hover:bg-white border-2 
                            transition-all duration-500 ease-out transform hover:scale-105 
                            disabled:opacity-30 disabled:hover:scale-100 disabled:cursor-not-allowed
                            ${
                              currentQuestionIndex === questions.length - 1
                                ? "border-gray-200 text-gray-400"
                                : "border-purple-200 text-purple-700 hover:border-purple-300 hover:shadow-lg hover:shadow-purple-100"
                            }
                                px-4 py-2 sm:px-6 sm:py-3 rounded-xl font-medium
                              `}
                            >
                              <span className="relative z-10 hidden sm:block">
                                {t("learnPlay.navigation.next")}
                              </span>
                              <ArrowRight className="w-5 h-5 sm:ml-2 transition-transform duration-300 group-hover:translate-x-1" />
                            </Button>
                          </div>
                        </div>

                        {/* Center Content - Progress or Finish Button mobile */}
                        <div className="flex-1 max-w-xs block sm:hidden">
                          {allQuestionsAnswered && (
                            <div className="relative group">
                              <Button
                                onClick={() => setShowFinishConfirmation(true)}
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
                                  {t("learnPlay.actions.completeQuiz")}
                                </span>
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              </AnimatePresence>
            </div>
          ) : (
            /* No Questions Fallback */
            <div className="flex-1">
              <Card className="bg-white/90 backdrop-blur-sm shadow-2xl border-0">
                <CardContent className="p-8 text-center">
                  <div className="w-16 h-16 bg-gradient-to-r from-yellow-500 to-orange-600 rounded-full flex items-center justify-center mx-auto mb-4">
                    <BookOpen className="w-8 h-8 text-white" />
                  </div>
                  <h2 className="text-2xl font-bold text-gray-900 mb-2">
                    Tidak Ada Soal
                  </h2>
                  <p className="text-gray-600 mb-4">
                    Kuis ini belum memiliki soal atau soal tidak dapat dimuat.
                  </p>
                  <p className="text-sm text-gray-500 mb-4">
                    Questions loaded: {questions.length} | Current index:{" "}
                    {currentQuestionIndex}
                  </p>
                  <Button
                    onClick={() => router.push("/dashboard")}
                    className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white"
                  >
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Kembali ke Dashboard
                  </Button>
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
                      {t("learnPlay.sidebar.progress")}
                    </span>
                    <span className="text-sm text-gray-600 font-mono">
                      {answeredCount}/{questions.length}
                    </span>
                  </div>
                  <Progress
                    value={progress}
                    className="w-full h-3 mb-2 bg-gray-200"
                  />
                  <div className="flex justify-between text-xs text-gray-500">
                    <span>
                      {answeredCount} {t("learnPlay.sidebar.answered")}
                    </span>
                    <span>
                      {Math.round(progress)}% {t("learnPlay.sidebar.complete")}
                    </span>
                  </div>
                </div>

                {/* Question Grid */}
                <div className="mb-6">
                  <h3 className="text-sm font-semibold text-gray-700 mb-3">
                    {t("learnPlay.sidebar.questions")}
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {questions.map((_, index) => {
                      const questionId = questions[index]?.id;
                      const response = questionId
                        ? responses.get(questionId)
                        : null;
                      const isAnswered =
                        response &&
                        response.answer_id &&
                        response.answer_id.trim() !== "";
                      const isCurrent = index === currentQuestionIndex;

                      return (
                        <Button
                          key={index}
                          onClick={() => handleQuestionNavigation(index)}
                          variant="outline"
                          size="sm"
                          className={`w-12 h-12 p-0 rounded-xl font-bold transition-all duration-300 ${
                            isCurrent
                              ? "bg-gradient-to-br from-blue-500 to-purple-600 text-white shadow-lg scale-110 border-transparent"
                              : isAnswered
                              ? "bg-green-500 text-white border-green-400 hover:bg-green-600"
                              : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                          }`}
                        >
                          {index + 1}
                        </Button>
                      );
                    })}
                  </div>
                </div>

                {/* Legend */}
                <div className="text-xs flex sm:flex-row lg:flex-col gap-2">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 bg-gradient-to-br from-blue-500 to-purple-600 rounded"></div>
                      <span className="text-gray-600">
                        {t("learnPlay.sidebar.legend.current")}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 bg-green-500 rounded"></div>
                      <span className="text-gray-600">
                        {t("learnPlay.sidebar.legend.answered")}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 bg-gray-300 rounded"></div>
                      <span className="text-gray-600">
                        {t("learnPlay.sidebar.legend.unanswered")}
                      </span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>

      {/* Finish Confirmation Dialog */}
      <Dialog
        open={showFinishConfirmation}
        onOpenChange={setShowFinishConfirmation}
      >
        <DialogContent className="sm:max-w-md">
          <div className="flex flex-col items-center text-center space-y-4">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
              <Trophy className="w-8 h-8 text-green-600" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                {t("learnPlay.dialog.completeTitle")}
              </h3>
              <p className="text-gray-600">
                {t("learnPlay.dialog.completeMessage", {
                  answered: answeredCount,
                  total: questions.length,
                })}
              </p>
            </div>
            <div className="flex w-full gap-2">
              <Button
                onClick={() => setShowFinishConfirmation(false)}
                variant="outline"
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                onClick={() => {
                  setShowFinishConfirmation(false);
                  handleFinishLearn();
                }}
                className="flex-1 bg-green-600 hover:bg-green-700 text-white"
              >
                <Trophy className="w-4 h-4 mr-2" />
                {t("learnPlay.dialog.finish")}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function LearnPlayPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <GamePageWithLoading
      animation="fade"
      customLoadingMessage="Loading Tryout..."
    >
      <LearnPlayPageContent params={params} />
    </GamePageWithLoading>
  );
}

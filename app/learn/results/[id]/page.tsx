"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

import { supabase } from "@/lib/supabase";
import { formatScore } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import {
  Trophy,
  Award,
  Target,
  CheckCircle,
  XCircle,
  Home,
  BookOpen,
  Repeat,
  Share2,
} from "lucide-react";
import { motion } from "framer-motion";
import { GamePageWithLoading } from "@/components/ui/page-with-loading";
import { toast } from "sonner";
import { useI18n } from "@/hooks/use-i18n";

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
  started_at: string;
  ended_at: string;
  quizzes: {
    id: string;
    title: string;
    description: string | null;
    questions?: any[];
  } | null;
}

interface QuestionDetail {
  id: string;
  question_text: string;
  image_url?: string;
  points: number;
  selected_answer: {
    id: string;
    answer_text: string;
    image_url?: string;
    is_correct: boolean;
    color: string;
  } | null;
  correct_answer: {
    id: string;
    answer_text: string;
    image_url?: string;
    color: string;
  };
  is_correct: boolean;
  response_time: number;
  points_earned: number;
}

interface LearnStats {
  total_questions: number;
  correct_answers: number;
  total_points: number;
  total_time_spent: number;
  accuracy_percentage: number;
}

function LearnResultsPageContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const router = useRouter();
  const { user } = useAuth();
  const { t } = useI18n();

  const [learnSession, setLearnSession] = useState<LearnSession | null>(null);
  const [learnStats, setLearnStats] = useState<LearnStats | null>(null);
  const [questionDetails, setQuestionDetails] = useState<QuestionDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profileId, setProfileId] = useState<string | null>(null);

  // Format time from milliseconds or seconds to readable format with multi-language support
  const formatTime = (
    timeValue: number,
    isMilliseconds: boolean = false
  ): string => {
    if (timeValue <= 0) return "--";

    // Convert milliseconds to seconds if needed
    const seconds = isMilliseconds
      ? Math.round(timeValue / 1000)
      : Math.round(timeValue);

    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;

    const minuteUnit = t("learnResults.timeUnits.minute");
    const secondUnit = t("learnResults.timeUnits.second");

    if (minutes === 0) {
      return `${remainingSeconds}${secondUnit}`;
    } else if (remainingSeconds === 0) {
      return `${minutes}${minuteUnit}`;
    } else {
      return `${minutes}${minuteUnit} ${remainingSeconds}${secondUnit}`;
    }
  };

  useEffect(() => {
    // Wait for auth to load, then check user
    const timer = setTimeout(() => {
      setAuthLoading(false);
      if (!user) {
        router.push("/auth/login");
        return;
      }
      fetchProfileAndResults();
    }, 2000); // 2 second timeout for auth loading

    if (user) {
      clearTimeout(timer);
      setAuthLoading(false);
      fetchProfileAndResults();
    }

    return () => clearTimeout(timer);
  }, [user, resolvedParams.id]);

  const fetchProfileAndResults = async () => {
    if (!user) return;

    try {
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("id")
        .eq("auth_user_id", user.id)
        .single();

      if (profileError || !profile) {
        console.error("Error fetching profile:", profileError);
        setError(t("learnResults.errors.profileNotFound"));
        return;
      }

      console.log("✅ Profile ID loaded:", profile.id);
      setProfileId(profile.id);

      // Now fetch results with the profile ID
      fetchResults(profile.id);
    } catch (error) {
      console.error("Error fetching profile:", error);
      setError(t("learnResults.errors.loadingError"));
    }
  };

  const fetchResults = async (userProfileId: string) => {
    try {
      console.log("Fetching learn results for session:", resolvedParams.id);
      console.log("Using profile ID:", userProfileId);

      // ✅ Fetch learn session with quiz data in one query
      const { data: sessionData, error: sessionError } = await supabase
        .from("learn_sessions")
        .select(
          `
          *,
          quizzes (
            id,
            title
          )
        `
        )
        .eq("id", resolvedParams.id)
        .eq("user_id", userProfileId) // Use profile XID instead of auth UUID
        .single();

      if (sessionError || !sessionData) {
        console.error("Error fetching learn session:", sessionError);
        console.error("Error details:", {
          code: sessionError?.code,
          message: sessionError?.message,
          details: sessionError?.details,
          hint: sessionError?.hint,
        });
        throw new Error("Learn session not found");
      }

      setLearnSession(sessionData);

      // Process responses from JSONB and match with session questions
      const sessionResponses = sessionData.responses || {
        answers: [],
        point: 0,
      };
      const responsesArray = Array.isArray(sessionResponses.answers)
        ? sessionResponses.answers
        : [];
      const questionsArray = Array.isArray(sessionData.questions)
        ? sessionData.questions
        : [];

      console.log("🔍 RAW DATA DEBUG:");
      console.log("  - responsesArray:", responsesArray);
      console.log("  - questionsArray:", questionsArray);
      console.log("  - first response:", responsesArray[0]);
      console.log("  - sessionResponses:", sessionResponses);

      // Transform responses to match expected format
      const responses = responsesArray.map((response: any) => {
        // Find the question and answer details from quiz JSONB
        const rawQuestion = questionsArray.find(
          (q: any) => q.id === response.question_id
        );

        // ✅ Transform question to ensure compatibility with both old and new formats
        const question = rawQuestion
          ? {
              id: rawQuestion.id,
              question_text:
                rawQuestion.question_text || rawQuestion.question || "",
              image_url: rawQuestion.image_url || rawQuestion.image || null,
              points: rawQuestion.points || 1000,
              answers: Array.isArray(rawQuestion.answers)
                ? rawQuestion.answers.map((a: any, index: number) => {
                    // ✅ Ensure consistent ID format - exactly same as play page
                    const answerId =
                      a.id !== undefined ? a.id : index.toString();
                    const isCorrect =
                      a.is_correct !== undefined
                        ? a.is_correct
                        : rawQuestion.correct === a.id ||
                          rawQuestion.correct === index.toString();

                    const transformedAnswer = {
                      id: answerId,
                      answer_text: a.answer_text || a.answer || "",
                      is_correct: isCorrect,
                      color: a.color || "#e74c3c", // ✅ Ensure color always exists
                      image_url: a.image_url || a.image || null,
                    };

                    console.log(`  🔄 Answer transformation [${index}]:`, {
                      original: {
                        id: a.id,
                        answer_text: a.answer_text,
                        answer: a.answer,
                        is_correct: a.is_correct,
                      },
                      transformed: transformedAnswer,
                    });

                    return transformedAnswer;
                  })
                : [],
            }
          : null;

        // ✅ Debug answer finding logic
        console.log("🔍 ANSWER DEBUG for question:", rawQuestion?.id);
        console.log("  - response.answer_id:", response.answer_id);
        console.log(
          "  - available answer IDs:",
          question?.answers?.map((a: any) => a.id)
        );

        // ✅ Try multiple answer finding strategies
        let answer: any = null;

        if (question?.answers && Array.isArray(question.answers)) {
          // Strategy 1: Direct ID match
          answer = question.answers.find(
            (a: any) => a.id === response.answer_id
          );

          if (!answer) {
            // Strategy 2: String comparison
            answer = question.answers.find(
              (a: any) => String(a.id) === String(response.answer_id)
            );
          }

          if (!answer) {
            // Strategy 3: Numeric comparison
            answer = question.answers.find(
              (a: any) =>
                !isNaN(Number(a.id)) &&
                !isNaN(Number(response.answer_id)) &&
                Number(a.id) === Number(response.answer_id)
            );
          }

          if (!answer) {
            // Strategy 4: Index-based fallback (if answer_id is numeric, try as array index)
            const answerIndex = parseInt(response.answer_id);
            if (
              !isNaN(answerIndex) &&
              answerIndex >= 0 &&
              answerIndex < question.answers.length
            ) {
              answer = question.answers[answerIndex];
              console.log(
                `  ⚠️ Using index-based fallback: answer[${answerIndex}]`
              );
            }
          }

          if (!answer) {
            // Strategy 5: UUID partial match (for cases where IDs might be truncated)
            answer = question.answers.find((a: any) => {
              const aIdStr = String(a.id);
              const responseIdStr = String(response.answer_id);
              return (
                aIdStr.includes(responseIdStr) || responseIdStr.includes(aIdStr)
              );
            });
            if (answer) {
              console.log(
                `  ⚠️ Using UUID partial match for: ${response.answer_id}`
              );
            }
          }

          if (!answer) {
            // Strategy 6: Position-based matching (find by answer text if available)
            if (response.answer_text) {
              answer = question.answers.find((a: any) => {
                const answerText = a.answer_text || a.answer || "";
                return (
                  answerText.toLowerCase().trim() ===
                  response.answer_text.toLowerCase().trim()
                );
              });
              if (answer) {
                console.log(
                  `  ⚠️ Using text-based match for: "${response.answer_text}"`
                );
              }
            }
          }

          // Log all attempts
          question.answers.forEach((a: any, index: number) => {
            const idMatch = a.id === response.answer_id;
            const stringMatch = String(a.id) === String(response.answer_id);
            const numericMatch =
              !isNaN(Number(a.id)) &&
              !isNaN(Number(response.answer_id)) &&
              Number(a.id) === Number(response.answer_id);
            const indexMatch = index === parseInt(response.answer_id);

            console.log(
              `  - answer[${index}] id:"${a.id}" vs response:"${response.answer_id}":`,
              {
                idMatch,
                stringMatch,
                numericMatch,
                indexMatch,
                answerText: a.answer_text || a.answer,
                selected: answer === a,
              }
            );
          });
        }

        // Emergency Strategy 7: Create synthetic answer if completely not found
        if (!answer && response.answer_id) {
          console.error(
            `  ❌ EMERGENCY: No answer found for response ${response.answer_id}!`
          );
          console.error(`  📊 Debug info:`, {
            questionId: rawQuestion?.id,
            responseAnswerId: response.answer_id,
            availableAnswerIds: question?.answers?.map((a: any) => a.id) || [],
            questionAnswersCount: question?.answers?.length || 0,
            rawQuestionAnswers: rawQuestion?.answers || [],
            responseType: typeof response.answer_id,
            hasResponseText: !!response.answer_text,
          });

          // Create a synthetic answer for display purposes
          answer = {
            id: response.answer_id,
            answer_text:
              response.answer_text || `Answer ID: ${response.answer_id}`,
            is_correct: response.is_correct || false,
            color: "#f59e0b", // Orange to indicate synthetic answer
            image_url: null,
          };

          console.warn(`  🔧 Created synthetic answer:`, answer);
        }

        console.log("  - found answer:", answer);

        return {
          ...response,
          question: question,
          answer: answer || null,
        };
      });

      // ✅ Summary logging for debugging
      console.log("🔍 RESPONSE PROCESSING SUMMARY:");
      console.log(`  - Total responses: ${responses.length}`);
      console.log(
        `  - Responses with answers: ${
          responses.filter((r: any) => r.answer).length
        }`
      );
      console.log(
        `  - Responses without answers: ${
          responses.filter((r: any) => !r.answer).length
        }`
      );

      const unansweredResponses = responses.filter((r: any) => !r.answer);
      if (unansweredResponses.length > 0) {
        console.warn(
          "  ⚠️ Unanswered responses:",
          unansweredResponses.map((r: any) => ({
            questionId: r.question_id,
            answerId: r.answer_id,
            hasQuestion: !!r.question,
          }))
        );
      }

      // Process question details
      const processedDetails: QuestionDetail[] = responses.map(
        (response: any) => {
          const question = response.question as any;
          const selectedAnswer = response.answer as any;

          console.log("🔍 PROCESSING RESPONSE:", {
            questionId: response.question_id,
            answerId: response.answer_id,
            hasQuestion: !!question,
            hasSelectedAnswer: !!selectedAnswer,
            selectedAnswerText:
              selectedAnswer?.answer_text ||
              selectedAnswer?.answer ||
              "NO TEXT",
          });

          // ✅ Find correct answer with null safety and ensure it has required properties
          const correctAnswer = question?.answers?.find(
            (a: any) => a.is_correct
          ) || {
            id: "0",
            answer_text: "Unknown",
            color: "#e74c3c", // ✅ Fallback color
            image_url: null,
          };

          // ✅ Enhanced selectedAnswer validation with multiple fallbacks
          const hasValidAnswer =
            selectedAnswer &&
            (selectedAnswer.answer_text || selectedAnswer.answer);
          const hasAnswerId = !!response.answer_id;
          const answerText =
            selectedAnswer?.answer_text || selectedAnswer?.answer;

          console.log("🔍 SELECTED ANSWER CHECK:", {
            hasSelectedAnswer: !!selectedAnswer,
            hasAnswerId,
            hasAnswerText: !!answerText,
            hasValidAnswer,
            rawSelectedAnswer: selectedAnswer,
            responseAnswerId: response.answer_id,
            responseIsCorrect: response.is_correct,
          });

          let safeSelectedAnswer;

          if (hasValidAnswer) {
            // Valid answer found
            safeSelectedAnswer = {
              ...selectedAnswer,
              color: selectedAnswer.color || "#e74c3c",
              answer_text: answerText || "Unknown Answer",
            };
          } else if (hasAnswerId) {
            // Has answer ID but answer not found - try to recover
            const answerIdStr = String(response.answer_id);
            let displayText = "Answer Not Found";
            let displayColor = "#f59e0b"; // Orange

            // Try to provide more meaningful text based on answer_id
            if (answerIdStr.match(/^\d+$/)) {
              // Numeric ID - might be index-based
              displayText = `Option ${parseInt(answerIdStr) + 1}`;
            } else if (answerIdStr.length > 10) {
              // Looks like UUID - show truncated
              displayText = `Answer (${answerIdStr.substring(0, 8)}...)`;
            } else {
              displayText = `Answer "${answerIdStr}"`;
            }

            safeSelectedAnswer = {
              id: response.answer_id,
              answer_text: displayText,
              color: displayColor,
              image_url: null,
              is_correct: response.is_correct || false,
            };

            console.warn(
              `  🔧 Created fallback answer: "${displayText}" for ID: ${response.answer_id}`
            );
          } else {
            // No answer ID at all
            safeSelectedAnswer = {
              id: "0",
              answer_text: "No Answer",
              color: "#6b7280", // Gray
              image_url: null,
              is_correct: false,
            };
          }

          // Calculate response time - simplified structure doesn't store timing data
          let responseTime = 0;
          console.log(
            `📊 Response time not available in simplified structure for question ${response.question_id}`
          );

          // ✅ Enhanced is_correct validation with cross-checking
          // Since simplified structure doesn't store is_correct, we need to calculate it
          let finalIsCorrect = false;

          // Check if the selected answer is correct by comparing with correct answer
          if (safeSelectedAnswer && correctAnswer) {
            const selectedId = safeSelectedAnswer.id;
            const correctId = correctAnswer.id;
            const selectedText = (safeSelectedAnswer.answer_text || "")
              .toLowerCase()
              .trim();
            const correctText = (correctAnswer.answer_text || "")
              .toLowerCase()
              .trim();

            // Check if selected answer matches correct answer
            const textMatch =
              selectedText === correctText && selectedText !== "";
            const idMatch = selectedId === correctId;
            const isCorrectProperty = safeSelectedAnswer.is_correct === true;

            finalIsCorrect = textMatch || idMatch || isCorrectProperty;
          }

          console.log("🔍 CORRECTNESS VALIDATION:", {
            questionId: question?.id,
            selectedAnswer: safeSelectedAnswer,
            correctAnswer: correctAnswer,
            finalIsCorrect: finalIsCorrect,
          });

          return {
            id: question?.id || "unknown",
            question_text: question?.question_text || "Unknown Question",
            image_url: question?.image_url || null,
            points: question?.points || 1000,
            selected_answer: safeSelectedAnswer, // ✅ Use safe version
            correct_answer: correctAnswer, // ✅ Already safe
            is_correct: finalIsCorrect, // ✅ Use validated result
            response_time: Math.round(responseTime * 10) / 10,
            points_earned: finalIsCorrect ? question?.points || 1000 : 0, // ✅ Recalculate based on validated correctness
          };
        }
      );

      setQuestionDetails(processedDetails);

      // Calculate statistics - use calculated points (more accurate)
      const calculatedPoints = processedDetails.reduce(
        (sum, q) => sum + q.points_earned,
        0
      );

      // Calculate total time from session started_at and ended_at
      let totalTimeSpent = 0;
      if (sessionData.started_at && sessionData.ended_at) {
        const startTime = new Date(sessionData.started_at);
        const endTime = new Date(sessionData.ended_at);
        totalTimeSpent = Math.round(
          (endTime.getTime() - startTime.getTime()) / 1000
        ); // Convert to seconds
        console.log("⏰ Total session time calculated:", {
          started_at: sessionData.started_at,
          ended_at: sessionData.ended_at,
          totalTimeSpent: totalTimeSpent,
          formatTime: formatTime(totalTimeSpent),
        });
      }

      const stats: LearnStats = {
        total_questions: processedDetails.length,
        correct_answers: processedDetails.filter((q) => q.is_correct).length,
        total_points: calculatedPoints, // Use calculated points (more accurate)
        total_time_spent: totalTimeSpent, // Use calculated session time
        accuracy_percentage:
          processedDetails.length > 0
            ? Math.round(
                (processedDetails.filter((q) => q.is_correct).length /
                  processedDetails.length) *
                  100
              )
            : 0,
      };

      console.log("📊 Points comparison:", {
        storedPoints: sessionResponses.point || 0,
        calculatedPoints: calculatedPoints,
        correctAnswers: processedDetails.filter((q) => q.is_correct).length,
        totalQuestions: processedDetails.length,
        pointsDifference: calculatedPoints - (sessionResponses.point || 0),
      });

      // Always update database with calculated points (since play page no longer calculates)
      console.log(
        "🔧 Updating database with calculated points:",
        calculatedPoints
      );
      try {
        await supabase
          .from("learn_sessions")
          .update({
            responses: {
              ...sessionResponses,
              point: calculatedPoints,
            },
          })
          .eq("id", resolvedParams.id);
        console.log("✅ Database updated with calculated points");
      } catch (error) {
        console.error("❌ Failed to update points in database:", error);
      }

      setLearnStats(stats);
    } catch (error: any) {
      console.error("Error fetching learn results:", error);
      setError(error.message || "An error occurred while loading results");
    } finally {
      setLoading(false);
    }
  };

  const handleRetakeQuiz = async () => {
    if (!learnSession || !user) return;

    try {
      console.log("🔄 Creating restart session with same questions:", {
        originalSession: learnSession.id,
        questions: learnSession.questions,
      });

      // Create new learn session with same questions as original
      const { data: newSession, error: restartSessionError } = await supabase
        .from("learn_sessions")
        .insert({
          quiz_id: learnSession.quiz_id,
          user_id: learnSession.user_id, // Use the user_id from the original session (which is the profile XID)
          total_time_minutes: learnSession.total_time_minutes,
          question_limit: learnSession.question_limit,
          questions: learnSession.questions, // Use same questions JSONB
          responses: { answers: [], point: 0 }, // Initialize with empty responses
          status: "waiting",
        })
        .select()
        .single();

      if (restartSessionError) {
        console.error(
          "❌ Error creating restart session:",
          restartSessionError
        );
        toast.error(t("learnResults.errors.createSession"));
        return;
      }

      console.log("✅ Restart session created:", newSession.id);
      toast.success(t("learnResults.success.restartSession"));
      router.push(`/learn/play/${newSession.id}`);
    } catch (error) {
      console.error("💥 Error in handleRetakeQuiz:", error);
      toast.error(t("learnResults.errors.createSessionGeneral"));
    }
  };

  const handleShareResults = async () => {
    if (!learnStats || !learnSession) return;

    const shareText = `I just completed the tryout "${
      learnSession.quizzes?.title || "Quiz"
    }" with a score of ${learnStats.total_points} points! (${
      learnStats.accuracy_percentage
    }% correct out of ${learnStats.total_questions} questions)`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: "Tryout Results",
          text: shareText,
          url: window.location.href,
        });
      } catch (error) {
        // Fallback to clipboard
        navigator.clipboard.writeText(shareText);
        toast.success(t("learnResults.success.copied"));
      }
    } else {
      navigator.clipboard.writeText(shareText);
      toast.success(t("learnResults.success.copied"));
    }
  };

  if (loading || authLoading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto mb-4"></div>
          <p className="text-gray-600">
            {authLoading
              ? t("learnResults.loading.authentication")
              : t("learnResults.loading.results")}
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="p-8 text-center">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              {t("learnResults.error.title")}
            </h2>
            <p className="text-gray-600 mb-4">{error}</p>
            <Button onClick={() => router.push("/dashboard")}>
              {t("learnResults.actions.backToDashboard")}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!learnSession || !learnStats) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="p-8 text-center">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              {t("learnResults.error.notFound")}
            </h2>
            <Button onClick={() => router.push("/dashboard")}>
              {t("learnResults.actions.backToDashboard")}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-blue-50 to-emerald-50">
      {/* Header */}
      <header className="bg-white/95 backdrop-blur-lg border-b border-gray-200">
        <div className="container mx-auto px-4 py-3">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-gradient-to-r from-green-500 to-emerald-600 rounded-lg flex items-center justify-center">
                <BookOpen className="w-4 h-4 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">
                  {t("learnResults.header.title")}
                </h1>
                <p className="text-sm text-gray-600">
                  {learnSession.quizzes?.title || "Quiz"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                onClick={handleShareResults}
                variant="outline"
                size="sm"
                className="border-blue-300 text-blue-600 hover:bg-blue-50"
              >
                <Share2 className="w-4 h-4 mr-1" />
                {t("learnResults.actions.share")}
              </Button>
              <Button
                onClick={handleRetakeQuiz}
                variant="outline"
                size="sm"
                className="border-green-300 text-green-600 hover:bg-green-50"
              >
                <Repeat className="w-4 h-4 mr-1" />
                {t("learnResults.actions.restart")}
              </Button>
              <Button
                onClick={() => router.push("/dashboard")}
                size="sm"
                className="bg-blue-600 hover:bg-blue-700 text-white"
              >
                <Home className="w-4 h-4 mr-1" />
                {t("learnResults.actions.dashboard")}
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-6">
        <div className="max-w-5xl mx-auto space-y-6">
          {/* Score Summary */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <Card className="bg-white/90 backdrop-blur-sm shadow-xl border-0">
              <CardHeader className="text-center pb-3">
                <div className="w-16 h-16 bg-gradient-to-r from-green-500 to-emerald-600 rounded-full flex items-center justify-center mx-auto mb-3">
                  <Trophy className="w-8 h-8 text-white" />
                </div>
                <CardTitle className="text-2xl font-bold text-gray-900">
                  {t("learnResults.summary.title")}
                </CardTitle>
                <p className="text-sm text-gray-600">
                  {t("learnResults.summary.subtitle")}
                </p>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="text-center p-3 bg-blue-50 rounded-lg border border-blue-200">
                    <div className="text-2xl font-bold text-blue-600 mb-1">
                      {formatScore(learnStats.total_points)}
                    </div>
                    <div className="text-xs text-gray-600">
                      {t("learnResults.stats.totalPoints")}
                    </div>
                  </div>
                  <div className="text-center p-3 bg-green-50 rounded-lg border border-green-200">
                    <div className="text-2xl font-bold text-green-600 mb-1">
                      {learnStats.accuracy_percentage}%
                    </div>
                    <div className="text-xs text-gray-600">
                      {t("learnResults.stats.accuracy")}
                    </div>
                  </div>
                  <div className="text-center p-3 bg-purple-50 rounded-lg border border-purple-200">
                    <div className="text-2xl font-bold text-purple-600 mb-1">
                      {learnStats.correct_answers}/{learnStats.total_questions}
                    </div>
                    <div className="text-xs text-gray-600">
                      {t("learnResults.stats.correct")}
                    </div>
                  </div>
                  <div className="text-center p-3 bg-orange-50 rounded-lg border border-orange-200">
                    <div className="text-2xl font-bold text-orange-600 mb-1">
                      {formatTime(learnStats.total_time_spent)}
                    </div>
                    <div className="text-xs text-gray-600">Total Times</div>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-4">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-xs font-medium text-gray-600">
                      {t("learnResults.progress.successRate")}
                    </span>
                    <span className="text-xs font-medium text-gray-600">
                      {learnStats.accuracy_percentage}%
                    </span>
                  </div>
                  <Progress
                    value={learnStats.accuracy_percentage}
                    className="h-2 bg-gray-200"
                  />
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Detailed Results */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            <div className="space-y-4">
              {/* Ringkasan Jawaban Anda */}
              <Card className="bg-white/90 backdrop-blur-sm shadow-xl border-0">
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Target className="w-5 h-5 text-green-600" />
                    {t("learnResults.answerSection.title")}
                  </CardTitle>
                  <p className="text-sm text-gray-600">
                    {t("learnResults.answerSection.subtitle")}
                  </p>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {questionDetails.map((question, index) => (
                      <motion.div
                        key={question.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: index * 0.1 }}
                        className={`p-3 rounded-lg border-2 ${
                          question.is_correct
                            ? "border-green-200 bg-green-50"
                            : "border-red-200 bg-red-50"
                        }`}
                      >
                        <div className="flex flex-col items-start justify-between mb-2">
                          <div className="flex items-center justify-between w-full">
                            <div className="flex-1">
                              <h3 className="text-sm font-semibold text-gray-900 mb-1">
                                {t("learnResults.answerSection.questionLabel", {
                                  number: index + 1,
                                })}
                              </h3>
                            </div>
                            <div className="flex items-center gap-1 ml-2">
                              <Badge
                                className={`hover:bg-green-200 hover:text-green-700 hover:border-green-200 ${
                                  question.is_correct
                                    ? "bg-green-100 text-green-700 border-green-200"
                                    : "bg-red-100 text-red-700 border-red-200"
                                } flex items-center gap-1 text-xs px-2 py-1`}
                              >
                                {question.is_correct ? (
                                  <CheckCircle className="w-2 h-2" />
                                ) : (
                                  <XCircle className="w-2 h-2" />
                                )}
                                {question.is_correct
                                  ? t("learnResults.badges.correct")
                                  : t("learnResults.badges.wrong")}
                              </Badge>
                            </div>
                          </div>
                          <div className="text-sm text-gray-600">
                            {question.question_text}
                          </div>
                          {question.image_url && (
                            <div className="mt-2 mb-2">
                              <img
                                src={question.image_url || "/placeholder.svg"}
                                alt="Question Image"
                                className="max-w-full h-auto max-h-32 object-contain rounded-lg border border-gray-200"
                              />
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                          <div>
                            <span className="text-xs font-medium text-gray-600">
                              {t("learnResults.answerSection.yourAnswer")}
                            </span>
                            <div
                              className={`mt-1 p-2 rounded text-xs ${
                                question.selected_answer?.color || "bg-gray-100"
                              }`}
                            >
                              {question.selected_answer ? (
                                <div>
                                  <div className="text-gray-800 font-medium">
                                    {question.selected_answer.answer_text}
                                  </div>
                                  {question.selected_answer.image_url && (
                                    <div className="mt-1">
                                      <img
                                        src={
                                          question.selected_answer.image_url ||
                                          "/placeholder.svg"
                                        }
                                        alt="Answer Image"
                                        className="max-w-full h-auto max-h-16 object-contain rounded border border-gray-200"
                                      />
                                    </div>
                                  )}
                                </div>
                              ) : (
                                t("learnResults.answerSection.notAnswered")
                              )}
                            </div>
                          </div>
                          <div>
                            <span className="text-xs font-medium text-gray-600">
                              {t("learnResults.answerSection.correctAnswer")}
                            </span>
                            <div
                              className={`mt-1 p-2 rounded text-xs ${question.correct_answer.color}`}
                            >
                              <div className="text-gray-800 font-medium">
                                {question.correct_answer.answer_text}
                              </div>
                              {question.correct_answer.image_url && (
                                <div className="mt-1">
                                  <img
                                    src={
                                      question.correct_answer.image_url ||
                                      "/placeholder.svg"
                                    }
                                    alt="Answer Image"
                                    className="max-w-full h-auto max-h-16 object-contain rounded border border-gray-200"
                                  />
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </motion.div>
        </div>
      </main>
    </div>
  );
}

export default function LearnResultsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <GamePageWithLoading
      animation="fade"
      customLoadingMessage="Loading tryout results..."
    >
      <LearnResultsPageContent params={params} />
    </GamePageWithLoading>
  );
}

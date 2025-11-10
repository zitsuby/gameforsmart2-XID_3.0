"use client";

import { use, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/auth-context";
import {
  getAllResponses,
  getParticipantResponses,
  isOptimizedStructure,
  type ResponsesData,
} from "@/lib/responses-utils";
import {
  ArrowLeft,
  Clock,
  CheckCircle,
  XCircle,
  HelpCircle,
  Home,
  Trophy,
} from "lucide-react";
import { GamePageWithLoading } from "@/components/ui/page-with-loading";
import { useResultsLanguage } from "@/hooks/use-results-language";

interface PersonalStats {
  total_questions: number;
  total_time_spent: number;
  question_details?: QuestionDetail[];
}

interface QuestionDetail {
  question_id: string;
  question_text: string;
  is_correct: boolean;
  image_url?: string;
  selected_answer: {
    id: string;
    answer_text: string;
    image_url?: string;
    is_correct: boolean;
    color?: string;
  } | null;
  correct_answer: {
    id: string;
    answer_text: string;
    image_url?: string;
    color?: string;
  };
}

interface GameSession {
  id: string;
  quiz_id: string;
  host_id: string;
  status: string;
  started_at: string;
  ended_at: string | null;
  question_limit?: string;
  current_questions?: Array<{
    id: string;
    question?: string; // New structure
    question_text?: string; // Old structure fallback
    points: number;
    correct?: string; // New structure - answer ID that is correct
    answers?: Array<{
      // Old structure fallback
      id: string;
      answer?: string; // New structure
      answer_text?: string; // Old structure fallback
      is_correct?: boolean; // Old structure
      image?: string; // New structure
      image_url?: string; // Old structure fallback
    }>;
    image?: string; // New structure
    image_url?: string; // Old structure fallback
  }>;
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

function AnswerDetailsPageContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();
  const participantId = searchParams.get("participant");
  const { user } = useAuth();
  const { t } = useResultsLanguage();

  const [loading, setLoading] = useState(true);
  const [personalStats, setPersonalStats] = useState<PersonalStats | null>(
    null
  );
  const [gameSession, setGameSession] = useState<GameSession | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  // Helper function to get quiz title
  const getQuizTitle = () => {
    if (!gameSession) return "Unknown Quiz";
    return gameSession.quiz_detail?.title || "Unknown Quiz";
  };

  // Format time from seconds to readable format with multi-language support
  const formatDetailedTime = (totalSeconds: number): string => {
    if (totalSeconds <= 0) return "--";

    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    const parts: string[] = [];

    if (hours > 0) {
      parts.push(`${hours}${t("answerDetails.timeUnits.hour")}`);
    }
    if (minutes > 0) {
      parts.push(`${minutes}${t("answerDetails.timeUnits.minute")}`);
    }
    if (seconds > 0 || parts.length === 0) {
      // Show whole seconds only (no decimals for total time)
      parts.push(
        `${Math.round(seconds)}${t("answerDetails.timeUnits.second")}`
      );
    }

    return parts.join(" ");
  };

  // Helper function to count answered questions from responses
  const getAnsweredQuestionsCount = (
    questionDetails: QuestionDetail[]
  ): number => {
    return questionDetails.filter((q) => q.selected_answer !== null).length;
  };

  useEffect(() => {
    if (!participantId) {
      router.push(`/results/${resolvedParams.id}`);
      return;
    }

    if (!user) {
      // Wait a bit for auth to load before redirecting
      const timeout = setTimeout(() => {
        if (!user) {
          router.push("/join");
        }
      }, 2000);
      return () => clearTimeout(timeout);
    }

    if (user && participantId) {
      const loadData = async () => {
        try {
          // Load game session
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
              current_questions,
              quiz_detail
            `
            )
            .eq("id", resolvedParams.id)
            .single();

          if (sessionError) throw sessionError;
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

          // Load game session with participants, responses, and current_questions JSONB
          const { data: sessionData, error: sessionDataError } = await supabase
            .from("game_sessions")
            .select("participants, responses, quiz_id, current_questions")
            .eq("id", resolvedParams.id)
            .single();

          if (sessionDataError) throw sessionDataError;

          // Find participant in participants JSONB
          const participants = sessionData?.participants || [];
          const participant = participants.find(
            (p: any) => p.id === participantId
          );

          if (!participant) {
            throw new Error("Participant not found in session");
          }

          // Get responses for this participant from responses JSONB
          const allResponses = sessionData?.responses || [];
          const participantResponses = getParticipantResponses(
            allResponses,
            participantId,
            resolvedParams.id
          );

          // Use current_questions from session, fallback to quiz table if needed
          let quizQuestions = sessionData?.current_questions || [];

          // If no current_questions, fallback to quiz table (for backward compatibility)
          if (quizQuestions.length === 0) {
            console.log(
              "No current_questions found, falling back to quiz table"
            );
            const { data: fallbackQuizData, error: questionsError } =
              await supabase
                .from("quizzes")
                .select("questions")
                .eq("id", sessionData.quiz_id)
                .single();

            if (questionsError) throw questionsError;
            quizQuestions = fallbackQuizData?.questions || [];
          }

          console.log(
            `📋 Using ${quizQuestions.length} questions from ${
              sessionData?.current_questions?.length
                ? "current_questions"
                : "quiz table"
            } for answer details`
          );
          const totalQuestionsInQuiz = quizQuestions.length;

          // Calculate total time spent from participants data
          let totalTimeSpent = 0;
          if (participant.started && participant.ended) {
            try {
              const startTime = new Date(participant.started).getTime();
              const endTime = new Date(participant.ended).getTime();
              totalTimeSpent = Math.round((endTime - startTime) / 1000); // in seconds
              console.log(
                `📊 Total completion time: ${totalTimeSpent} seconds (${Math.floor(
                  totalTimeSpent / 60
                )}m ${totalTimeSpent % 60}s)`
              );
            } catch (error) {
              console.error("Error calculating total time spent:", error);
              totalTimeSpent = 0;
            }
          } else {
            console.log(
              "⚠️ Started or ended time not available for participant"
            );
          }

          // Process question details - iterate through current_questions to maintain order
          const questionDetails: QuestionDetail[] = [];

          // Loop through all questions in current_questions to maintain order
          quizQuestions.forEach((question: any, index: number) => {
            // Find response for this question (if any)
            const response = participantResponses.find(
              (r: any) => r.question_id === question.id
            );

            let selectedAnswer = null;
            let correctAnswer = null;
            let isCorrect = false;

            // Handle new optimized structure
            if (question.correct !== undefined && question.answers) {
              // Find correct answer
              correctAnswer = question.answers.find(
                (answer: any) => answer.id === question.correct
              );

              // If there's a response, find selected answer
              if (response && response.answer_id) {
                selectedAnswer = question.answers.find(
                  (answer: any) => answer.id === response.answer_id
                );

                // Check if selected answer is correct
                isCorrect = response.answer_id === question.correct;

                // Transform selected answer to expected format
                if (selectedAnswer) {
                  selectedAnswer = {
                    id: selectedAnswer.id,
                    answer_text:
                      selectedAnswer.answer || selectedAnswer.answer_text || "",
                    image_url: selectedAnswer.image || selectedAnswer.image_url,
                    is_correct: isCorrect,
                    color: isCorrect ? "#2ecc71" : "#e74c3c",
                  };
                }
              }

              // Transform correct answer to expected format
              if (correctAnswer) {
                correctAnswer = {
                  id: correctAnswer.id,
                  answer_text:
                    correctAnswer.answer || correctAnswer.answer_text || "",
                  image_url: correctAnswer.image || correctAnswer.image_url,
                  color: "#2ecc71",
                };
              }
            }
            // Fallback to old structure
            else if (question.answers) {
              // Find correct answer
              correctAnswer = question.answers.find(
                (answer: any) => answer.is_correct
              );

              // If there's a response, find selected answer
              if (response && response.answer_id) {
                selectedAnswer = question.answers.find(
                  (answer: any) => answer.id === response.answer_id
                );

                isCorrect = selectedAnswer?.is_correct || false;

                // Transform selected answer to expected format
                if (selectedAnswer) {
                  selectedAnswer = {
                    id: selectedAnswer.id,
                    answer_text: selectedAnswer.answer_text || "",
                    image_url: selectedAnswer.image_url,
                    is_correct: selectedAnswer.is_correct || false,
                    color: selectedAnswer.is_correct ? "#2ecc71" : "#e74c3c",
                  };
                }
              }

              // Transform correct answer to expected format
              if (correctAnswer) {
                correctAnswer = {
                  id: correctAnswer.id,
                  answer_text: correctAnswer.answer_text || "",
                  image_url: correctAnswer.image_url,
                  color: "#2ecc71",
                };
              }
            }

            // Add question detail (whether answered or not)
            questionDetails.push({
              question_id: question.id,
              question_text: question.question || question.question_text || "",
              is_correct: isCorrect,
              image_url: question.image || question.image_url,
              selected_answer: selectedAnswer, // null if not answered
              correct_answer: correctAnswer,
            });

            console.log(
              `📋 Question ${index + 1}: ${question.id} - ${
                response ? "Answered" : "Not answered"
              } - ${isCorrect ? "Correct" : "Incorrect/Unanswered"}`
            );
          });

          // Count actually answered questions (not all questions)
          const answeredQuestions = questionDetails.filter(
            (q) => q.selected_answer !== null
          ).length;
          const totalQuestionsShown = questionDetails.length;

          console.log(`📊 Statistics Summary:`);
          console.log(`   - Questions answered: ${answeredQuestions}`);
          console.log(`   - Total questions shown: ${totalQuestionsShown}`);
          console.log(
            `   - Questions from responses: ${participantResponses.length}`
          );
          console.log(`   - Total time spent: ${totalTimeSpent} seconds`);

          // Determine actual questions played (question_limit or total available)
          let actualQuestionsPlayed = totalQuestionsInQuiz;
          if (session.question_limit && session.question_limit !== "all") {
            const limitNum = parseInt(session.question_limit);
            if (!isNaN(limitNum) && limitNum > 0) {
              actualQuestionsPlayed = limitNum;
            }
          }

          setPersonalStats({
            total_questions: actualQuestionsPlayed, // Use question_limit instead of total quiz questions
            total_time_spent: totalTimeSpent, // Total completion time from participants data
            question_details: questionDetails,
          });
        } catch (error) {
          console.error("Error loading answer details:", error);
        } finally {
          setLoading(false);
        }
      };

      loadData();
    }
  }, [resolvedParams.id, participantId, user, router]);

  // Removed full-page loading - using page loading skeleton instead
  if (loading) {
    return null;
  }

  if (!personalStats || !gameSession) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 flex items-center justify-center">
        <Card className="w-full max-w-md bg-white/80 backdrop-blur-xl shadow-2xl border-0">
          <CardContent className="p-8 text-center">
            <div className="w-16 h-16 bg-gradient-to-br from-red-500 to-pink-600 rounded-full flex items-center justify-center mx-auto mb-4">
              <XCircle className="w-8 h-8 text-white" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              {t("answerDetails.dataNotFound")}
            </h2>
            <p className="text-gray-600 mb-6">
              {t("answerDetails.dataNotFoundDesc")}
            </p>
            <Button
              onClick={() =>
                router.push(
                  `/results/${resolvedParams.id}?participant=${participantId}`
                )
              }
              className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white w-full"
            >
              {t("answerDetails.backToResults")}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
      {/* Header */}
      <div className="bg-white/80 backdrop-blur-xl border-b border-white/20 shadow-sm z-0 sm:sticky top-0 sm:z-10">
        <div className="container mx-auto px-4 py-4">
          <div className="flex flex-col items-center sm:flex-row sm:items-center sm:justify-between gap-4">
            {/* Judul */}
            <div className="flex flex-col items-center sm:items-start">
              <h1 className="text-xl font-bold text-gray-900">
                {t("answerDetails.title")}
              </h1>
              <p className="text-sm text-gray-600">{getQuizTitle()}</p>
            </div>

            {/* Tombol */}
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() =>
                  router.push(
                    `/results/${resolvedParams.id}?participant=${participantId}`
                  )
                }
                variant="outline"
                size="sm"
                className="bg-white/50 hover:bg-white/80"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                {t("back")}
              </Button>

              <Button
                onClick={() => router.push("/dashboard")}
                variant="outline"
                size="sm"
                className="bg-white/50 hover:bg-white/80"
              >
                <Home className="w-4 h-4 mr-2" />
                {t("dashboard")}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="container mx-auto px-4 py-8">
        {/* Statistics */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
          <Card className="bg-white/90 backdrop-blur-sm shadow-lg">
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-blue-600 mb-1">
                {personalStats.question_details
                  ? getAnsweredQuestionsCount(personalStats.question_details)
                  : 0}
                /{personalStats.total_questions}
              </div>
              <div className="text-sm text-gray-600">
                {t("answerDetails.questionsAnswered")}
              </div>
            </CardContent>
          </Card>
          <Card className="bg-white/90 backdrop-blur-sm shadow-lg">
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-orange-600 mb-1">
                {personalStats.total_time_spent > 0
                  ? formatDetailedTime(personalStats.total_time_spent)
                  : "--"}
              </div>
              <div className="text-sm text-gray-600">
                {t("answerDetails.totalTime")}
              </div>
              {personalStats.total_time_spent === 0 && (
                <div className="text-xs text-gray-400 mt-1">
                  {t("answerDetails.dataNotAvailable")}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
        {/* Question Details */}
        <Card className="bg-white/90 backdrop-blur-sm shadow-lg">
          <CardHeader className="pb-4">
            <CardTitle className="text-xl font-semibold flex items-center">
              <HelpCircle className="w-5 h-5 mr-2 text-purple-600" />
              {t("answerDetails.answerDetailsPerQuestion")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {personalStats.question_details?.map((question, index) => (
                <div
                  key={question.question_id}
                  className={`border rounded-lg p-4 hover:shadow-md transition-all ${
                    question.selected_answer === null
                      ? "border-gray-200 hover:border-gray-300 bg-gray-50/30"
                      : question.is_correct
                      ? "border-green-100 hover:border-green-200 bg-green-50/30"
                      : "border-red-100 hover:border-red-200 bg-red-50/30"
                  }`}
                >
                  <div className="">
                    <div className="flex justify-between">
                      <h4 className="font-medium flex items-center">
                        <span className="w-fit px-2 py-1 rounded-xl flex items-center justify-center text-sm font-bold bg-sky-100">
                          {t("answerDetails.question")} {index + 1}
                        </span>
                      </h4>
                      <div className="flex items-center gap-2">
                        {question.selected_answer === null ? (
                          <HelpCircle className="w-6 h-6 text-gray-400" />
                        ) : question.is_correct ? (
                          <CheckCircle className="w-6 h-6 text-green-600" />
                        ) : (
                          <XCircle className="w-6 h-6 text-red-600" />
                        )}
                      </div>
                    </div>

                    <span className="break-words">
                      {question.question_text}
                    </span>
                  </div>

                  {question.image_url && (
                    <div className="flex justify-center items-center my-4">
                      <div
                        className="relative w-full max-w-[300px] h-40 overflow-hidden rounded-lg border border-gray-200 cursor-pointer hover:opacity-90 transition-opacity"
                        onClick={() =>
                          setPreviewImage(question.image_url || null)
                        }
                      >
                        <Image
                          src={question.image_url}
                          alt="Question image"
                          className="object-contain"
                          fill
                          sizes="(max-width: 768px) 100vw, 300px"
                        />
                      </div>
                    </div>
                  )}

                  {/* Answer Display */}
                  <div
                    className={`mt-4 p-4 rounded-lg border ${
                      question.selected_answer === null
                        ? "bg-gray-50 border-gray-200"
                        : question.is_correct
                        ? "bg-green-50 border-green-200"
                        : "bg-red-50 border-red-200"
                    }`}
                  >
                    {/* Answer comparison section - similar to tryout results */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                      {/* Your Answer */}
                      <div>
                        <span className="text-sm font-medium text-gray-600 mb-2 block">
                          {t("answerDetails.yourAnswer")}:
                        </span>
                        <div
                          className={`mt-1 p-2 rounded text-xs ${
                            question.selected_answer === null
                              ? "bg-gray-100 border border-gray-200"
                              : question.selected_answer.is_correct
                              ? "bg-green-100 border border-green-200"
                              : "bg-red-100 border border-red-200"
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
                                    src={question.selected_answer.image_url}
                                    alt="Answer Image"
                                    className="max-w-full h-auto max-h-16 object-contain rounded border border-gray-200 cursor-pointer hover:opacity-90"
                                    onClick={() =>
                                      setPreviewImage(
                                        question.selected_answer?.image_url ||
                                          null
                                      )
                                    }
                                  />
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="text-gray-500 italic">
                              {t("answerDetails.notAnswered")}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Correct Answer */}
                      <div>
                        <span className="text-sm font-medium text-gray-600 mb-2 block">
                          {t("answerDetails.correctAnswer")}:
                        </span>
                        <div className="mt-1 p-2 rounded text-xs bg-green-100 border border-green-200">
                          <div className="text-gray-800 font-medium">
                            {question.correct_answer.answer_text}
                          </div>
                          {question.correct_answer.image_url && (
                            <div className="mt-1">
                              <img
                                src={question.correct_answer.image_url}
                                alt="Answer Image"
                                className="max-w-full h-auto max-h-16 object-contain rounded border border-gray-200 cursor-pointer hover:opacity-90"
                                onClick={() =>
                                  setPreviewImage(
                                    question.correct_answer.image_url || null
                                  )
                                }
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Image Preview Dialog */}
      <Dialog open={!!previewImage} onOpenChange={() => setPreviewImage(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] p-2">
          {previewImage && (
            <div className="relative w-full h-full min-h-[60vh]">
              <Image
                src={previewImage}
                alt="Preview"
                className="object-contain"
                fill
                sizes="(max-width: 768px) 100vw, 800px"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function AnswerDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <GamePageWithLoading
      animation="fade"
      customLoadingMessage="Loading detailed answer analysis..."
    >
      <AnswerDetailsPageContent params={params} />
    </GamePageWithLoading>
  );
}

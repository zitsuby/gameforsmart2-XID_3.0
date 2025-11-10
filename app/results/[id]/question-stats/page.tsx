"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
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
  Users,
  CheckCircle,
  XCircle,
  HelpCircle,
  Home,
  BarChart3,
} from "lucide-react";
import { GamePageWithLoading } from "@/components/ui/page-with-loading";
import { useResultsLanguage } from "@/hooks/use-results-language";

interface QuestionStat {
  question_id: string;
  question_text: string;
  correct_responses: number;
  total_responses: number;
  points: number;
  correct_answer: string;
  image_url?: string;
  answer_image_url?: string;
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

function QuestionStatsPageContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const router = useRouter();
  const { user } = useAuth();
  const { t } = useResultsLanguage();

  const [loading, setLoading] = useState(true);
  const [questionStats, setQuestionStats] = useState<QuestionStat[]>([]);
  const [gameSession, setGameSession] = useState<GameSession | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [isHost, setIsHost] = useState(false);

  // Helper function to get quiz title
  const getQuizTitle = () => {
    if (!gameSession) return "Unknown Quiz";
    return gameSession.quiz_detail?.title || "Unknown Quiz";
  };

  useEffect(() => {
    if (!user) {
      // Wait a bit for auth to load before redirecting
      const timeout = setTimeout(() => {
        if (!user) {
          router.push("/join");
        }
      }, 2000);
      return () => clearTimeout(timeout);
    }

    if (user) {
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

          // Check if user is host by comparing XID (session.host_id) with user's profile XID
          let userIsHost = false;
          try {
            const { data: profileData, error: profileError } = await supabase
              .from("profiles")
              .select("id")
              .eq("auth_user_id", user.id)
              .single();

            if (!profileError && profileData?.id) {
              userIsHost = session.host_id === profileData.id;
              console.log("🔍 Question Stats Host check:", {
                sessionHostId: session.host_id,
                userProfileId: profileData.id,
                isHost: userIsHost,
              });
            } else {
              console.error(
                "❌ Could not fetch user profile for question stats host check:",
                profileError
              );
            }
          } catch (error) {
            console.error(
              "❌ Error checking host status in question stats:",
              error
            );
          }

          setIsHost(userIsHost);

          if (!userIsHost) {
            console.log("❌ Access denied: User is not host");
            router.push(`/results/${resolvedParams.id}`);
            return;
          }

          // Use current_questions from session, fallback to quiz table if needed
          let questionsData = session.current_questions || [];

          // If no current_questions, fallback to quiz table (for backward compatibility)
          if (questionsData.length === 0) {
            console.log(
              "No current_questions found, falling back to quiz table"
            );
            const { data: fallbackQuizData, error: fallbackError } =
              await supabase
                .from("quizzes")
                .select("questions")
                .eq("id", session.quiz_id)
                .single();

            if (fallbackError) throw fallbackError;

            questionsData = (fallbackQuizData?.questions || []).sort(
              (a: any, b: any) => (a.order_index || 0) - (b.order_index || 0)
            );
          }

          console.log(
            `📊 Using ${questionsData.length} questions from ${
              session.current_questions?.length
                ? "current_questions"
                : "quiz table"
            } for stats`
          );

          // Load responses from game_sessions JSONB
          const { data: sessionResponsesData, error: responsesError } =
            await supabase
              .from("game_sessions")
              .select("responses")
              .eq("id", resolvedParams.id)
              .single();

          if (responsesError) throw responsesError;

          const allResponses = sessionResponsesData?.responses || [];

          // Convert to flat array for consistent processing
          const flatResponses = getAllResponses(
            allResponses,
            resolvedParams.id
          );

          // Calculate stats for each question
          const statsPromises = questionsData.map(async (question: any) => {
            const responses = flatResponses.filter(
              (response: any) =>
                response.question_id === question.id && response.answer_id
            );

            let correctAnswerData: any = null;
            let correctResponses = 0;

            // Handle new optimized structure
            if (question.correct !== undefined) {
              // Find correct answer from answers array
              correctAnswerData = question.answers?.find(
                (answer: any) => answer.id === question.correct
              );

              // Count responses that match the correct answer ID
              correctResponses =
                responses?.filter(
                  (response: any) => response.answer_id === question.correct
                ).length || 0;
            }
            // Fallback to old structure
            else if (question.answers) {
              correctAnswerData = question.answers.find(
                (answer: any) => answer.is_correct
              );

              correctResponses =
                responses?.filter(
                  (response: any) =>
                    response.answer_id === correctAnswerData?.id
                ).length || 0;
            }

            return {
              question_id: question.id,
              question_text: question.question || question.question_text || "",
              correct_responses: correctResponses,
              total_responses: responses?.length || 0,
              points: question.points || 0,
              correct_answer:
                correctAnswerData?.answer ||
                correctAnswerData?.answer_text ||
                "",
              image_url: question.image || question.image_url,
              answer_image_url:
                correctAnswerData?.image || correctAnswerData?.image_url,
            };
          });

          const stats = await Promise.all(statsPromises);
          setQuestionStats(stats);
        } catch (error) {
          console.error("Error loading question statistics:", error);
        } finally {
          setLoading(false);
        }
      };

      loadData();
    }
  }, [resolvedParams.id, user, router]);

  // Removed full-page loading - using page loading skeleton instead
  if (loading) {
    return null;
  }

  if (!gameSession || !isHost) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 flex items-center justify-center">
        <Card className="w-full max-w-md bg-white/80 backdrop-blur-xl shadow-2xl border-0">
          <CardContent className="p-8 text-center">
            <div className="w-16 h-16 bg-gradient-to-br from-red-500 to-pink-600 rounded-full flex items-center justify-center mx-auto mb-4">
              <XCircle className="w-8 h-8 text-white" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              {t("questionStats.accessDenied")}
            </h2>
            <p className="text-gray-600 mb-6">
              {t("questionStats.accessDeniedDesc")}
            </p>
            <Button
              onClick={() => router.push(`/results/${resolvedParams.id}`)}
              className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white w-full"
            >
              {t("answerDetails.backToResults")}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Calculate overall statistics
  const totalQuestions = questionStats.length;
  const totalResponses = questionStats.reduce(
    (sum, stat) => sum + stat.total_responses,
    0
  );
  const totalCorrectResponses = questionStats.reduce(
    (sum, stat) => sum + stat.correct_responses,
    0
  );
  // Removed overall accuracy and hardest/easiest question calculations

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
      {/* Header */}
      <div className="bg-white/80 backdrop-blur-xl border-b border-white/20 shadow-sm z-0 sm:sticky top-0 sm:z-10">
        <div className="container mx-auto px-4 py-4">
          <div className="flex flex-col items-center sm:flex-row sm:items-center sm:justify-between gap-4">
            {/* Judul */}
            <div className="flex flex-col items-center sm:items-start">
              <h1 className="text-xl font-bold text-gray-900">
                {t("questionStats.title")}
              </h1>
              <p className="text-sm text-gray-600">{getQuizTitle()}</p>
            </div>

            {/* Tombol */}
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() => router.push(`/results/${resolvedParams.id}`)}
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
        {/* Overview Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <Card className="bg-white/90 backdrop-blur-sm shadow-lg">
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-blue-600 mb-1">
                {totalQuestions}
              </div>
              <div className="text-sm text-gray-600">
                {t("questionStats.totalQuestions")}
              </div>
            </CardContent>
          </Card>
          <Card className="bg-white/90 backdrop-blur-sm shadow-lg">
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-purple-600 mb-1">
                {totalResponses}
              </div>
              <div className="text-sm text-gray-600">
                {t("questionStats.totalAnswers")}
              </div>
            </CardContent>
          </Card>
          <Card className="bg-white/90 backdrop-blur-sm shadow-lg">
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-orange-600 mb-1">
                {totalCorrectResponses}
              </div>
              <div className="text-sm text-gray-600">
                {t("questionStats.correctAnswers")}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Insights section removed */}

        {/* Question Details */}
        <Card className="bg-white/90 backdrop-blur-sm shadow-lg">
          <CardHeader className="pb-4">
            <CardTitle className="text-xl font-semibold flex items-center">
              <BarChart3 className="w-5 h-5 mr-2 text-purple-600" />
              {t("questionStats.questionStatisticsDetails")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-4 w-full">
              {questionStats.map((stat, index) => (
                <div
                  key={stat.question_id}
                  className={`border rounded-lg p-4 hover:shadow-md transition-all hover:border-purple-200 transform hover:scale-[1.01] ${
                    questionStats.length % 2 !== 0 &&
                    index === questionStats.length - 1
                      ? " mx-auto w-full"
                      : ""
                  }`}
                >
                  <div className="flex flex-col mb-3 gap-2 pb-2 border-b border-gray-100">
                    <div className="flex justify-between items-center">
                      <h3 className="text-base font-semibold flex flex-col items-start flex-wrap">
                        <div className="flex items-center justify-center bg-purple-100 px-2 py-1 rounded-xl font-bold">
                          {t("questionStats.question")} {index + 1}
                        </div>
                      </h3>
                      <div className="flex items-center gap-2 flex-wrap">
                        <div className="flex items-center text-xs bg-blue-50 text-blue-700 px-2 py-1 rounded-full flex-shrink-0">
                          <Users className="w-3 h-3 mr-1" />
                          <span>{stat.total_responses}</span>
                        </div>
                        <div className="flex items-center text-xs bg-green-50 text-green-700 px-2 py-1 rounded-full flex-shrink-0">
                          <CheckCircle className="w-3 h-3 mr-1" />
                          <span>{stat.correct_responses}</span>
                        </div>
                        <Badge className="bg-gray-100 text-gray-700 flex-shrink-0">
                          {stat.points} poin
                        </Badge>
                      </div>
                    </div>
                    <span className="break-words">{stat.question_text}</span>
                  </div>

                  {stat.image_url && (
                    <div className="flex justify-center items-center my-4">
                      <div
                        className="relative w-full max-w-[250px] h-32 overflow-hidden rounded-lg border border-gray-200 cursor-pointer hover:opacity-90 transition-opacity"
                        onClick={() => setPreviewImage(stat.image_url || null)}
                      >
                        <Image
                          src={stat.image_url}
                          alt="Question image"
                          className="object-contain"
                          fill
                          sizes="(max-width: 768px) 100vw, 250px"
                        />
                      </div>
                    </div>
                  )}

                  {/* Correct Answer Display */}
                  <div className="mt-4 bg-green-50 p-3 rounded-lg border border-green-100">
                    <p className="text-xs text-gray-600 mb-2 flex items-center">
                      <CheckCircle className="w-3 h-3 mr-1 text-green-600" />
                      {t("questionStats.correctAnswer")}
                    </p>

                    {stat.answer_image_url && (
                      <div className="mb-2 flex justify-center">
                        <div
                          className="relative w-full max-w-[200px] h-28 overflow-hidden rounded-lg border border-gray-100 cursor-pointer hover:opacity-90 transition-opacity"
                          onClick={() =>
                            setPreviewImage(stat.answer_image_url || null)
                          }
                        >
                          <Image
                            src={stat.answer_image_url}
                            alt="Answer image"
                            className="object-contain"
                            fill
                            sizes="(max-width: 768px) 100vw, 200px"
                          />
                        </div>
                      </div>
                    )}

                    {stat.correct_answer && (
                      <p className="text-sm text-green-800 font-medium mb-3">
                        {stat.correct_answer}
                      </p>
                    )}
                  </div>

                  {/* Statistics */}
                  {stat.total_responses > 0 && (
                    <div className="mt-4">
                      <div className="flex items-center justify-between text-xs mb-2">
                        <span className="text-gray-600 font-medium">
                          {t("questionStats.accuracyLevel")}
                        </span>
                        <span className="font-bold text-gray-700">
                          {Math.round(
                            (stat.correct_responses / stat.total_responses) *
                              100
                          )}
                          %
                        </span>
                      </div>
                      <Progress
                        value={
                          (stat.correct_responses / stat.total_responses) * 100
                        }
                        className="w-full h-2"
                      />
                      <div className="flex justify-between text-xs text-gray-500 mt-1">
                        <span>
                          {stat.correct_responses} {t("questionStats.correct")}
                        </span>
                        <span>
                          {stat.total_responses - stat.correct_responses}{" "}
                          {t("questionStats.incorrect")}
                        </span>
                      </div>
                    </div>
                  )}

                  {stat.total_responses === 0 && (
                    <div className="mt-4 p-3 bg-gray-50 rounded-lg border border-gray-200">
                      <p className="text-xs text-gray-500 text-center">
                        {t("questionStats.noAnswersYet")}
                      </p>
                    </div>
                  )}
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

export default function QuestionStatsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <GamePageWithLoading
      animation="slide"
      customLoadingMessage="Loading question analytics..."
    >
      <QuestionStatsPageContent params={params} />
    </GamePageWithLoading>
  );
}

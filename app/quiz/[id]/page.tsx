"use client";

import React, { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import Image from "next/image";
import { motion } from "framer-motion";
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
import { Separator } from "@/components/ui/separator";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/lib/supabase";
import { useI18n } from "@/hooks/use-i18n";
import { useToast } from "@/hooks/use-toast";
import { formatTimeAgo } from "@/lib/utils";
import {
  ArrowLeft,
  Play,
  Edit,
  Heart,
  Share2,
  BookOpen,
  Clock,
  Globe,
  Lock,
  Users,
  Trophy,
  CheckCircle,
  Circle,
  Loader2,
  Copy,
  Check,
} from "lucide-react";
import BackButton from "@/components/back-button";
import { QuizPageWithLoading } from "@/components/ui/page-with-loading";

interface QuizData {
  id: string;
  title: string;
  description: string;
  category: string;
  language: string;
  is_public: boolean;
  image_url: string | null;
  created_at: string;
  updated_at: string;
  creator_id: string;
  questions: any[];
  creator: {
    id: string;
    username: string;
    email: string;
    avatar_url: string | null;
  };
  is_favorited?: boolean;
  favorite_count?: number;
  play_count?: number;
}

// Answer colors matching create page
const answerColors = [
  "#e74c3c", // Red
  "#3498db", // Blue
  "#2ecc71", // Green
  "#f1c40f", // Yellow
];

export default function QuizDetailPage() {
  const router = useRouter();
  const params = useParams();
  const quizId = params.id as string;
  const { user } = useAuth();
  const { t } = useI18n();
  const { toast } = useToast();

  const [quiz, setQuiz] = useState<QuizData | null>(null);
  const [loading, setLoading] = useState(true);
  const [isFavorited, setIsFavorited] = useState(false);
  const [favoriteCount, setFavoriteCount] = useState(0);
  const [isTogglingFavorite, setIsTogglingFavorite] = useState(false);
  const [copied, setCopied] = useState(false);

  // Fetch quiz data
  useEffect(() => {
    const fetchQuizData = async () => {
      try {
        setLoading(true);

        // Fetch quiz with creator info
        const { data: quizData, error: quizError } = await supabase
          .from("quizzes")
          .select(
            `
            *,
            creator:profiles!quizzes_creator_id_fkey (
              id,
              username,
              email,
              avatar_url
            )
          `
          )
          .eq("id", quizId)
          .single();

        if (quizError) throw quizError;

        if (!quizData) {
          toast({
            title: "Error",
            description: "Quiz not found",
            variant: "destructive",
          });
          router.push("/dashboard");
          return;
        }

        // Check if quiz is private and user is not the creator
        if (!quizData.is_public && quizData.creator_id !== user?.id) {
          toast({
            title: "Access Denied",
            description: "This quiz is private",
            variant: "destructive",
          });
          router.push("/dashboard");
          return;
        }

        // Fetch favorite status if user is logged in
        let favorited = false;
        if (user) {
          const { data: profileData } = await supabase
            .from("profiles")
            .select("id")
            .eq("auth_user_id", user.id)
            .single();

          if (profileData) {
            const { data: favoriteData } = await supabase
              .from("favorites")
              .select("id")
              .eq("user_id", profileData.id)
              .eq("quiz_id", quizId)
              .single();

            favorited = !!favoriteData;
          }
        }

        // Fetch favorite count
        const { count: favCount } = await supabase
          .from("favorites")
          .select("*", { count: "exact", head: true })
          .eq("quiz_id", quizId);

        // Fetch play count
        const { data: sessions } = await supabase
          .from("game_sessions")
          .select("participants")
          .eq("quiz_id", quizId)
          .not("started_at", "is", null);

        let playCount = 0;
        if (sessions) {
          sessions.forEach((session) => {
            const participants = session.participants || [];
            playCount += participants.length;
          });
        }

        setQuiz({
          ...quizData,
          is_favorited: favorited,
          favorite_count: favCount || 0,
          play_count: playCount,
        });
        setIsFavorited(favorited);
        setFavoriteCount(favCount || 0);
      } catch (error) {
        console.error("Error fetching quiz:", error);
        toast({
          title: "Error",
          description: "Failed to load quiz",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };

    if (quizId) {
      fetchQuizData();
    }
  }, [quizId, user, router, toast]);

  // Toggle favorite
  const handleToggleFavorite = async () => {
    if (!user) {
      toast({
        title: "Login Required",
        description: "Please login to favorite this quiz",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsTogglingFavorite(true);

      // Get user profile ID
      const { data: profileData } = await supabase
        .from("profiles")
        .select("id")
        .eq("auth_user_id", user.id)
        .single();

      if (!profileData) throw new Error("Profile not found");

      if (isFavorited) {
        // Remove favorite
        await supabase
          .from("favorites")
          .delete()
          .eq("user_id", profileData.id)
          .eq("quiz_id", quizId);

        setIsFavorited(false);
        setFavoriteCount((prev) => Math.max(0, prev - 1));
        toast({
          title: "Removed from favorites",
          description: "Quiz removed from your favorites",
        });
      } else {
        // Add favorite
        await supabase.from("favorites").insert({
          user_id: profileData.id,
          quiz_id: quizId,
        });

        setIsFavorited(true);
        setFavoriteCount((prev) => prev + 1);
        toast({
          title: "Added to favorites",
          description: "Quiz added to your favorites",
        });
      }
    } catch (error) {
      console.error("Error toggling favorite:", error);
      toast({
        title: "Error",
        description: "Failed to update favorite status",
        variant: "destructive",
      });
    } finally {
      setIsTogglingFavorite(false);
    }
  };

  // Copy quiz ID
  const handleCopyId = () => {
    navigator.clipboard.writeText(quizId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({
      title: "Copied!",
      description: "Quiz ID copied to clipboard",
    });
  };

  // Handle host quiz
  const handleHostQuiz = () => {
    router.push(`/host/${quizId}`);
  };

  // Handle edit quiz
  const handleEditQuiz = () => {
    router.push(`/edit/${quizId}`);
  };

  if (loading) {
    return (
      <QuizPageWithLoading>
        <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 flex items-center justify-center">
          <div className="text-center">
            <Loader2 className="w-12 h-12 animate-spin text-blue-600 mx-auto mb-4" />
            <p className="text-slate-600">Loading quiz...</p>
          </div>
        </div>
      </QuizPageWithLoading>
    );
  }

  if (!quiz) {
    return (
      <QuizPageWithLoading>
        <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 flex items-center justify-center">
          <div className="text-center">
            <p className="text-slate-600">Quiz not found</p>
            <Button onClick={() => router.push("/dashboard")} className="mt-4">
              Back to Dashboard
            </Button>
          </div>
        </div>
      </QuizPageWithLoading>
    );
  }

  const isCreator = user?.id && quiz.creator_id === user.id;
  const questionCount = quiz.questions?.length || 0;
  const totalPoints = quiz.questions?.reduce(
    (sum, q) => sum + (q.points || 0),
    0
  );

  return (
    <QuizPageWithLoading>
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100">
        {/* Header */}
        <header className="bg-white/80 backdrop-blur-sm border-b border-slate-200 sticky top-0 z-50">
          <div className="container mx-auto px-4 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <BackButton onClick={() => router.back()} />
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

              <h1 className="hidden sm:block text-xl font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-indigo-600 bg-clip-text text-transparent">
                Quiz Details
              </h1>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <div className="container mx-auto px-4 py-8">
          <div className="max-w-6xl mx-auto space-y-6">
            {/* Quiz Header Card */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <Card className="border-none shadow-xl bg-white/90 backdrop-blur-sm">
                <CardContent className="p-6">
                  <div className="flex flex-col md:flex-row gap-6">
                    {/* Quiz Image */}
                    {quiz.image_url && (
                      <div className="flex-shrink-0">
                        <div className="relative w-full md:w-48 h-48 rounded-xl overflow-hidden border-2 border-slate-200">
                          <Image
                            src={quiz.image_url}
                            alt={quiz.title}
                            fill
                            className="object-cover"
                          />
                        </div>
                      </div>
                    )}

                    {/* Quiz Info */}
                    <div className="flex-1 space-y-4">
                      {/* Title and Badges */}
                      <div>
                        <div className="flex items-start justify-between mb-2">
                          <h1 className="text-3xl font-bold text-slate-800">
                            {quiz.title}
                          </h1>
                          <div className="flex items-center gap-2">
                            {quiz.is_public ? (
                              <Badge className="bg-green-100 text-green-700 hover:bg-green-200">
                                <Globe className="w-3 h-3 mr-1" />
                                Public
                              </Badge>
                            ) : (
                              <Badge className="bg-orange-100 text-orange-700 hover:bg-orange-200">
                                <Lock className="w-3 h-3 mr-1" />
                                Private
                              </Badge>
                            )}
                          </div>
                        </div>
                        <p className="text-slate-600 text-lg">
                          {quiz.description}
                        </p>
                      </div>

                      {/* Stats */}
                      <div className="flex flex-wrap gap-4">
                        <div className="flex items-center gap-2 text-slate-600">
                          <BookOpen className="w-5 h-5 text-blue-600" />
                          <span className="font-medium">
                            {questionCount} Questions
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-slate-600">
                          <Trophy className="w-5 h-5 text-yellow-600" />
                          <span className="font-medium">
                            {totalPoints} Points
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-slate-600">
                          <Users className="w-5 h-5 text-purple-600" />
                          <span className="font-medium">
                            {quiz.play_count || 0} Plays
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-slate-600">
                          <Heart className="w-5 h-5 text-red-600" />
                          <span className="font-medium">
                            {favoriteCount} Favorites
                          </span>
                        </div>
                      </div>

                      {/* Category and Language */}
                      <div className="flex flex-wrap gap-2">
                        <Badge variant="outline" className="capitalize text-sm">
                          📂 {quiz.category}
                        </Badge>
                        <Badge variant="outline" className="uppercase text-sm">
                          🌐 {quiz.language}
                        </Badge>
                        <Badge variant="outline" className="text-sm">
                          <Clock className="w-3 h-3 mr-1" />
                          {formatTimeAgo(quiz.created_at)}
                        </Badge>
                      </div>

                      {/* Creator Info */}
                      <div className="flex items-center gap-3 pt-2 border-t border-slate-200">
                        <Avatar
                          className="w-10 h-10 cursor-pointer hover:ring-2 hover:ring-blue-400 transition-all"
                          onClick={() =>
                            router.push(`/profile/${quiz.creator.username}`)
                          }
                        >
                          <AvatarImage src={quiz.creator.avatar_url || ""} />
                          <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-600 text-white">
                            {quiz.creator.username?.charAt(0).toUpperCase() ||
                              "U"}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="text-sm text-slate-500">Created by</p>
                          <p
                            className="font-medium text-slate-800 hover:text-blue-600 cursor-pointer transition-colors"
                            onClick={() =>
                              router.push(`/profile/${quiz.creator.username}`)
                            }
                          >
                            {quiz.creator.username}
                          </p>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex flex-wrap gap-3 pt-4">
                        <Button
                          onClick={handleHostQuiz}
                          className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white shadow-lg"
                        >
                          <Play className="w-4 h-4 mr-2" />
                          Host Quiz
                        </Button>

                        {isCreator && (
                          <Button
                            onClick={handleEditQuiz}
                            variant="outline"
                            className="border-blue-500 text-blue-600 hover:bg-blue-50"
                          >
                            <Edit className="w-4 h-4 mr-2" />
                            Edit
                          </Button>
                        )}

                        <Button
                          onClick={handleToggleFavorite}
                          disabled={isTogglingFavorite}
                          variant="outline"
                          className={
                            isFavorited
                              ? "border-red-500 text-red-600 hover:bg-red-50"
                              : "border-slate-300 text-slate-600 hover:bg-slate-50"
                          }
                        >
                          <Heart
                            className={`w-4 h-4 mr-2 ${
                              isFavorited ? "fill-current" : ""
                            }`}
                          />
                          {isFavorited ? "Favorited" : "Favorite"}
                        </Button>

                        <Button
                          onClick={handleCopyId}
                          variant="outline"
                          className="border-slate-300 text-slate-600 hover:bg-slate-50"
                        >
                          {copied ? (
                            <>
                              <Check className="w-4 h-4 mr-2" />
                              Copied!
                            </>
                          ) : (
                            <>
                              <Copy className="w-4 h-4 mr-2" />
                              Copy ID
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            {/* Questions Preview */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
            >
              <Card className="border-none shadow-xl bg-white/90 backdrop-blur-sm">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BookOpen className="w-6 h-6 text-blue-600" />
                    Questions Preview
                  </CardTitle>
                  <CardDescription>
                    Preview of all {questionCount} questions in this quiz
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4 max-h-[600px] overflow-y-auto pr-2">
                    {quiz.questions &&
                    Array.isArray(quiz.questions) &&
                    quiz.questions.length > 0 ? (
                      quiz.questions.map((question: any, index: number) => (
                        <motion.div
                          key={index}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ duration: 0.3, delay: index * 0.05 }}
                          className="border-2 border-slate-200 rounded-xl p-4 bg-slate-50/50 hover:border-blue-300 transition-colors"
                        >
                          {/* Question Header */}
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex-1">
                              <div className="flex items-start gap-3">
                                <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 text-white flex items-center justify-center font-bold text-sm">
                                  {index + 1}
                                </div>
                                <div className="flex-1">
                                  <p className="font-medium text-slate-800 text-lg">
                                    {question.question_text ||
                                      question.question ||
                                      "[No question text]"}
                                  </p>
                                  {(question.image_url || question.image) && (
                                    <div className="mt-2 relative w-32 h-32 rounded-lg overflow-hidden border border-slate-300">
                                      <Image
                                        src={
                                          question.image_url || question.image
                                        }
                                        alt="Question image"
                                        fill
                                        className="object-cover"
                                      />
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                            <Badge
                              variant="outline"
                              className="flex-shrink-0 ml-3"
                            >
                              <Trophy className="w-3 h-3 mr-1" />
                              {question.points || 10} pts
                            </Badge>
                          </div>

                          {/* Answers */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3">
                            {question.answers && question.answers.length > 0 ? (
                              question.answers.map(
                                (answer: any, answerIndex: number) => {
                                  // Check if this answer is correct
                                  const isCorrect =
                                    answer.is_correct ||
                                    question.correct === answer.id ||
                                    question.correct === answerIndex.toString();

                                  return (
                                    <div
                                      key={answerIndex}
                                      className={`flex items-center gap-2 p-3 rounded-lg border-2 transition-all ${
                                        isCorrect
                                          ? "bg-green-50 border-green-300 shadow-sm"
                                          : "bg-white border-slate-200"
                                      }`}
                                    >
                                      <div
                                        className="w-6 h-6 rounded-full flex-shrink-0 flex items-center justify-center text-white text-xs font-bold"
                                        style={{
                                          backgroundColor:
                                            answerColors[answerIndex],
                                        }}
                                      >
                                        {String.fromCharCode(65 + answerIndex)}
                                      </div>
                                      {(answer.image_url || answer.image) && (
                                        <div className="w-8 h-8 rounded overflow-hidden border border-slate-300 flex-shrink-0">
                                          <Image
                                            src={
                                              answer.image_url || answer.image
                                            }
                                            alt="Answer image"
                                            width={32}
                                            height={32}
                                            className="object-cover w-full h-full"
                                          />
                                        </div>
                                      )}
                                      <span className="flex-1 text-sm text-slate-700">
                                        {answer.answer_text ||
                                          answer.answer ||
                                          "[No answer text]"}
                                      </span>
                                      {isCorrect && (
                                        <CheckCircle className="w-4 h-4 text-green-600 flex-shrink-0" />
                                      )}
                                    </div>
                                  );
                                }
                              )
                            ) : (
                              <div className="col-span-2 text-center py-4 text-slate-500 text-sm">
                                No answers available
                              </div>
                            )}
                          </div>
                        </motion.div>
                      ))
                    ) : (
                      <div className="text-center py-12 text-slate-500">
                        <BookOpen className="w-16 h-16 mx-auto mb-4 text-slate-300" />
                        <p>No questions available</p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </div>
        </div>
      </div>
    </QuizPageWithLoading>
  );
}

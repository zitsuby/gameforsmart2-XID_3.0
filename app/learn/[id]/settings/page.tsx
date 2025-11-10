"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/lib/supabase";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Settings,
  Clock,
  Target,
  Play,
  BookOpen,
} from "lucide-react";
import { use } from "react";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { GamePageWithLoading } from "@/components/ui/page-with-loading";
import { useI18n } from "@/hooks/use-i18n";
import BackButton from "@/components/back-button";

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
  created_at: string;
  started_at: string | null;
  ended_at: string | null;
}

function LearnSettingsPageContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const { user, loading } = useAuth();
  const router = useRouter();
  const { t } = useI18n();

  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [totalTimeMinutes, setTotalTimeMinutes] = useState<number>(10);
  const [questionLimit, setQuestionLimit] = useState<string>("all");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [profileId, setProfileId] = useState<string | null>(null);

  useEffect(() => {
    // Wait for auth to load, then check user
    const timer = setTimeout(() => {
      setAuthLoading(false);
      if (!user) {
        router.push("/auth/login");
        return;
      }
      fetchQuiz();
    }, 2000); // 2 second timeout for auth loading

    if (user) {
      clearTimeout(timer);
      setAuthLoading(false);

      // Get profile ID from auth user
      fetchProfileId();
      fetchQuiz();
    }

    return () => clearTimeout(timer);
  }, [user]);

  const fetchProfileId = async () => {
    if (!user) return;

    try {
      const { data: profile, error } = await supabase
        .from("profiles")
        .select("id")
        .eq("auth_user_id", user.id)
        .single();

      if (error) {
        console.error("Error fetching profile:", error);
        return;
      }

      if (profile) {
        console.log("✅ Profile ID loaded:", profile.id);
        setProfileId(profile.id);
      }
    } catch (error) {
      console.error("Error fetching profile:", error);
    }
  };

  const fetchQuiz = async () => {
    try {
      const quizId = resolvedParams.id;

      // Fetch quiz data with JSONB questions and profile info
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
          profiles:creator_id (
            username,
            avatar_url
          )
        `
        )
        .eq("id", quizId)
        .single();

      if (quizError) {
        console.error("Error fetching quiz:", quizError);
        toast.error(t("learnSettings.errors.quizNotFound"));
        router.push("/dashboard");
        return;
      }

      // Fix the profiles data structure and process JSONB questions
      const questionsArray = Array.isArray(quizData.questions)
        ? quizData.questions
        : [];

      const processedQuiz = {
        ...quizData,
        questions: questionsArray,
        profiles: Array.isArray(quizData.profiles)
          ? quizData.profiles[0] || { username: "", avatar_url: null }
          : quizData.profiles,
      };
      setQuiz(processedQuiz);

      // Set default question limit based on total questions
      if (questionsArray.length > 10) {
        setQuestionLimit("10");
      } else {
        setQuestionLimit("all");
      }

      setIsLoading(false);
    } catch (error) {
      console.error("Error:", error);
      toast.error(t("learnSettings.errors.loadingError"));
      setIsLoading(false);
    }
  };

  const shuffleArray = <T,>(array: T[], seed?: string): T[] => {
    const arr = [...array];
    let hash = 0;

    if (seed) {
      // Create hash from seed for consistent randomization
      for (let i = 0; i < seed.length; i++) {
        const char = seed.charCodeAt(i);
        hash = (hash << 5) - hash + char;
        hash = hash & hash; // Convert to 32bit integer
      }
    } else {
      hash = Math.floor(Math.random() * 1000000);
    }

    // Use seeded random to ensure consistent question order
    const seededRandom = (seed: number) => {
      const x = Math.sin(seed) * 10000;
      return x - Math.floor(x);
    };

    // Fisher-Yates shuffle with seeded random
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(seededRandom(hash + i) * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }

    return arr;
  };

  const saveSettingsAndProceed = async () => {
    if (!quiz || !user || !profileId) {
      console.error("❌ Missing quiz, user, or profile data:", {
        quiz: !!quiz,
        user: !!user,
        profileId: !!profileId,
      });
      toast.error(t("learnSettings.errors.incompleteData"));
      return;
    }

    // Validate totalTimeMinutes
    if (!totalTimeMinutes || totalTimeMinutes < 1 || totalTimeMinutes > 60) {
      console.error("❌ Invalid time value:", totalTimeMinutes);
      toast.error(t("learnSettings.errors.invalidTime"));
      return;
    }

    setIsSaving(true);
    try {
      console.log("💾 Creating learn session:", {
        totalTimeMinutes,
        questionLimit,
        quizId: quiz.id,
        userId: user.id,
      });

      // Get all questions from quiz
      const allQuestions = Array.isArray(quiz.questions) ? quiz.questions : [];
      const sessionSeed = `${user.id}-${quiz.id}-${Date.now()}`;

      // Shuffle questions array
      let shuffledQuestions = shuffleArray([...allQuestions], sessionSeed);

      // Apply question limit to shuffled questions
      if (questionLimit !== "all") {
        const limit = parseInt(questionLimit);
        if (!isNaN(limit) && limit > 0 && limit < shuffledQuestions.length) {
          shuffledQuestions = shuffledQuestions.slice(0, limit);
        }
      }

      console.log("🔀 Generated shuffled questions:", {
        original: allQuestions.length,
        shuffled: shuffledQuestions.length,
        seed: sessionSeed,
      });

      // Create new learn session with shuffled questions JSONB
      const insertData = {
        quiz_id: quiz.id,
        user_id: profileId, // Use profile ID (XID) instead of auth user ID (UUID)
        total_time_minutes: Number(totalTimeMinutes),
        question_limit: String(questionLimit),
        questions: shuffledQuestions, // Store complete questions as JSONB
        responses: { answers: [], point: 0 }, // Initialize with new structure
        status: "waiting",
      };

      console.log("📝 Insert data:", JSON.stringify(insertData, null, 2));

      const { data: newSession, error: sessionError } = await supabase
        .from("learn_sessions")
        .insert(insertData)
        .select()
        .single();

      console.log("📊 Response:", {
        hasData: !!newSession,
        hasError: !!sessionError,
        errorType: typeof sessionError,
        errorKeys: sessionError ? Object.keys(sessionError) : [],
        errorStringified: JSON.stringify(sessionError),
      });

      if (sessionError) {
        console.error("❌ Session creation error:", {
          error: sessionError,
          code: sessionError?.code,
          message: sessionError?.message,
          details: sessionError?.details,
          hint: sessionError?.hint,
        });

        // Provide more specific error message
        const errorMsg =
          sessionError?.message ||
          sessionError?.details ||
          sessionError?.hint ||
          "Unknown error creating learn session";
        throw new Error(errorMsg);
      }

      if (!newSession) {
        console.error("❌ No session data returned after creation");
        throw new Error("Gagal membuat sesi belajar");
      }

      console.log("✅ Learn session created successfully:", newSession.id);

      toast.success(t("learnSettings.success.sessionCreated"));
      router.push(`/learn/play/${newSession.id}`);
    } catch (error) {
      console.error("💥 Error saving settings:", error);

      // Better error reporting
      if (error && typeof error === "object") {
        if ("message" in error) {
          console.error("Error message:", error.message);
          toast.error(
            `${t("learnSettings.errors.saveFailed")}: ${error.message}`
          );
        } else if ("code" in error) {
          console.error("Error code:", error.code);
          toast.error(
            `${t("learnSettings.errors.databaseError")}: ${error.code}`
          );
        } else if ("details" in error) {
          console.error("Error details:", error.details);
          toast.error(
            `${t("learnSettings.errors.errorDetails")}: ${error.details}`
          );
        } else {
          console.error("Full error object:", JSON.stringify(error, null, 2));
          toast.error(t("learnSettings.errors.unknownError"));
        }
      } else {
        console.error("Unknown error type:", typeof error, error);
        toast.error(t("learnSettings.errors.saveSettings"));
      }
    } finally {
      setIsSaving(false);
    }
  };

  if (loading || isLoading || authLoading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto mb-4"></div>
          <p className="text-gray-600">
            {authLoading
              ? t("learnSettings.loading.authentication")
              : t("learnSettings.loading.settings")}
          </p>
        </div>
      </div>
    );
  }

  if (!quiz) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            {t("learnSettings.errors.quizNotFound")}
          </h2>
          <Button onClick={() => router.push("/dashboard")}>
            {t("learnSettings.actions.backToDashboard")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-100 via-blue-50 to-emerald-100">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.5 }}
          className="flex items-center gap-4 mb-8"
        >
          <BackButton onClick={() => router.push("/dashboard")} />
          <div>
            <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
              <BookOpen className="w-8 h-8 text-green-600" />
              {t("learnSettings.header.title")}
            </h1>
            <p className="text-gray-600 mt-1">
              {t("learnSettings.header.subtitle", { title: quiz.title })}
            </p>
          </div>
        </motion.div>

        <div className="max-w-4xl mx-auto">
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.2 }}
          >
            <Card className="bg-white/90 backdrop-blur-sm shadow-xl rounded-2xl border-0">
              <CardHeader className="pb-6">
                <CardTitle className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                  <Target className="w-6 h-6 text-green-600" />
                  {t("learnSettings.card.title")}
                </CardTitle>
                <p className="text-gray-600">
                  {t("learnSettings.card.description")}
                </p>
              </CardHeader>
              <CardContent className="space-y-8">
                <div className="flex flex-col sm:flex-row gap-4 w-full">
                  {/* Time Limit Settings */}
                  <motion.div
                    initial={{ x: -20, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    transition={{ duration: 0.5, delay: 0.3 }}
                    className="space-y-4 w-full"
                  >
                    <Label className="text-base font-semibold text-gray-800 flex items-center gap-2">
                      <Clock className="w-5 h-5 text-blue-600" />
                      {t("learnSettings.form.timeLimit")}
                    </Label>
                    <div className="flex gap-3 w-full">
                      <div className="relative flex-1">
                        <Input
                          type="number"
                          value={totalTimeMinutes}
                          onChange={(e) => {
                            const value = parseInt(e.target.value) || 0;
                            // Limit value between 1-60 minutes
                            if (value >= 1 && value <= 60) {
                              setTotalTimeMinutes(value);
                            } else if (value > 60) {
                              setTotalTimeMinutes(60);
                            } else if (value < 1 && e.target.value !== "") {
                              setTotalTimeMinutes(1);
                            }
                          }}
                          min="1"
                          max="60"
                          className="text-lg font-semibold bg-gray-50 border-2 border-gray-200 focus:border-green-500 rounded-xl pr-16"
                          placeholder="10"
                        />
                        <span className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-600 font-medium">
                          {t("learnSettings.form.minutes")}
                        </span>
                      </div>
                    </div>
                  </motion.div>

                  {/* Question Limit */}
                  <motion.div
                    initial={{ x: -20, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    transition={{ duration: 0.5, delay: 0.4 }}
                    className="space-y-4 w-full"
                  >
                    <Label className="text-base font-semibold text-gray-800 flex items-center gap-2">
                      📊 {t("learnSettings.form.questionLimit")}
                    </Label>
                    <Select
                      value={questionLimit}
                      onValueChange={setQuestionLimit}
                    >
                      <SelectTrigger className="flex bg-gray-50 border-2 border-gray-200 focus:border-green-500 rounded-xl w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {quiz.questions && quiz.questions.length > 0 && (
                          <>
                            {quiz.questions.length <= 5 ? (
                              <SelectItem value="all">
                                {t("learnSettings.form.allQuestions", {
                                  count: quiz.questions.length,
                                })}
                              </SelectItem>
                            ) : (
                              <>
                                {Array.from(
                                  {
                                    length: Math.floor(
                                      quiz.questions.length / 5
                                    ),
                                  },
                                  (_, i) => (i + 1) * 5
                                )
                                  .filter((num) => num < quiz.questions.length)
                                  .map((num) => (
                                    <SelectItem
                                      key={num}
                                      value={num.toString()}
                                    >
                                      {t("learnSettings.form.questionsCount", {
                                        count: num,
                                      })}
                                    </SelectItem>
                                  ))}
                                <SelectItem value="all">
                                  {t("learnSettings.form.allQuestions", {
                                    count: quiz.questions.length,
                                  })}
                                </SelectItem>
                              </>
                            )}
                          </>
                        )}
                      </SelectContent>
                    </Select>
                  </motion.div>
                </div>

                {/* Info Box */}
                <motion.div
                  initial={{ x: -20, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ duration: 0.5, delay: 0.5 }}
                  className="bg-green-50 border border-green-200 rounded-xl p-4"
                >
                  <h3 className="text-lg font-semibold text-green-800 mb-2">
                    ✨ {t("learnSettings.info.title")}
                  </h3>
                  <ul className="text-sm text-green-700 space-y-1">
                    <li>• {t("learnSettings.info.feature1")}</li>
                    <li>• {t("learnSettings.info.feature2")}</li>
                    <li>• {t("learnSettings.info.feature3")}</li>
                    <li>• {t("learnSettings.info.feature4")}</li>
                  </ul>
                </motion.div>

                {/* Action Buttons */}
                <motion.div
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.5, delay: 0.6 }}
                  className="pt-6 border-t border-gray-200"
                >
                  <div className="flex gap-4">
                    <Button
                      onClick={() => router.push("/dashboard")}
                      variant="outline"
                      className="flex-1 h-12 text-base font-semibold rounded-xl"
                    >
                      {t("learnSettings.actions.back")}
                    </Button>
                    <Button
                      onClick={saveSettingsAndProceed}
                      disabled={
                        isSaving ||
                        !profileId ||
                        !totalTimeMinutes ||
                        totalTimeMinutes < 1 ||
                        totalTimeMinutes > 60
                      }
                      className="flex-1 h-12 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white text-base font-semibold rounded-xl"
                    >
                      {isSaving ? (
                        <div className="flex items-center">
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                          {t("learnSettings.actions.starting")}
                        </div>
                      ) : (
                        <>
                          <Play className="w-5 h-5 mr-2" />
                          {t("learnSettings.actions.start")}
                        </>
                      )}
                    </Button>
                  </div>
                </motion.div>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    </div>
  );
}

export default function LearnSettingsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <GamePageWithLoading
      animation="slide"
      customLoadingMessage="Loading learning settings..."
    >
      <LearnSettingsPageContent params={params} />
    </GamePageWithLoading>
  );
}

"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/lib/supabase";
import { motion } from "framer-motion";
import { ArrowLeft, Settings, Clock, Target, Users, Play } from "lucide-react";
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
import { useApplicationData } from "@/hooks/use-application";
import BackButton from "@/components/back-button";

interface Quiz {
  id: string;
  title: string;
  description: string | null;
  is_public: boolean;
  creator_id: string;
  questions: Array<{
    id: string;
    question: string;
    points: number;
    type: string;
    correct: string;
    image?: string | null;
    answers: Array<{
      id: string;
      answer: string;
      image?: string | null;
    }>;
  }>;
  profiles: {
    username: string;
    avatar_url: string | null;
  };
}

interface GameSession {
  id: string;
  quiz_id: string;
  host_id: string;
  game_pin: string;
  status: string;
  created_at: string;
  started_at: string | null;
  ended_at: string | null;
  countdown_started_at: string | null;
  game_end_mode: "first_finish" | "wait_timer";
  allow_join_after_start: boolean;
  question_limit: string;
  total_time_minutes: number;
  application: string;
  quiz_detail?: {
    title: string;
    description: string | null;
    category: string;
    language: string;
    image: string | null;
    creator_username: string;
    creator_avatar: string | null;
  };
  participants: Array<{
    id: string;
    nickname: string;
    joined_at: string;
  }>;
}

function HostSettingsPageContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const { user, loading } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const { withApplication } = useApplicationData();

  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [gameSession, setGameSession] = useState<GameSession | null>(null);
  const [totalTimeMinutes, setTotalTimeMinutes] = useState<number>(5);
  const [gameEndMode, setGameEndMode] = useState<"first_finish" | "wait_timer">(
    "first_finish"
  );
  const [allowJoinAfterStart, setAllowJoinAfterStart] =
    useState<boolean>(false);
  const [questionLimit, setQuestionLimit] = useState<string>("5");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Helper function to get profile XID from auth UUID
  const getProfileIdFromAuthId = async (
    authUserId: string
  ): Promise<string | null> => {
    console.log(
      "🔥🔥🔥 getProfileIdFromAuthId FUNCTION CALLED WITH:",
      authUserId
    );
    const { data, error } = await supabase
      .from("profiles")
      .select("id")
      .eq("auth_user_id", authUserId)
      .single();

    console.log("🔍 getProfileIdFromAuthId result:", { data, error });

    if (error) {
      console.error("Error fetching profile ID:", error);
      return null;
    }

    const profileId = data?.id || null;
    console.log("🔍 Returning profileId:", profileId);
    return profileId;
  };

  const fetchQuizAndSession = useCallback(async () => {
    try {
      const quizId = resolvedParams.id;

      // Get user's profile XID first
      if (!user?.id) {
        console.error("No user ID available");
        return;
      }

      const profileId = await getProfileIdFromAuthId(user.id);
      console.log("🔍 fetchQuizAndSession profileId:", profileId);
      console.log("🔍 fetchQuizAndSession profileId type:", typeof profileId);
      console.log("🔍 fetchQuizAndSession user.id:", user.id);
      if (!profileId) {
        console.error("Could not find profile for user:", user.id);
        toast.error("Profile not found");
        router.push("/dashboard");
        return;
      }

      // Fetch quiz data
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
          profiles (
            username,
            avatar_url
          )
        `
        )
        .eq("id", quizId)
        .single();

      if (quizError) {
        console.error("Error fetching quiz:", quizError);
        toast.error(t("hostSettings.errors.quizNotFound"));
        router.push("/dashboard");
        return;
      }

      // Fix the profiles data structure
      const processedQuiz = {
        ...quizData,
        profiles: Array.isArray(quizData.profiles)
          ? quizData.profiles[0] || { username: "", avatar_url: null }
          : quizData.profiles,
      };
      // Check permission
      // Quiz private: hanya creator yang bisa host
      // Quiz public: semua user bisa host (tapi dengan session terpisah)
      const isCreator = processedQuiz.creator_id === profileId; // Compare XID with XID
      const isPublic = processedQuiz.is_public;

      if (!isPublic && !isCreator) {
        toast.error(
          "Anda tidak memiliki izin untuk meng-host kuis ini (quiz private)"
        );
        router.push("/dashboard");
        return;
      }

      setQuiz(processedQuiz);

      // Set default question limit to 5
      if (processedQuiz.questions.length >= 5) {
        setQuestionLimit("5");
      } else {
        // Jika total soal kurang dari 5, set sesuai total yang ada
        setQuestionLimit(processedQuiz.questions.length.toString());
      }

      // Check if there's an existing session from this user only
      // Setiap user bisa buat session sendiri (untuk quiz public)
      console.log("🔍 Checking existing session with profileId:", profileId);
      const { data: existingSession, error: sessionError } = await supabase
        .from("game_sessions")
        .select("*")
        .eq("quiz_id", quizId)
        .eq("host_id", profileId) // Use profile XID instead of auth UUID
        .eq("status", "waiting")
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      console.log("🔍 Existing session check result:", {
        existingSession,
        sessionError,
      });

      if (existingSession && !sessionError) {
        console.log("🔍 Found existing session, setting gameSession");
        setGameSession(existingSession);
        // Load existing settings
        setTotalTimeMinutes(existingSession.total_time_minutes || 5);
        setGameEndMode(existingSession.game_end_mode || "first_finish");
        setAllowJoinAfterStart(existingSession.allow_join_after_start || false);
        setQuestionLimit(existingSession.question_limit || "5");
      } else {
        console.log("🔍 No existing session found, will create new one");
      }

      setIsLoading(false);
    } catch (error) {
      console.error("Error:", error);
      toast.error(t("hostSettings.errors.loadingData"));
      setIsLoading(false);
    }
  }, [resolvedParams.id, user?.id, router, t]);

  useEffect(() => {
    // Don't redirect while auth is still loading
    if (loading) return;

    if (!user) {
      router.push("/dashboard");
      return;
    }
    fetchQuizAndSession();
  }, [user, loading, fetchQuizAndSession]);

  const saveSettingsAndProceedV2 = async () => {
    console.log("🚀🚀🚀 SAVEANDPROCEED FUNCTION CALLED 🚀🚀🚀");
    console.log("🔍 Initial state check:", {
      quiz: !!quiz,
      user: !!user,
      userId: user?.id,
      userIdType: typeof user?.id,
      userIdLength: user?.id?.length,
    });

    if (!quiz || !user) {
      console.error("❌ Missing quiz or user data:", {
        quiz: !!quiz,
        user: !!user,
      });
      toast.error(t("hostSettings.errors.incompleteData"));
      return;
    }

    console.log("🔥🔥🔥 USER DATA:", {
      userId: user.id,
      userEmail: user.email,
      userType: typeof user.id,
    });

    // Get user's profile XID
    console.log("🔥🔥🔥 ABOUT TO CALL getProfileIdFromAuthId WITH:", user.id);
    let profileId;
    try {
      profileId = await getProfileIdFromAuthId(user.id);
      console.log("🔥🔥🔥 getProfileIdFromAuthId RETURNED:", profileId);

      // TEMPORARY HARDCODE FOR TESTING
      if (user.id === "5c874efe-b0fe-4553-911a-264095ce94b7") {
        profileId = "01mdpvgg001000000gnn";
        console.log("🔥🔥🔥 HARDCODED profileId FOR TESTING:", profileId);
      }
    } catch (error) {
      console.error("🔥🔥🔥 ERROR in getProfileIdFromAuthId:", error);
      toast.error("Error fetching profile");
      return;
    }

    console.log("🔍 Debug profileId lookup:", {
      authUserId: user.id,
      profileId: profileId,
      profileIdType: typeof profileId,
      profileIdLength: profileId?.length,
    });
    if (!profileId) {
      console.error("Could not find profile for user:", user.id);
      toast.error("Profile not found");
      return;
    }

    // Validate totalTimeMinutes
    if (!totalTimeMinutes || totalTimeMinutes < 1) {
      console.error("❌ Invalid time value:", totalTimeMinutes);
      toast.error(t("hostSettings.errors.invalidTime"));
      return;
    }

    setIsSaving(true);
    try {
      // Test Supabase connection first
      console.log("🔄 Testing Supabase connection...");
      const { data: testData, error: testError } = await supabase
        .from("game_sessions")
        .select("id")
        .limit(1);

      if (testError) {
        console.error("❌ Supabase connection failed:", testError);
        throw new Error(`Database connection failed: ${testError.message}`);
      }

      console.log("✅ Supabase connection OK");

      const totalMinutes = totalTimeMinutes;

      console.log("💾 Saving settings:", {
        totalMinutes,
        gameEndMode,
        allowJoinAfterStart,
        questionLimit,
        hasExistingSession: !!gameSession,
        gameSessionId: gameSession?.id,
        quizId: quiz.id,
        userId: user.id,
        userEmail: user.email,
      });

      let sessionId = gameSession?.id;

      if (!gameSession) {
        console.log("🔥🔥🔥 NO EXISTING SESSION - CREATING NEW ONE");
        // Generate unique game PIN
        const gamePin = Math.floor(100000 + Math.random() * 900000).toString();

        // Check if PIN is unique
        const { data: existingPin } = await supabase
          .from("game_sessions")
          .select("id")
          .eq("game_pin", gamePin)
          .maybeSingle();

        const finalGamePin = existingPin
          ? Math.floor(100000 + Math.random() * 900000).toString()
          : gamePin;

        console.log("🎲 Generated game PIN:", finalGamePin);

        // Create quiz detail to preserve quiz info even after deletion
        const quizDetail = {
          title: quiz.title,
          description: quiz.description || null,
          category: (quiz as any).category || "general",
          language: (quiz as any).language || "id",
          image: (quiz as any).image_url || null,
          creator_username: quiz.profiles.username,
          creator_avatar: quiz.profiles.avatar_url,
        };

        console.log("📸 Quiz detail created:", quizDetail);

        // Create new game session first (without questions)
        const sessionData = withApplication({
          quiz_id: quiz.id,
          host_id: profileId, // Use profile XID instead of auth UUID
          game_pin: finalGamePin,
          status: "waiting" as const,
          game_end_mode: gameEndMode as "first_finish" | "wait_timer",
          allow_join_after_start: Boolean(allowJoinAfterStart),
          question_limit: String(questionLimit),
          total_time_minutes: Number(totalMinutes),
          current_questions: [], // Will be populated after session creation
          quiz_detail: quizDetail, // Save quiz info detail
        });

        console.log("📤 Inserting session data:", sessionData);
        console.log("🔍 host_id details:", {
          profileId: profileId,
          profileIdType: typeof profileId,
          profileIdLength: profileId?.length,
          isXID: profileId?.length === 20,
        });

        const { data: newSession, error: sessionError } = await supabase
          .from("game_sessions")
          .insert(sessionData)
          .select()
          .single();

        console.log("📊 Insert result:", { newSession, sessionError });

        if (sessionError) {
          console.error("❌ Session creation error:", sessionError);
          throw sessionError;
        }

        if (!newSession) {
          console.error("❌ No session data returned after creation");
          throw new Error("Failed to create game session");
        }

        console.log("✅ Session created successfully:", newSession.id);
        sessionId = newSession.id;

        // Now select questions for this session using the actual session ID
        console.log("🔄 Selecting questions for session...");
        const { data: selectedQuestions, error: questionsError } =
          await supabase.rpc("select_questions_for_session", {
            p_quiz_id: quiz.id,
            p_session_id: newSession.id,
            p_question_limit: questionLimit,
          });

        if (questionsError) {
          console.error("❌ Error selecting questions:", questionsError);
          throw new Error(
            `Failed to select questions: ${questionsError.message}`
          );
        }

        console.log(
          `✅ Selected ${selectedQuestions?.length || 0} questions for session`
        );

        // Update session with selected questions
        const { error: updateQuestionsError } = await supabase
          .from("game_sessions")
          .update({ current_questions: selectedQuestions || [] })
          .eq("id", newSession.id);

        if (updateQuestionsError) {
          console.error(
            "❌ Error updating session with questions:",
            updateQuestionsError
          );
          throw new Error(
            `Failed to update session with questions: ${updateQuestionsError.message}`
          );
        }

        console.log("✅ Session updated with selected questions");
      } else {
        // Update existing session - ensure correct types
        const updateData = {
          game_end_mode: gameEndMode as "first_finish" | "wait_timer",
          allow_join_after_start: Boolean(allowJoinAfterStart),
          question_limit: String(questionLimit),
          total_time_minutes: Number(totalMinutes),
        };

        console.log("📤 Updating session data:", updateData);

        const { data: updateResult, error: updateError } = await supabase
          .from("game_sessions")
          .update(updateData)
          .eq("id", gameSession.id)
          .select();

        console.log("📊 Update result:", { updateResult, updateError });

        if (updateError) {
          console.error("❌ Session update error:", updateError);
          throw updateError;
        }

        console.log("✅ Session updated successfully");

        // Check if question_limit has changed, if yes, re-select questions
        const existingQuestionLimit = gameSession.question_limit || "all";
        if (String(questionLimit) !== existingQuestionLimit) {
          console.log(
            `🔄 Question limit changed from ${existingQuestionLimit} to ${questionLimit}, re-selecting questions...`
          );

          // Re-select questions with new limit
          const { data: selectedQuestions, error: questionsError } =
            await supabase.rpc("select_questions_for_session", {
              p_quiz_id: quiz.id,
              p_session_id: gameSession.id,
              p_question_limit: questionLimit,
            });

          if (questionsError) {
            console.error("❌ Error re-selecting questions:", questionsError);
            throw new Error(
              `Failed to re-select questions: ${questionsError.message}`
            );
          }

          console.log(
            `✅ Re-selected ${
              selectedQuestions?.length || 0
            } questions for session`
          );

          // Update session with new selected questions
          const { error: updateQuestionsError } = await supabase
            .from("game_sessions")
            .update({ current_questions: selectedQuestions || [] })
            .eq("id", gameSession.id);

          if (updateQuestionsError) {
            console.error(
              "❌ Error updating session with new questions:",
              updateQuestionsError
            );
            throw new Error(
              `Failed to update session with new questions: ${updateQuestionsError.message}`
            );
          }

          console.log("✅ Session updated with newly selected questions");
        } else {
          console.log(
            "ℹ️ Question limit unchanged, keeping existing questions"
          );
        }
      }

      toast.success(t("hostSettings.success.settingsSaved"));
      router.push(`/host/${quiz.id}`);
    } catch (error) {
      console.error("💥 Error saving settings:", error);

      // Better error reporting
      if (error && typeof error === "object") {
        if ("message" in error) {
          console.error("Error message:", error.message);
          toast.error(
            t("hostSettings.errors.saveFailedMessage", {
              message: String(error.message),
            })
          );
        } else if ("code" in error) {
          console.error("Error code:", error.code);
          toast.error(
            t("hostSettings.errors.databaseError", { code: String(error.code) })
          );
        } else if ("details" in error) {
          console.error("Error details:", error.details);
          toast.error(
            t("hostSettings.errors.errorDetails", {
              details: String(error.details),
            })
          );
        } else {
          console.error("Full error object:", JSON.stringify(error, null, 2));
          toast.error(t("hostSettings.errors.unrecognizedError"));
        }
      } else {
        console.error("Unknown error type:", typeof error, error);
        toast.error(t("hostSettings.errors.saveFailed"));
      }

      // If error is empty object, show generic message
      if (error && Object.keys(error).length === 0) {
        console.error("Empty error object received");
        toast.error(t("hostSettings.errors.genericSaveError"));
      }
    } finally {
      setIsSaving(false);
    }
  };

  if (loading || isLoading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
          <p className="text-gray-600">{t("hostSettings.loading.message")}</p>
        </div>
      </div>
    );
  }

  if (!quiz) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            {t("hostSettings.errors.quizNotFound")}
          </h2>
          <Button onClick={() => router.push("/dashboard")}>
            {t("hostSettings.actions.backToDashboard")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-100 via-blue-50 to-indigo-100">
      <div className="container mx-auto px-4 py-4">
        {/* Header */}
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.5 }}
          className="flex items-center gap-4 mb-4"
        >
          <BackButton onClick={() => router.push("/dashboard")} />
          <div>
            <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
              <Settings className="w-8 h-8 text-purple-600" />
              {t("hostSettings.form.title")}
            </h1>
            <p className="text-gray-600 mt-1">
              {t("hostSettings.header.subtitle")} "{quiz.title}"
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
              <CardContent className="space-y-4 pt-6">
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
                      {t("hostSettings.form.timeLimit")}
                    </Label>
                    <Select
                      value={totalTimeMinutes.toString()}
                      onValueChange={(value) => setTotalTimeMinutes(parseInt(value))}
                    >
                      <SelectTrigger className="bg-gray-50 border-2 border-gray-200 focus:border-purple-500 rounded-xl">
                        <SelectValue placeholder={`5 ${t("hostSettings.form.minutes")}`} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="5">
                          5 {t("hostSettings.form.minutes")}
                        </SelectItem>
                        <SelectItem value="10">
                          10 {t("hostSettings.form.minutes")}
                        </SelectItem>
                        <SelectItem value="15">
                          15 {t("hostSettings.form.minutes")}
                        </SelectItem>
                        <SelectItem value="20">
                          20 {t("hostSettings.form.minutes")}
                        </SelectItem>
                        <SelectItem value="25">
                          25 {t("hostSettings.form.minutes")}
                        </SelectItem>
                        <SelectItem value="30">
                          30 {t("hostSettings.form.minutes")}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </motion.div>

                  {/* Question Limit */}
                  <motion.div
                    initial={{ x: -20, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    transition={{ duration: 0.5, delay: 0.4 }}
                    className="space-y-4 w-full"
                  >
                    <Label className="block text-base font-semibold text-gray-800">
                      📊 {t("hostSettings.form.numberOfQuestions")}
                    </Label>
                    <Select
                      value={questionLimit}
                      onValueChange={setQuestionLimit}
                    >
                      <SelectTrigger className="bg-gray-50 border-2 border-gray-200 focus:border-purple-500 rounded-xl">
                        <SelectValue placeholder={t("hostSettings.form.numQuestions", { count: 5 })} />
                      </SelectTrigger>
                      <SelectContent>
                        {quiz.questions && quiz.questions.length > 0 && (
                          <>
                            {/* Tampilkan opsi 5, 10, 20 jika tidak melebihi total */}
                            {[5, 10, 20]
                              .filter((num) => num <= quiz.questions.length)
                              .map((num) => (
                                <SelectItem key={num} value={num.toString()}>
                                  {t("hostSettings.form.numQuestions", {
                                    count: num,
                                  })}
                                </SelectItem>
                              ))}
                            
                            {/* Tampilkan total quiz jika tidak sama dengan 5, 10, atau 20 dan tidak lebih dari 20 */}
                            {![5, 10, 20].includes(quiz.questions.length) && 
                             quiz.questions.length <= 20 && (
                              <SelectItem value={quiz.questions.length.toString()}>
                                {t("hostSettings.form.numQuestions", {
                                  count: quiz.questions.length,
                                })}
                              </SelectItem>
                            )}
                          </>
                        )}
                      </SelectContent>
                    </Select>
                  </motion.div>
                </div>

                {/* Game End Mode */}
                <motion.div
                  initial={{ x: -20, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ duration: 0.5, delay: 0.5 }}
                  className="space-y-4"
                >
                  <Label className="block text-base font-semibold text-gray-800">
                    🎯 {t("hostSettings.form.gameEndMode")}
                  </Label>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <motion.div
                      whileHover={{ scale: 1.02 }}
                      className={`p-4 rounded-xl border-2 cursor-pointer transition-all duration-300 ${
                        gameEndMode === "first_finish"
                          ? "border-purple-500 bg-purple-50"
                          : "border-gray-200 bg-gray-50 hover:border-gray-300"
                      }`}
                      onClick={() => setGameEndMode("first_finish")}
                    >
                      <div className="flex items-center space-x-3">
                        <input
                          type="radio"
                          id="first_finish_mode"
                          name="gameEndMode"
                          checked={gameEndMode === "first_finish"}
                          onChange={() => setGameEndMode("first_finish")}
                          className="w-4 h-4 text-purple-600"
                          aria-label="First finish mode"
                        />
                        <div>
                          <div className="font-semibold text-gray-800">
                            🏆 {t("hostSettings.form.firstToFinish")}
                          </div>
                          <div className="text-sm text-gray-600">
                            {t("hostSettings.form.firstToFinishDesc")}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                    <motion.div
                      whileHover={{ scale: 1.02 }}
                      className={`p-4 rounded-xl border-2 cursor-pointer transition-all duration-300 ${
                        gameEndMode === "wait_timer"
                          ? "border-purple-500 bg-purple-50"
                          : "border-gray-200 bg-gray-50 hover:border-gray-300"
                      }`}
                      onClick={() => setGameEndMode("wait_timer")}
                    >
                      <div className="flex items-center space-x-3">
                        <input
                          type="radio"
                          id="wait_timer_mode"
                          name="gameEndMode"
                          checked={gameEndMode === "wait_timer"}
                          onChange={() => setGameEndMode("wait_timer")}
                          className="w-4 h-4 text-purple-600"
                          aria-label="Wait timer mode"
                        />
                        <div>
                          <div className="font-semibold text-gray-800">
                            ⏰ {t("hostSettings.form.waitForTimer")}
                          </div>
                          <div className="text-sm text-gray-600">
                            {t("hostSettings.form.waitForTimerDesc")}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  </div>
                </motion.div>

                {/* Allow Join After Start */}
                <motion.div
                  initial={{ x: -20, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ duration: 0.5, delay: 0.6 }}
                  className="space-y-4"
                >
                  <Label className="text-base font-semibold text-gray-800 flex items-center gap-2">
                    <Users className="w-5 h-5 text-green-600" />
                    {t("hostSettings.form.allowJoinAfterStart")}
                  </Label>
                  <motion.div
                    whileHover={{ scale: 1.02 }}
                    className="p-4 rounded-xl border-2 border-gray-200 bg-gray-50 cursor-pointer transition-all duration-300"
                    onClick={() => setAllowJoinAfterStart(!allowJoinAfterStart)}
                  >
                    <div className="flex items-center space-x-3">
                      <input
                        type="checkbox"
                        id="allowJoinAfterStart"
                        checked={allowJoinAfterStart}
                        onChange={(e) =>
                          setAllowJoinAfterStart(e.target.checked)
                        }
                        className="w-4 h-4 text-purple-600 border-gray-300 focus:ring-purple-500 rounded"
                        aria-label="Allow players to join after game starts"
                      />
                      <div className="flex-1">
                        <div className="font-semibold text-gray-800">
                          {t("hostSettings.form.allowJoinTitle")}
                        </div>
                        <div className="text-sm text-gray-600 mt-1">
                          {t("hostSettings.form.allowJoinDesc")}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                </motion.div>

                {/* Action Buttons */}
                <motion.div
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.5, delay: 0.7 }}
                  className="pt-6 border-t border-gray-200"
                >
                  <div className="flex flex-col-reverse sm:flex-row gap-4">
                    <Button
                      onClick={() => router.push("/dashboard")}
                      variant="outline"
                      className="flex-1 h-12 text-base font-semibold rounded-xl"
                    >
                      {t("hostSettings.actions.cancel")}
                    </Button>
                    <Button
                      onClick={saveSettingsAndProceedV2}
                      disabled={isSaving || !totalTimeMinutes || totalTimeMinutes < 1}
                      className="flex-1 h-12 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white text-base font-semibold rounded-xl"
                    >
                      {isSaving ? (
                        <div className="flex items-center">
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                          {t("hostSettings.actions.saving")}
                        </div>
                      ) : (
                        <>
                          <Play className="w-5 h-5 mr-2" />
                          {t("hostSettings.actions.continue")}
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

export default function HostSettingsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <GamePageWithLoading
      animation="slide"
      customLoadingMessage="Loading host settings..."
    >
      <HostSettingsPageContent params={params} />
    </GamePageWithLoading>
  );
}

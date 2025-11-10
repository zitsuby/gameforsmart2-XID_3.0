"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/lib/supabase";
// JSONB approach - no need for separate batch operations
import {
  ArrowLeft,
  ArrowRight,
  Plus,
  Trash2,
  Clock,
  Trophy,
  Slack,
  Info,
  Image as ImageIcon,
  Globe,
  Lock,
  Brain,
  Settings,
  ChevronLeft,
  ChevronRight,
  Upload,
  Eye,
  CheckCircle,
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import ImageUpload from "@/components/ui/image-upload";
import CompactImageUpload from "@/components/ui/compact-image-upload";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { useI18n } from "@/hooks/use-i18n";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Toggle } from "@/components/ui/toggle";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { QuizPageWithLoading } from "@/components/ui/page-with-loading";
import { motion, AnimatePresence } from "framer-motion";
import { generateId } from "@/lib/id-generator";
import BackButton from "@/components/back-button";

const getCategories = (t: (key: string) => string) => [
  {
    value: "general",
    label: "🌍 " + t("dashboard.categories.general") || "General",
  },
  {
    value: "science",
    label: "🔬 " + t("dashboard.categories.science") || "Science",
  },
  {
    value: "math",
    label: "📊 " + t("dashboard.categories.math") || "Mathematics",
  },
  {
    value: "history",
    label: "📚 " + t("dashboard.categories.history") || "History",
  },
  {
    value: "geography",
    label: "🗺️ " + t("dashboard.categories.geography") || "Geography",
  },
  {
    value: "language",
    label: "💬 " + t("dashboard.categories.language") || "Language",
  },
  {
    value: "technology",
    label: "💻 " + t("dashboard.categories.technology") || "Technology",
  },
  {
    value: "sports",
    label: "⚽ " + t("dashboard.categories.sports") || "Sports",
  },
  {
    value: "entertainment",
    label: "🎬 " + t("dashboard.categories.entertainment") || "Entertainment",
  },
  {
    value: "business",
    label: "💼 " + t("dashboard.categories.business") || "Business",
  },
];

const getLanguages = (t: (key: string) => string) => [
  { value: "id", label: t("dashboard.languages.indonesian") || "Indonesian" },
  { value: "en", label: t("dashboard.languages.english") || "English" },
];

interface Answer {
  id: string;
  text: string;
  color: string;
  image_url?: string | null;
}

interface Question {
  id: string;
  text: string;
  timeLimit: number;
  points: number;
  image_url?: string | null;
  answers: Answer[];
  correct: string; // Index of correct answer
}

interface Quiz {
  id: string;
  title: string;
  description: string | null;
  category: string;
  language: string;
  is_public: boolean;
  image_url: string | null;
  questions: Question[];
}

const answerColors = [
  "#e74c3c", // Red
  "#3498db", // Blue
  "#2ecc71", // Green
  "#f1c40f", // Yellow
];

function EditQuizPageContent({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const { user } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const { t } = useI18n();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingProgress, setSavingProgress] = useState("");
  const [deletedAnswerIds, setDeletedAnswerIds] = useState<string[]>([]);
  const [autoSaveTimeout, setAutoSaveTimeout] = useState<NodeJS.Timeout | null>(
    null
  );
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [currentStep, setCurrentStep] = useState(0);
  const [selectedQuestionIndex, setSelectedQuestionIndex] = useState(0);
  const [authLoading, setAuthLoading] = useState(true);

  // Wizard steps configuration
  const wizardSteps = [
    {
      id: "info",
      title: "Quiz Information",
      description: "Basic quiz details",
      icon: Info,
      completed:
        (quiz?.title?.trim().length || 0) > 0 &&
        (quiz?.description?.trim().length || 0) > 0,
    },
    {
      id: "questions",
      title: "Edit Questions",
      description: "Review and edit questions",
      icon: Brain,
      completed:
        (quiz?.questions?.length || 0) > 0 &&
        (quiz?.questions || []).some(
          (q) =>
            q.text.trim().length > 0 &&
            q.answers.some((a, index) => q.correct === index.toString())
        ),
    },
    {
      id: "preview",
      title: "Preview & Save",
      description: "Final review and save",
      icon: Trophy,
      completed: false,
    },
  ];

  // Add confirmation dialog state
  const [showDeleteQuestionConfirm, setShowDeleteQuestionConfirm] =
    useState(false);
  const [questionToDelete, setQuestionToDelete] = useState<string | null>(null);
  const [skipQuestionDeleteConfirmation, setSkipQuestionDeleteConfirmation] =
    useState(false);

  const [showDeleteAnswerConfirm, setShowDeleteAnswerConfirm] = useState(false);
  const [answerToDelete, setAnswerToDelete] = useState<{
    questionId: string;
    answerId: string;
  } | null>(null);
  const [skipAnswerDeleteConfirmation, setSkipAnswerDeleteConfirmation] =
    useState(false);

  // Save confirmation dialog state
  const [showSaveConfirm, setShowSaveConfirm] = useState(false);

  // Dynamic options based on translation
  const categories = getCategories(t);
  const languages = getLanguages(t);

  // Navigation functions
  const nextStep = () => {
    if (currentStep < wizardSteps.length - 1) {
      setCurrentStep(currentStep + 1);
    }
  };

  const prevStep = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const goToStep = (stepIndex: number) => {
    setCurrentStep(stepIndex);
  };

  // Step render functions
  const renderStepContent = () => {
    switch (currentStep) {
      case 0:
        return renderInfoStep();
      case 1:
        return renderQuestionsStep();
      case 2:
        return renderPreviewStep();
      default:
        return renderInfoStep();
    }
  };

  const renderInfoStep = () => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <Card className="border-none shadow-none bg-gradient-to-br from-white to-slate-50/50 backdrop-blur-sm">
        <CardHeader className="p-0 pb-4">
          <CardTitle className="text-xl text-slate-800 flex items-center space-x-2">
            <Settings className="w-6 h-6 text-blue-600" />
            <span>{t("editQuiz.info.title")}</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="flex flex-col md:flex-row gap-2 md:gap-6 w-full">
            <div className="flex flex-col gap-2 w-full md:w-[50%]">
              {/* title */}
              <div className="">
                <Label htmlFor="title" className="text-slate-700 font-medium">
                  {t("editQuiz.info.quizTitle")}
                </Label>
                <Input
                  id="title"
                  placeholder={t("editQuiz.info.titlePlaceholder")}
                  value={quiz?.title || ""}
                  onChange={(e) => updateQuiz("title", e.target.value)}
                  className="border-2 focus:border-blue-400 transition-colors"
                />
              </div>
              {/* description*/}
              <div>
                <Label
                  htmlFor="description"
                  className="text-slate-700 font-medium"
                >
                  {t("editQuiz.info.description")}
                </Label>
                <Textarea
                  id="description"
                  placeholder={t("editQuiz.info.descriptionPlaceholder")}
                  value={quiz?.description || ""}
                  onChange={(e) => updateQuiz("description", e.target.value)}
                  rows={2}
                  className="border-2 focus:border-blue-400 transition-colors resize-none"
                />
              </div>
              {/* category and language */}
              <div className="flex items-center gap-2">
                <div className="w-[50%]">
                  <Label
                    htmlFor="category"
                    className="text-slate-700 font-medium"
                  >
                    {t("editQuiz.info.category")}
                  </Label>
                  <Select
                    value={quiz?.category || "general"}
                    onValueChange={(value) => updateQuiz("category", value)}
                  >
                    <SelectTrigger className="border-2 focus:border-blue-400">
                      <SelectValue
                        placeholder={t("editQuiz.info.categorySelect")}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((category) => (
                        <SelectItem key={category.value} value={category.value}>
                          {category.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {/* language */}
                <div className="w-[50%]">
                  <Label
                    htmlFor="language"
                    className="text-slate-700 font-medium"
                  >
                    {t("editQuiz.info.language")}
                  </Label>
                  <Select
                    value={quiz?.language || "id"}
                    onValueChange={(value) => updateQuiz("language", value)}
                  >
                    <SelectTrigger className="border-2 focus:border-blue-400">
                      <SelectValue
                        placeholder={t("editQuiz.info.languageSelect")}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {languages.map((language) => (
                        <SelectItem key={language.value} value={language.value}>
                          {language.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2 w-full md:w-[50%]">
              {/* visibility */}
              <div>
                <div>
                  <Label className="text-slate-700 font-medium">
                    Visibility
                  </Label>
                  <div className="flex items-center justify-between px-4 py-2 bg-gradient-to-r from-slate-50 to-slate-100 rounded-xl border-2 border-slate-200">
                    <div className="flex items-center space-x-3">
                      {quiz?.is_public ? (
                        <Globe className="w-5 h-5 text-green-600" />
                      ) : (
                        <Lock className="w-5 h-5 text-slate-600" />
                      )}
                      <div>
                        <span className="text-sm font-semibold text-slate-800">
                          {quiz?.is_public
                            ? t("editQuiz.info.visibility.public")
                            : t("editQuiz.info.visibility.private")}
                        </span>
                      </div>
                    </div>
                    <Toggle
                      checked={quiz?.is_public || false}
                      onChange={(e) =>
                        updateQuiz("is_public", e.target.checked)
                      }
                      size="large"
                    />
                  </div>
                </div>
              </div>
              {/* images */}
              <div className="">
                <Label className="text-slate-700 font-medium">
                  {t("editQuiz.info.quizImage")}
                </Label>
                <ImageUpload
                  imageUrl={quiz?.image_url || null}
                  onImageChange={(url) => updateQuiz("image_url", url)}
                  label=""
                  className="w-full max-w-md"
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );

  const renderQuestionsStep = () => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <div className="flex flex-col gap-2 md:gap-0 sm:flex-row items-start sm:items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">
            {t("editQuiz.questions.title")}
          </h2>
          <p className="text-slate-600">{t("editQuiz.questions.subtitle")}</p>
        </div>
        <Button
          onClick={addQuestion}
          className="flex items-center sm:space-x-2 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 px-6 py-2.5 rounded-xl font-semibold"
          size="sm"
        >
          <Plus className="w-4 h-4 mr-2" />{" "}
          {t("editQuiz.questions.addQuestion")}
        </Button>
      </div>

      {quiz?.questions?.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-64 text-center">
          <div className="w-24 h-24 bg-gradient-to-r from-green-100 to-teal-100 rounded-full flex items-center justify-center mb-6">
            <Brain className="w-12 h-12 text-green-600" />
          </div>
          <h3 className="text-xl font-semibold text-slate-800 mb-2">
            {t("editQuiz.questions.noQuestions")}
          </h3>
          <p className="text-slate-500 mb-6 max-w-md">
            {t("editQuiz.questions.noQuestionsDesc")}
          </p>
          <Button
            onClick={addQuestion}
            className="bg-gradient-to-r from-green-500 to-teal-500 hover:from-green-600 hover:to-teal-600 text-white shadow-lg shadow-green-500/20 rounded-xl h-12 px-6"
          >
            <Plus className="w-4 h-4 mr-2" />{" "}
            {t("editQuiz.questions.addManualQuestion")}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col md:grid md:grid-cols-12 gap-6">
          {/* Question Navigation Sidebar */}
          <div className="md:col-span-3">
            <Card className="border border-slate-200 sticky top-4">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center space-x-2">
                  <Brain className="w-4 h-4 text-blue-600" />
                  <span>{t("editQuiz.navigator.title")}</span>
                </CardTitle>
                <p className="text-xs text-slate-500">
                  {t("editQuiz.navigator.subtitle")}
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto">
                  {quiz?.questions?.map((question, index) => {
                    const hasText = question.text.trim().length > 0;
                    const hasCorrectAnswer = question.answers.some(
                      (a, aIndex) => question.correct === aIndex.toString()
                    );
                    const isComplete = hasText && hasCorrectAnswer;

                    return (
                      <motion.button
                        key={index}
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => setSelectedQuestionIndex(index)}
                        className={cn(
                          "relative w-8 h-8 rounded-lg text-xs font-bold transition-all duration-200",
                          selectedQuestionIndex === index
                            ? "bg-gradient-to-r from-green-500 to-teal-500 text-white shadow-lg scale-105"
                            : isComplete
                            ? "bg-green-100 text-green-700 hover:bg-green-200"
                            : "bg-red-100 text-red-700 hover:bg-red-200"
                        )}
                      >
                        {index + 1}
                      </motion.button>
                    );
                  })}
                </div>

                {/* Progress Summary */}
                <div className="mt-4 pt-3 border-t border-slate-100">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-600">
                      {t("editQuiz.navigator.progress")}
                    </span>
                    <span className="font-medium text-slate-800">
                      {
                        (quiz?.questions || []).filter(
                          (q) =>
                            q.text.trim().length > 0 &&
                            q.answers.some(
                              (a, index) => q.correct === index.toString()
                            )
                        ).length
                      }{" "}
                      / {quiz?.questions?.length || 0}
                    </span>
                  </div>
                  <div className="mt-2 bg-slate-200 rounded-full h-2">
                    <div
                      className="bg-gradient-to-r from-green-500 to-teal-500 h-2 rounded-full transition-all duration-300"
                      style={{
                        width: `${
                          (quiz?.questions?.length || 0) > 0
                            ? ((quiz?.questions || []).filter(
                                (q) =>
                                  q.text.trim().length > 0 &&
                                  q.answers.some(
                                    (a, index) => q.correct === index.toString()
                                  )
                              ).length /
                                (quiz?.questions?.length || 1)) *
                              100
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Current Question Editor */}
          <div className="md:col-span-9">
            {quiz?.questions?.[selectedQuestionIndex] && (
              <motion.div
                key={selectedQuestionIndex}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3 }}
              >
                <Card className="border-2 border-green-200 shadow-lg">
                  <CardHeader className="bg-gradient-to-r from-green-500 to-teal-500 text-white rounded-t-lg py-4 px-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="w-fit px-2 py-1 bg-white text-green-600 rounded-lg flex items-center justify-center font-bold">
                          <span className="hidden sm:block">
                            {t("editQuiz.questions.questionNumber", {
                              number: selectedQuestionIndex + 1,
                            })}
                          </span>
                          <span className="block sm:hidden">
                            {selectedQuestionIndex + 1}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center space-x-3">
                        <div className="flex items-center space-x-2">
                          <Label className="text-white text-sm font-medium">
                            {t("editQuiz.questions.points")}
                          </Label>
                          <Input
                            type="number"
                            min="1"
                            max="10000"
                            value={
                              quiz.questions[selectedQuestionIndex]?.points ||
                              10
                            }
                            onChange={(e) =>
                              updateQuestion(
                                quiz.questions[selectedQuestionIndex]?.id,
                                "points",
                                parseInt(e.target.value) || 10
                              )
                            }
                            className="w-20 h-8 text-center text-sm font-semibold bg-white/90 border-white/20 text-slate-800"
                          />
                        </div>
                        <Button
                          onClick={() =>
                            removeQuestion(
                              quiz.questions[selectedQuestionIndex]?.id
                            )
                          }
                          variant="ghost"
                          size="sm"
                          className="text-white hover:bg-white/20 hover:text-white"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="p-6 space-y-6">
                    {/* Question Text and Image */}
                    <div>
                      <Label className="text-slate-700 font-medium">
                        {t("editQuiz.questions.questionText")}
                      </Label>
                      <div className="flex flex-col sm:flex-row items-center gap-4">
                        <div className="w-full sm:w-[70%]">
                          <Textarea
                            value={
                              quiz.questions[selectedQuestionIndex]?.text || ""
                            }
                            onChange={(e) =>
                              updateQuestion(
                                quiz.questions[selectedQuestionIndex]?.id,
                                "text",
                                e.target.value
                              )
                            }
                            placeholder={t(
                              "editQuiz.questions.questionTextPlaceholder"
                            )}
                            className="border-2 focus:border-green-400 transition-colors"
                            rows={2}
                          />
                        </div>
                        <div className="w-full sm:w-[30%]">
                          <CompactImageUpload
                            imageUrl={
                              quiz.questions[selectedQuestionIndex]
                                ?.image_url || null
                            }
                            onImageChange={(url) =>
                              updateQuestion(
                                quiz.questions[selectedQuestionIndex]?.id,
                                "image_url",
                                url
                              )
                            }
                            className="w-full"
                            cacheKey={`question_${quiz.questions[selectedQuestionIndex]?.id}`}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Answer Options */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label className="text-slate-700 font-medium">
                          {t("editQuiz.questions.answerChoices", {
                            count:
                              quiz.questions[selectedQuestionIndex]?.answers
                                .length || 0,
                          })}
                        </Label>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {quiz.questions[selectedQuestionIndex]?.answers.map(
                          (answer, aIndex) => (
                            <motion.div
                              key={answer.id}
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{
                                duration: 0.2,
                                delay: aIndex * 0.1,
                              }}
                              className={cn(
                                "relative rounded-lg border-2 p-4 transition-all duration-200",
                                quiz.questions[selectedQuestionIndex]
                                  .correct === answer.id
                                  ? "border-green-300 bg-green-50 shadow-sm"
                                  : "border-slate-200 bg-white hover:border-slate-300"
                              )}
                            >
                              {/* Answer Header */}
                              <div className="flex items-center justify-between mb-3">
                                <div className="flex items-center space-x-2">
                                  <div
                                    className="w-6 h-6 rounded-lg flex items-center justify-center text-white text-xs font-bold shadow-sm"
                                    style={{ backgroundColor: answer.color }}
                                  >
                                    {String.fromCharCode(65 + aIndex)}
                                  </div>
                                  <div className="flex items-center space-x-2">
                                    <input
                                      type="radio"
                                      id={`correct-${answer.id}`}
                                      name={`correct-${quiz.questions[selectedQuestionIndex]?.id}`}
                                      checked={
                                        quiz.questions[selectedQuestionIndex]
                                          .correct === answer.id
                                      }
                                      onChange={() =>
                                        setCorrectAnswer(
                                          quiz.questions[selectedQuestionIndex]
                                            ?.id,
                                          answer.id
                                        )
                                      }
                                      className="text-green-600 focus:ring-green-500 w-3 h-3"
                                      aria-label={`Mark answer ${String.fromCharCode(
                                        65 + aIndex
                                      )} as correct`}
                                    />
                                    <Label
                                      htmlFor={`correct-${answer.id}`}
                                      className="text-xs font-medium text-slate-600 cursor-pointer"
                                    >
                                      {t("editQuiz.questions.correct")}
                                    </Label>
                                  </div>
                                </div>

                                {/* Add Image Button */}
                                <button
                                  type="button"
                                  title="Add image to answer"
                                  aria-label="Add image to answer"
                                  onClick={() => {
                                    // Trigger file input
                                    const input =
                                      document.createElement("input");
                                    input.type = "file";
                                    input.accept = "image/*";
                                    input.onchange = async (e) => {
                                      const file = (
                                        e.target as HTMLInputElement
                                      ).files?.[0];
                                      if (file) {
                                        try {
                                          const { uploadImage } = await import(
                                            "@/lib/upload-image"
                                          );
                                          const imageUrl = await uploadImage(
                                            file
                                          );
                                          updateAnswer(
                                            quiz.questions[
                                              selectedQuestionIndex
                                            ]?.id,
                                            answer.id,
                                            "image_url",
                                            imageUrl
                                          );
                                        } catch (error) {
                                          console.error(
                                            "Error uploading image:",
                                            error
                                          );
                                        }
                                      }
                                    };
                                    input.click();
                                  }}
                                  className="flex items-center space-x-1 px-2 py-1 text-xs text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded transition-colors"
                                >
                                  <Plus className="w-3 h-3" />
                                  <ImageIcon className="w-3 h-3" />
                                </button>
                              </div>

                              {/* Answer Text */}
                              <Input
                                value={answer.text}
                                onChange={(e) =>
                                  updateAnswer(
                                    quiz.questions[selectedQuestionIndex]?.id,
                                    answer.id,
                                    "text",
                                    e.target.value
                                  )
                                }
                                placeholder={t(
                                  "editQuiz.questions.answerPlaceholder",
                                  { letter: String.fromCharCode(65 + aIndex) }
                                )}
                                className="border-slate-300 focus:border-green-500 focus:ring-green-500 hover:border-green-300 rounded-lg h-9 text-xs transition-all duration-200"
                              />

                              {/* Answer Image Display */}
                              {answer.image_url && (
                                <div className="mt-2 relative">
                                  <div className="relative w-full h-20 rounded border border-slate-200 overflow-hidden bg-slate-50">
                                    <img
                                      src={answer.image_url}
                                      alt={`Answer ${String.fromCharCode(
                                        65 + aIndex
                                      )} image`}
                                      className="w-full h-full object-cover"
                                    />
                                    {/* Remove Image Button */}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateAnswer(
                                          quiz.questions[selectedQuestionIndex]
                                            ?.id,
                                          answer.id,
                                          "image_url",
                                          null
                                        )
                                      }
                                      className="absolute top-1 right-1 w-5 h-5 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center text-xs transition-colors"
                                    >
                                      ×
                                    </button>
                                  </div>
                                </div>
                              )}
                            </motion.div>
                          )
                        )}
                      </div>
                    </div>

                    {/* Question Navigation */}
                    <div className="flex items-center justify-between pt-4 border-t border-slate-200">
                      <Button
                        onClick={() =>
                          setSelectedQuestionIndex(
                            Math.max(0, selectedQuestionIndex - 1)
                          )
                        }
                        disabled={selectedQuestionIndex === 0}
                        variant="outline"
                        className="flex items-center  border-blue-500 text-blue-600 hover:bg-blue-50 hover:border-blue-600 shadow-md hover:shadow-lg transition-all duration-300 rounded-xl px-4 py-2.5 font-semibold"
                        >
                        <ChevronLeft className="w-4 h-4" />
                        <span className="hidden sm:block">
                          {t("editQuiz.questions.previous")}
                        </span>
                      </Button>

                      <div className="text-sm text-slate-500">
                        {t("editQuiz.questions.questionCounter", {
                          current: selectedQuestionIndex + 1,
                          total: quiz.questions.length,
                        })}
                      </div>

                      <Button
                        onClick={() =>
                          setSelectedQuestionIndex(
                            Math.min(
                              (quiz.questions.length || 1) - 1,
                              selectedQuestionIndex + 1
                            )
                          )
                        }
                        disabled={
                          selectedQuestionIndex ===
                          (quiz.questions.length || 1) - 1
                        }
                        className="flex items-center sm:space-x-2 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 px-6 py-2.5 rounded-xl font-semibold"
                      >
                        <span className="hidden sm:block">
                          {t("editQuiz.questions.next")}
                        </span>
                        <ChevronRight className="w-4 h-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )}
          </div>
        </div>
      )}
    </motion.div>
  );

  const renderPreviewStep = () => {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-6"
      >
        <div className="flex flex-col sm:flex-row gap-2 sm:gap-0 items-start sm:items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-slate-800">
              {t("editQuiz.preview.title")}
            </h2>
            <p className="text-slate-600">{t("editQuiz.preview.subtitle")}</p>
          </div>

          {/* Export Button */}
          <div className="flex items-center gap-2">
            <Button
              onClick={async () => {
                try {
                  const { exportQuestionsToExcel } = await import(
                    "@/lib/excel-utils"
                  );
                  const quizData = {
                    title: quiz?.title || t("editQuiz.messages.exportedQuiz"),
                    description: quiz?.description || "",
                    category: quiz?.category || "general",
                    language: quiz?.language || "id",
                    questions:
                      quiz?.questions?.map((q) => ({
                        id: q.id,
                        question_text: q.text,
                        time_limit: q.timeLimit,
                        points: q.points,
                        image_url: q.image_url || null,
                        answers: q.answers.map((a, index) => ({
                          id: a.id,
                          answer_text: a.text,
                          is_correct: q.correct === a.id,
                          color: a.color,
                          order_index: index,
                          image_url: a.image_url || null,
                        })),
                      })) || [],
                  };
                  await exportQuestionsToExcel(quizData);
                  toast({
                    title: t("common.success"),
                    description: t("editQuiz.messages.questionsExported", {
                      count: quiz?.questions?.length || 0,
                    }),
                    variant: "default",
                  });
                } catch (error) {
                  console.error("Export error:", error);
                  toast({
                    title: t("common.error"),
                    description: t("editQuiz.messages.failedExportQuestions"),
                    variant: "destructive",
                  });
                }
              }}
              disabled={(quiz?.questions?.length || 0) === 0}
              size="sm"
              className="flex items-center bg-green-500 hover:bg-green-600"
            >
              <Upload className="w-4 h-4" />
              <span>Export</span>
            </Button>
          </div>
        </div>

        <Card className="border border-slate-200">
          <CardHeader>
            <div className="flex flex-col md:flex-row  items-start gap-2 sm:gap-4">
              {quiz?.image_url && (
                <div className="flex-shrink-0 w-20 h-20 rounded-lg overflow-hidden border border-slate-200">
                  <Image
                    src={quiz.image_url}
                    alt="Quiz image"
                    width={80}
                    height={80}
                    className="object-cover w-full h-full"
                  />
                </div>
              )}
              <div className="flex-1">
                <CardTitle className="flex items-center justify-between">
                  {quiz?.title}
                </CardTitle>
                <p className="text-slate-600 mt-2">{quiz?.description}</p>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
              <div className="bg-blue-50 rounded-lg p-3">
                <div className="text-xl font-bold text-blue-600">
                  {quiz?.questions?.length || 0}
                </div>
                <div className="text-xs text-slate-500">
                  {t("editQuiz.preview.questions")}
                </div>
              </div>
              <div className="bg-green-50 rounded-lg p-3">
                <div className="text-xl font-bold text-green-600 capitalize">
                  {quiz?.category || "general"}
                </div>
                <div className="text-xs text-slate-500">
                  {t("editQuiz.preview.category")}
                </div>
              </div>
              <div className="bg-purple-50 rounded-lg p-3">
                <div className="text-xl font-bold text-purple-600">
                  {quiz?.language?.toUpperCase() || "ID"}
                </div>
                <div className="text-xs text-slate-500">
                  {t("editQuiz.preview.language")}
                </div>
              </div>
              <div className="bg-orange-50 rounded-lg p-3">
                <div className="text-xl font-bold text-orange-600">
                  {quiz?.is_public
                    ? t("editQuiz.preview.public")
                    : t("editQuiz.preview.private")}
                </div>
                <div className="text-xs text-slate-500">
                  {t("editQuiz.preview.visibility")}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Questions Preview */}
        <Card className="border border-slate-200">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Eye className="w-5 h-5 text-blue-600" />
              <span>{t("editQuiz.preview.questionsPreview")}</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="max-h-96 overflow-y-auto space-y-4">
              {(quiz?.questions?.length || 0) > 0 ? (
                quiz?.questions?.map((question, index) => (
                  <div
                    key={question.id}
                    className="border border-slate-200 rounded-lg p-4 bg-slate-50/50"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <div className="flex items-start space-x-3">
                          <div className="font-medium text-slate-800 flex-1">
                            {index + 1}. {question.text}
                            {question.image_url && (
                              <div className="flex-shrink-0 w-12 h-12 rounded overflow-hidden border border-slate-300 mt-2">
                                <Image
                                  src={question.image_url}
                                  alt="Question image"
                                  width={48}
                                  height={48}
                                  className="object-cover w-full h-full"
                                />
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2 text-xs text-slate-500 flex-shrink-0 ml-3">
                        <span>{question.points}pts</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {question.answers.map((answer, answerIndex) => (
                        <div
                          key={answer.id}
                          className={cn(
                            "flex items-center space-x-2 p-2 rounded text-sm",
                            question.correct === answer.id
                              ? "bg-green-100 text-green-800 border border-green-200"
                              : "bg-white text-slate-700 border border-slate-200"
                          )}
                        >
                          <div
                            className="w-5 h-5 rounded-full flex-shrink-0 flex items-center justify-center text-white text-xs font-bold"
                            style={{ backgroundColor: answer.color }}
                          >
                            {String.fromCharCode(65 + answerIndex)}
                          </div>
                          {answer.image_url && (
                            <div className="w-6 h-6 rounded overflow-hidden border border-slate-300 flex-shrink-0">
                              <Image
                                src={answer.image_url}
                                alt="Answer image"
                                width={24}
                                height={24}
                                className="object-cover w-full h-full"
                              />
                            </div>
                          )}
                          <span className="flex-1">{answer.text}</span>
                          {question.correct === answer.id && (
                            <CheckCircle className="w-3 h-3 text-green-600 flex-shrink-0" />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-slate-500">
                  <Eye className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                  <p>{t("editQuiz.preview.noQuestionsPreview")}</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </motion.div>
    );
  };

  useEffect(() => {
    console.log("Effect triggered:", {
      user: !!user,
      userId: user?.id,
      quizId: resolvedParams.id,
      paramType: typeof resolvedParams.id,
    });

    if (user && user.id && resolvedParams.id) {
      console.log("User and quiz ID available, fetching quiz...");
      fetchQuiz();
    } else {
      console.log("Missing requirements:", {
        user: !!user,
        userId: user?.id,
        quizId: resolvedParams.id,
      });
    }
  }, [user, resolvedParams.id]);

  useEffect(() => {
    if (!user) {
      // Set timeout to prevent immediate redirect on browser refresh
      const timeout = setTimeout(() => {
        if (!user) {
          router.push("/");
        }
      }, 2000); // Wait 2 seconds for auth context to load

      return () => clearTimeout(timeout);
    } else {
      setAuthLoading(false);
    }
  }, [user, router]);

  // Cleanup auto-save timeout on unmount
  useEffect(() => {
    return () => {
      if (autoSaveTimeout) {
        clearTimeout(autoSaveTimeout);
      }
    };
  }, [autoSaveTimeout]);

  const fetchQuiz = async () => {
    if (!user) {
      console.error("User not available for fetchQuiz");
      return;
    }

    if (!resolvedParams.id) {
      console.error("Quiz ID not available");
      throw new Error("Invalid quiz ID");
    }

    try {
      console.log(
        "Fetching quiz with ID:",
        resolvedParams.id,
        "for user:",
        user.id
      );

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
        throw new Error("Profile not found");
      }

      // First, check if the quiz exists and user has access
      const { data: quizCheck, error: checkError } = await supabase
        .from("quizzes")
        .select("id, creator_id, title")
        .eq("id", resolvedParams.id)
        .single();

      console.log("Quiz check result:", { quizCheck, checkError });

      if (checkError) {
        console.error("Quiz check error:", checkError);
        if (checkError.code === "PGRST116") {
          throw new Error("Quiz not found");
        }
        throw checkError;
      }

      // Compare XID with XID
      if (quizCheck.creator_id !== profileData.id) {
        throw new Error("You don't have access to edit this quiz");
      }

      // Now fetch the full quiz data with JSONB questions
      const { data: quizData, error: quizError } = await supabase
        .from("quizzes")
        .select(
          `
          id,
          title,
          description,
          category,
          language,
          is_public,
          image_url,
          questions
        `
        )
        .eq("id", resolvedParams.id)
        .single();

      console.log("Full quiz data:", { quizData, quizError });

      if (quizError) {
        console.error("Supabase query error:", quizError);
        throw quizError;
      }

      if (!quizData) {
        console.error("No quiz data found");
        throw new Error("Quiz not found");
      }

      console.log("Quiz data fetched successfully:", quizData);

      // Transform data with proper null checks
      console.log("Starting data transformation...");

      // Ensure questions is an array
      const questionsArray = Array.isArray(quizData.questions)
        ? quizData.questions
        : [];
      console.log("Questions array length:", questionsArray.length);

      const transformedQuiz: Quiz = {
        id: quizData.id,
        title: quizData.title || "",
        description: quizData.description || "",
        category: quizData.category || "general",
        language: quizData.language || "id",
        is_public: quizData.is_public || false,
        image_url: quizData.image_url || null,
        questions: questionsArray
          .sort((a, b) => (a?.order_index || 0) - (b?.order_index || 0))
          .map((q, qIndex) => {
            console.log(`Processing question ${qIndex + 1}:`, q?.id);

            // Ensure answers is an array
            const answersArray = Array.isArray(q?.answers) ? q.answers : [];
            console.log(
              `Question ${qIndex + 1} answers length:`,
              answersArray.length
            );

            return {
              id: q?.id || `temp_q_${qIndex}`,
              text: q?.question || q?.question_text || "",
              timeLimit: q?.time_limit || 30,
              points: q?.points || 10,
              image_url: q?.image || q?.image_url || null,
              answers: answersArray
                .sort(
                  (a: any, b: any) =>
                    (a?.order_index || 0) - (b?.order_index || 0)
                )
                .map((a: any, aIndex: number) => {
                  console.log(
                    `Processing answer ${aIndex + 1} for question ${
                      qIndex + 1
                    }:`,
                    a?.id
                  );
                  return {
                    id: aIndex.toString(), // Use index as ID for consistency
                    text: a?.answer || a?.answer_text || "",
                    color:
                      a?.color || answerColors[aIndex % answerColors.length],
                    image_url: a?.image || a?.image_url || null,
                  };
                }),
              correct: (() => {
                // Find correct answer index from the original data
                if (q?.correct !== undefined) {
                  // If using optimized structure, correct is already an index
                  return q.correct.toString();
                } else {
                  // Fallback for old structure
                  const correctIndex =
                    answersArray.findIndex((a: any) => a?.is_correct) || 0;
                  return correctIndex.toString();
                }
              })(),
            };
          }),
      };

      console.log(
        "Data transformation completed. Final quiz:",
        transformedQuiz
      );

      setQuiz(transformedQuiz);
    } catch (error: any) {
      console.error("Error fetching quiz:", error);
      console.error("Error details:", {
        message: error?.message,
        code: error?.code,
        details: error?.details,
        hint: error?.hint,
        stack: error?.stack,
      });

      let errorMessage = "Failed to load quiz. Please try again.";

      if (error?.code === "PGRST116") {
        errorMessage = "Quiz not found.";
      } else if (error?.code === "42501") {
        errorMessage = "You don't have access to edit this quiz.";
      } else if (error?.message === "Quiz not found") {
        errorMessage = "Quiz not found.";
      } else if (error?.message === "You don't have access to edit this quiz") {
        errorMessage = error.message;
      } else if (error?.message) {
        errorMessage = error.message;
      } else if (typeof error === "object" && Object.keys(error).length === 0) {
        errorMessage =
          "An unknown error occurred. Please try again or contact support.";
      }

      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
      router.push("/dashboard");
    } finally {
      setLoading(false);
    }
  };

  const updateQuiz = (field: string, value: any) => {
    if (!quiz) return;

    console.log(`updateQuiz called: ${field} =`, value);
    setQuiz({ ...quiz, [field]: value });

    // Auto-save immediately for images (including deletion), otherwise use debounced save
    if (field === "image_url") {
      if (value === null) {
        // Image deletion - auto-save immediately
        console.log("Quiz image deletion - triggering auto-save...");
        setTimeout(() => autoSaveQuizInfo(), 100);
      } else if (value && !value.startsWith("data:")) {
        // Image upload - auto-save immediately
        console.log("Quiz image upload - triggering auto-save...");
        setTimeout(() => autoSaveQuizInfo(), 100);
      }
      // For data URLs (preview), don't auto-save yet
    } else {
      // Trigger debounced auto-save for basic quiz info
      if (autoSaveTimeout) {
        clearTimeout(autoSaveTimeout);
      }

      const timeout = setTimeout(() => {
        console.log("Auto-saving quiz basic info...");
        autoSaveQuizInfo();
      }, 2000); // Auto-save after 2 seconds of no changes

      setAutoSaveTimeout(timeout);
    }
  };

  const autoSaveQuizInfo = async () => {
    if (!quiz || !user || saving) return;

    try {
      console.log("Auto-saving quiz basic info...", {
        title: quiz.title,
        image_url: quiz.image_url,
        quiz_id: quiz.id,
      });

      const { error } = await supabase
        .from("quizzes")
        .update({
          title: quiz.title,
          description: quiz.description,
          category: quiz.category,
          language: quiz.language,
          is_public: quiz.is_public,
          image_url: quiz.image_url,
          updated_at: new Date().toISOString(),
        })
        .eq("id", quiz.id);

      if (error) {
        console.error("Auto-save error:", error);
      } else {
        console.log("Quiz basic info auto-saved successfully", {
          image_url: quiz.image_url,
        });
      }
    } catch (error) {
      console.error("Auto-save failed:", error);
    }
  };

  const autoSaveQuestionImage = async (
    questionId: string,
    imageUrl: string | null
  ) => {
    if (!quiz || !user || saving) return;

    // Skip auto-save for new questions (they will be saved on final save)
    if (questionId.startsWith("new_")) {
      console.log(
        "Skipping auto-save for new question, will save on final save"
      );
      return;
    }

    try {
      console.log("Auto-saving question image for ID:", questionId);

      // First check if the question exists
      const { data: existingQuestion, error: checkError } = await supabase
        .from("questions")
        .select("id")
        .eq("id", questionId)
        .single();

      if (checkError || !existingQuestion) {
        console.log("Question not found in database, skipping auto-save");
        return;
      }

      const { error } = await supabase
        .from("questions")
        .update({
          image_url: imageUrl,
        })
        .eq("id", questionId);

      if (error) {
        console.error("Auto-save question image error:", error);
        console.error("Error details:", JSON.stringify(error, null, 2));
      } else {
        console.log("Question image auto-saved successfully");
      }
    } catch (error) {
      console.error("Auto-save question image failed:", error);
    }
  };

  const autoSaveAnswerImage = async (
    answerId: string,
    imageUrl: string | null
  ) => {
    if (!quiz || !user || saving) return;

    // Skip auto-save for new answers (they will be saved on final save)
    if (answerId.startsWith("new_")) {
      console.log("Skipping auto-save for new answer, will save on final save");
      return;
    }

    try {
      console.log("Auto-saving answer image for ID:", answerId);

      // First check if the answer exists
      const { data: existingAnswer, error: checkError } = await supabase
        .from("answers")
        .select("id")
        .eq("id", answerId)
        .single();

      if (checkError || !existingAnswer) {
        console.log("Answer not found in database, skipping auto-save");
        return;
      }

      const { error } = await supabase
        .from("answers")
        .update({
          image_url: imageUrl,
        })
        .eq("id", answerId);

      if (error) {
        console.error("Auto-save answer image error:", error);
        console.error("Error details:", JSON.stringify(error, null, 2));
      } else {
        console.log("Answer image auto-saved successfully");
      }
    } catch (error) {
      console.error("Auto-save answer image failed:", error);
    }
  };

  const updateQuestion = (questionId: string, field: string, value: any) => {
    if (!quiz) return;
    setQuiz({
      ...quiz,
      questions: quiz.questions.map((q) =>
        q.id === questionId ? { ...q, [field]: value } : q
      ),
    });

    // Auto-save immediately for images (only if it's a valid URL, not localStorage cache)
    if (field === "image_url" && value && !value.startsWith("data:")) {
      console.log("Auto-saving question image...");
      setTimeout(() => autoSaveQuestionImage(questionId, value), 100);
    }
  };

  const updateAnswer = (
    questionId: string,
    answerId: string,
    field: string,
    value: any
  ) => {
    if (!quiz) return;
    setQuiz({
      ...quiz,
      questions: quiz.questions.map((q) =>
        q.id === questionId
          ? {
              ...q,
              answers: q.answers.map((a) =>
                a.id === answerId ? { ...a, [field]: value } : a
              ),
            }
          : q
      ),
    });

    // Auto-save immediately for images (only if it's a valid URL, not localStorage cache)
    if (field === "image_url" && value && !value.startsWith("data:")) {
      console.log("Auto-saving answer image...");
      setTimeout(() => autoSaveAnswerImage(answerId, value), 100);
    }
  };

  const setCorrectAnswer = (questionId: string, answerId: string) => {
    if (!quiz) return;
    setQuiz({
      ...quiz,
      questions: quiz.questions.map((q) =>
        q.id === questionId
          ? {
              ...q,
              correct: answerId,
            }
          : q
      ),
    });
  };

  const addQuestion = () => {
    if (!quiz) return;

    const newQuestion: Question = {
      id: `new_${Date.now()}`,
      text: "",
      timeLimit: 20,
      points: 10,
      image_url: null,
      correct: "0", // First answer is correct by default
      answers: [
        {
          id: "0",
          text: "",
          color: answerColors[0],
          image_url: null,
        },
        {
          id: "1",
          text: "",
          color: answerColors[1],
          image_url: null,
        },
        {
          id: "2",
          text: "",
          color: answerColors[2],
          image_url: null,
        },
        {
          id: "3",
          text: "",
          color: answerColors[3],
          image_url: null,
        },
      ],
    };

    setQuiz({
      ...quiz,
      questions: [...quiz.questions, newQuestion],
    });
  };

  const removeQuestion = async (questionId: string) => {
    if (!quiz || quiz.questions.length <= 1) return;

    if (skipQuestionDeleteConfirmation) {
      // If skipping confirmation, delete immediately
      await deleteQuestion(questionId);
    } else {
      // Otherwise show confirmation dialog
      setQuestionToDelete(questionId);
      setShowDeleteQuestionConfirm(true);
    }
  };

  const confirmDeleteQuestion = async () => {
    if (questionToDelete) {
      await deleteQuestion(questionToDelete);
      setQuestionToDelete(null);
      setShowDeleteQuestionConfirm(false);
    }
  };

  const deleteQuestion = async (questionId: string) => {
    // If it's an existing question, delete from database
    if (!questionId.startsWith("new_")) {
      try {
        const { error } = await supabase
          .from("questions")
          .delete()
          .eq("id", questionId);

        if (error) throw error;
      } catch (error) {
        console.error("Error deleting question:", error);
        return;
      }
    }

    setQuiz({
      ...quiz!,
      questions: quiz!.questions.filter((q) => q.id !== questionId),
    });
  };

  const addAnswer = (questionId: string) => {
    if (!quiz) return;

    const question = quiz.questions.find((q) => q.id === questionId);
    if (!question) return;

    setQuiz({
      ...quiz,
      questions: quiz.questions.map((q) =>
        q.id === questionId
          ? {
              ...q,
              answers: [
                ...q.answers,
                {
                  id: `new_${Date.now()}_${q.answers.length + 1}`,
                  text: "",
                  isCorrect: false,
                  color: answerColors[q.answers.length % answerColors.length],
                  image_url: null,
                },
              ],
            }
          : q
      ),
    });
  };

  const removeAnswer = (questionId: string, answerId: string) => {
    if (!quiz) return;

    const question = quiz.questions.find((q) => q.id === questionId);
    if (!question || question.answers.length <= 2) return;

    if (skipAnswerDeleteConfirmation) {
      // If skipping confirmation, delete immediately
      deleteAnswer(questionId, answerId);
    } else {
      // Otherwise show confirmation dialog
      setAnswerToDelete({ questionId, answerId });
      setShowDeleteAnswerConfirm(true);
    }
  };

  const confirmDeleteAnswer = () => {
    if (answerToDelete) {
      deleteAnswer(answerToDelete.questionId, answerToDelete.answerId);
      setAnswerToDelete(null);
      setShowDeleteAnswerConfirm(false);
    }
  };

  const deleteAnswer = (questionId: string, answerId: string) => {
    // Add to deleted answers list if it's an existing answer (not new)
    if (!answerId.startsWith("new_")) {
      setDeletedAnswerIds((prev) => [...prev, answerId]);
    }

    // Remove from UI immediately for better UX
    setQuiz({
      ...quiz!,
      questions: quiz!.questions.map((q) =>
        q.id === questionId
          ? {
              ...q,
              answers: q.answers.filter((a) => a.id !== answerId),
            }
          : q
      ),
    });
  };

  const handleSaveClick = () => {
    if (!quiz || !user) return;
    setShowSaveConfirm(true);
  };

  // Note: AI explanation generation feature removed as explanation field doesn't exist in database

  const saveQuiz = async () => {
    if (!quiz || !user) return;

    setShowSaveConfirm(false);
    setSaving(true);
    setSavingProgress("Menyimpan informasi quiz...");
    try {
      console.log("Starting optimized batch save...");

      // Step 1: Update quiz basic info
      const { error: quizError } = await supabase
        .from("quizzes")
        .update({
          title: quiz.title,
          description: quiz.description,
          category: quiz.category,
          language: quiz.language,
          is_public: quiz.is_public,
          image_url: quiz.image_url,
          updated_at: new Date().toISOString(),
        })
        .eq("id", quiz.id);

      if (quizError) throw quizError;

      // Step 2: Direct JSONB update approach (no separate table operations needed)
      console.log("Preparing quiz data for JSONB update...");
      setSavingProgress("Memproses data quiz...");

      // Step 3: Update quiz with JSONB questions approach
      console.log("Preparing JSONB questions update...");
      setSavingProgress("Memproses semua pertanyaan dan jawaban...");

      // Process questions with optimized structure
      const processedQuestions = quiz.questions.map((question, qIndex) => {
        const questionId = question.id.startsWith("new_")
          ? generateId()
          : question.id;

        const processedAnswers = question.answers.map((answer, aIndex) => {
          const answerId = answer.id.startsWith("new_")
            ? generateId()
            : answer.id;

          return {
            id: aIndex.toString(), // Use index as ID in optimized structure
            answer: answer.text,
            image: answer.image_url || null,
          };
        });

        return {
          id: questionId,
          question: question.text,
          type: "multiple_choice",
          points: question.points,
          image: question.image_url || null,
          correct: question.correct,
          answers: processedAnswers,
        };
      });

      // Update quiz with new JSONB questions
      console.log(
        "Updating quiz with",
        processedQuestions.length,
        "questions..."
      );
      setSavingProgress("Menyimpan ke database...");

      const { error: updateError } = await supabase
        .from("quizzes")
        .update({
          questions: processedQuestions,
          updated_at: new Date().toISOString(),
        })
        .eq("id", quiz.id);

      if (updateError) {
        console.error("Error updating quiz:", updateError);
        throw updateError;
      }

      console.log("Quiz updated successfully with JSONB approach");
      setSavingProgress("Finalisasi penyimpanan...");

      // Reset deleted answers tracking after successful save
      setDeletedAnswerIds([]);

      toast({
        title: "Success",
        description: t("editQuiz.messages.saved"),
        variant: "default",
      });
      router.push("/dashboard");
    } catch (error) {
      console.error("Error saving quiz:", error);
      toast({
        title: "Failed",
        description: t("editQuiz.messages.saveFailed"),
        variant: "destructive",
      });
    } finally {
      setSaving(false);
      setSavingProgress("");
    }
  };

  if (loading || authLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
          <p className="text-gray-700">
            {authLoading
              ? t("editQuiz.messages.loadingAuth")
              : t("editQuiz.messages.loadingQuiz")}
          </p>
          {savingProgress && (
            <div className="mt-4 max-w-sm mx-auto">
              <div className="bg-purple-100 rounded-full h-2 mb-2">
                <div
                  className="bg-purple-600 h-2 rounded-full animate-pulse"
                  style={{ width: "60%" }}
                ></div>
              </div>
              <p className="text-sm text-purple-700">{savingProgress}</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (!quiz) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50 flex items-center justify-center">
        <div className="text-center p-8 bg-white rounded-lg shadow-lg max-w-md mx-auto">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            {t("editQuiz.messages.quizNotFound")}
          </h2>
          <p className="text-gray-600 mb-6">
            {t("editQuiz.messages.noAccess")}
          </p>
          <Link href="/dashboard">
            <Button className="bg-gradient-to-r from-blue-600 to-purple-600 text-white hover:from-blue-700 hover:to-purple-700">
              {t("editQuiz.back")}
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-sm border-b border-slate-200 top-0">
        <div className="w-full mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex justify-start item-center gap-4">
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

            {/* Create Quiz Title */}
            <h1 className="hidden sm:block text-2xl font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-indigo-600 bg-clip-text text-transparent">
              {t("editQuiz.title")}
            </h1>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8">
        {/* Wizard Header */}
        <div className="max-w-7xl mx-auto mb-8">
          {/* Wizard Progress Steps */}
          <div className="relative">
            <div className="relative">
              <div className="flex items-center justify-between mb-8">
                {wizardSteps.map((step, index) => {
                  const Icon = step.icon;
                  const isActive = currentStep === index;
                  const isCompleted = step.completed;
                  const isPast = currentStep > index;

                  return (
                    <div
                      key={step.id}
                      className="flex flex-col items-center relative z-10"
                    >
                      <motion.button
                        onClick={() => goToStep(index)}
                        disabled={index > currentStep + 1}
                        whileHover={{ scale: isActive ? 1.1 : 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        className={cn(
                          "relative w-16 h-16 rounded-2xl flex items-center justify-center mb-3 transition-all duration-500 overflow-hidden",
                          isActive
                            ? "bg-gradient-to-br from-blue-500 via-purple-500 to-indigo-600 text-white shadow-2xl shadow-blue-500/40 ring-4 ring-blue-200"
                            : isCompleted || isPast
                            ? "bg-gradient-to-br from-green-500 to-emerald-600 text-white shadow-xl shadow-green-500/30"
                            : "bg-white text-slate-400 shadow-lg shadow-slate-200 hover:shadow-xl hover:text-slate-600 border-2 border-slate-100"
                        )}
                      >
                        <div
                          className={cn(
                            "absolute inset-0 opacity-0 transition-opacity duration-300",
                            isActive &&
                              "opacity-100 bg-gradient-to-br from-white/20 to-transparent"
                          )}
                        ></div>
                        <Icon className="w-7 h-7 relative z-10" />
                      </motion.button>
                      <div className="text-center max-w-24">
                        <motion.div
                          className={cn(
                            "text-sm font-semibold mb-1 transition-colors duration-300",
                            isActive
                              ? "text-blue-600"
                              : isCompleted || isPast
                              ? "text-green-600"
                              : "text-slate-500"
                          )}
                          animate={{ scale: isActive ? 1.05 : 1 }}
                        >
                          {step.title}
                        </motion.div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Enhanced Progress Line */}
              <div className="absolute top-8 left-8 right-8 h-1 bg-gradient-to-r from-slate-200 via-slate-200 to-slate-200 rounded-full -z-0">
                <motion.div
                  className="h-full bg-gradient-to-r from-blue-500 via-purple-500 to-indigo-600 rounded-full shadow-sm"
                  initial={{ width: "0%" }}
                  animate={{
                    width: `${(currentStep / (wizardSteps.length - 1)) * 100}%`,
                  }}
                  transition={{ duration: 0.8, ease: "easeInOut" }}
                />
                <motion.div
                  className="absolute inset-0 bg-gradient-to-r from-blue-400/50 via-purple-400/50 to-indigo-400/50 rounded-full blur-sm"
                  initial={{ width: "0%" }}
                  animate={{
                    width: `${(currentStep / (wizardSteps.length - 1)) * 100}%`,
                  }}
                  transition={{ duration: 0.8, ease: "easeInOut" }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Wizard Content */}
        <div className="max-w-7xl mx-auto">
          <motion.div
            key={currentStep}
            initial={{ opacity: 0, y: 30, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -30, scale: 0.95 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="relative bg-white/80 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/20 overflow-hidden"
            style={{
              background:
                "linear-gradient(135deg, rgba(255,255,255,0.9) 0%, rgba(255,255,255,0.8) 100%)",
              boxShadow:
                "0 25px 50px -12px rgba(0, 0, 0, 0.15), 0 0 0 1px rgba(255, 255, 255, 0.1) inset",
            }}
          >
            <div className="absolute inset-0 bg-gradient-to-br from-blue-50/50 via-transparent to-purple-50/50"></div>
            <div className="relative p-8">
              {/* Render step content based on current step */}
              {renderStepContent()}
            </div>

            {/* Enhanced Navigation Footer */}
            <div className="relative px-8 py-6 bg-gradient-to-r from-slate-50/80 to-slate-100/80 backdrop-blur-sm border-t border-white/20">
              <div className="flex justify-between items-center">
                <motion.div
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <Button
                    onClick={prevStep}
                    disabled={currentStep === 0}
                    variant="outline"
                    className="flex items-center  border-blue-500 text-blue-600 hover:bg-blue-50 hover:border-blue-600 shadow-md hover:shadow-lg transition-all duration-300 rounded-xl px-4 py-2.5 font-semibold"
                    >
                    <ArrowLeft className="w-5 h-5" />
                    <span className="font-medium">Previous</span>
                  </Button>
                </motion.div>

                <div className="flex items-center space-x-3">
                  <div className="flex space-x-1">
                    {wizardSteps.map((_, index) => (
                      <motion.div
                        key={index}
                        className={cn(
                          "w-2 h-2 rounded-full transition-all duration-300",
                          index === currentStep
                            ? "bg-gradient-to-r from-blue-500 to-purple-500 w-8"
                            : index < currentStep
                            ? "bg-green-500"
                            : "bg-slate-300"
                        )}
                        animate={{ scale: index === currentStep ? 1.2 : 1 }}
                      />
                    ))}
                  </div>
                </div>

                {currentStep < wizardSteps.length - 1 ? (
                  <motion.div
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <Button
                      onClick={nextStep}
                      disabled={!wizardSteps[currentStep].completed}
                      className="flex items-center sm:space-x-2 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 px-6 py-2.5 rounded-xl font-semibold"
                      >
                      <span className="font-medium">Next</span>
                      <ArrowRight className="w-5 h-5" />
                    </Button>
                  </motion.div>
                ) : (
                  <motion.div
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <Button
                      onClick={handleSaveClick}
                      disabled={saving || !quiz?.title?.trim()}
                      className="flex items-center space-x-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 shadow-lg shadow-green-500/25 hover:shadow-xl hover:shadow-green-500/30 transition-all duration-300"
                    >
                      <span className="font-medium">
                        {t("editQuiz.saveChanges")}
                      </span>
                    </Button>
                  </motion.div>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Save Confirmation Dialog */}
      <AlertDialog open={showSaveConfirm} onOpenChange={setShowSaveConfirm}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center">
              <Info className="w-5 h-5 mr-2 text-indigo-600" />
              {t("editQuiz.confirmSave.title")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("editQuiz.confirmSave.description")}
            </AlertDialogDescription>
          </AlertDialogHeader>

          {/* Quiz Summary */}
          {quiz && (
            <div className="py-4 space-y-4">
              <div className="bg-gradient-to-r from-indigo-50 to-purple-50 rounded-lg p-4 border border-indigo-200">
                <h4 className="font-semibold text-slate-800 mb-3">
                  {t("editQuiz.confirmSave.summary")}
                </h4>

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-600">
                      {t("editQuiz.confirmSave.titleField")}
                    </span>
                    <span
                      className="font-medium text-slate-800 max-w-48 text-right truncate"
                      title={quiz.title}
                    >
                      {quiz.title || t("editQuiz.preview.notSet")}
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-slate-600">
                      {t("editQuiz.confirmSave.descriptionField")}
                    </span>
                    <span
                      className="font-medium text-slate-800 max-w-48 text-right truncate"
                      title={
                        quiz.description ||
                        t("editQuiz.confirmSave.noDescription")
                      }
                    >
                      {quiz.description
                        ? quiz.description
                        : t("editQuiz.confirmSave.noDescription")}
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-slate-600">
                      {t("editQuiz.confirmSave.questionsField")}
                    </span>
                    <span className="font-medium text-slate-800">
                      {t("editQuiz.confirmSave.questionsCount", {
                        count: quiz.questions.length,
                      })}
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-slate-600">
                      {t("editQuiz.confirmSave.categoryField")}
                    </span>
                    <span className="font-medium text-slate-800">
                      {categories.find((c) => c.value === quiz.category)
                        ?.label || "General"}
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-slate-600">
                      {t("editQuiz.confirmSave.languageField")}
                    </span>
                    <span className="font-medium text-slate-800">
                      {languages.find((l) => l.value === quiz.language)
                        ?.label || "English"}
                    </span>
                  </div>

                  <div className="flex justify-between items-center pt-2 border-t border-indigo-200">
                    <span className="text-slate-600">
                      {t("editQuiz.confirmSave.statusField")}
                    </span>
                    <div className="flex items-center space-x-2">
                      {quiz.is_public ? (
                        <>
                          <Globe className="w-4 h-4 text-green-600" />
                          <span className="font-medium text-green-700">
                            {t("editQuiz.preview.public")}
                          </span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-4 h-4 text-slate-600" />
                          <span className="font-medium text-slate-700">
                            {t("editQuiz.preview.private")}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Validation Warning */}
              {(quiz.questions.length === 0 || !quiz.title.trim()) && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                  <div className="flex items-start space-x-2">
                    <svg
                      className="w-4 h-4 text-red-600 mt-0.5 flex-shrink-0"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                        clipRule="evenodd"
                      />
                    </svg>
                    <div className="text-sm text-red-700">
                      <div className="font-medium">
                        {t("editQuiz.confirmSave.warningTitle")}
                      </div>
                      <div className="mt-1">
                        {!quiz.title.trim() && (
                          <div>{t("editQuiz.confirmSave.titleNotSet")}</div>
                        )}
                        {quiz.questions.length === 0 && (
                          <div>
                            {t("editQuiz.confirmSave.noQuestionsAdded")}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setShowSaveConfirm(false)}>
              {t("editQuiz.confirmSave.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={saveQuiz}
              className="bg-gradient-to-r from-indigo-500 to-purple-500 hover:from-indigo-600 hover:to-purple-600"
            >
              <Slack className="w-4 h-4 mr-2" />
              {t("editQuiz.confirmSave.yesSave")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Question Delete Confirmation Dialog */}
      <AlertDialog
        open={showDeleteQuestionConfirm}
        onOpenChange={setShowDeleteQuestionConfirm}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("editQuiz.deleteQuestion.title")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("editQuiz.deleteQuestion.description")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex items-center space-x-2 py-2">
            <Toggle
              checked={skipQuestionDeleteConfirmation}
              onChange={(e) =>
                setSkipQuestionDeleteConfirmation(e.target.checked)
              }
              size="large"
            />
            <Label
              htmlFor="skip-question-confirmation"
              className="text-sm text-gray-600"
            >
              {t("editQuiz.deleteQuestion.dontAsk")}
            </Label>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => setShowDeleteQuestionConfirm(false)}
            >
              {t("editQuiz.deleteQuestion.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDeleteQuestion}
              className="bg-red-600 hover:bg-red-700"
            >
              {t("editQuiz.deleteQuestion.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Answer Delete Confirmation Dialog */}
      <AlertDialog
        open={showDeleteAnswerConfirm}
        onOpenChange={setShowDeleteAnswerConfirm}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("editQuiz.deleteAnswer.title")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("editQuiz.deleteAnswer.description")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex items-center space-x-2 py-2">
            <Toggle
              checked={skipAnswerDeleteConfirmation}
              onChange={(e) =>
                setSkipAnswerDeleteConfirmation(e.target.checked)
              }
              size="large"
            />
            <Label
              htmlFor="skip-answer-confirmation"
              className="text-sm text-gray-600"
            >
              {t("editQuiz.deleteAnswer.dontAsk")}
            </Label>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => setShowDeleteAnswerConfirm(false)}
            >
              {t("editQuiz.deleteAnswer.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDeleteAnswer}
              className="bg-red-600 hover:bg-red-700"
            >
              {t("editQuiz.deleteAnswer.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {/* Saving Overlay with Progress */}
      {saving && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center"
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-2xl p-8 max-w-md mx-4 text-center shadow-2xl"
          >
            <div className="w-16 h-16 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full flex items-center justify-center mx-auto mb-4">
              <div className="w-8 h-8 border-4 border-white border-t-transparent rounded-full animate-spin"></div>
            </div>
            <h3 className="text-xl font-bold text-slate-800 mb-2">
              Menyimpan Quiz...
            </h3>
            <p className="text-slate-600 mb-4">
              {savingProgress || "Memproses perubahan Anda..."}
            </p>
            <div className="bg-slate-100 rounded-full h-2">
              <div
                className="bg-gradient-to-r from-indigo-500 to-purple-500 h-2 rounded-full animate-pulse"
                style={{ width: "70%" }}
              ></div>
            </div>
            <p className="text-xs text-slate-500 mt-3">
              Menggunakan batch operations untuk performa optimal
            </p>
          </motion.div>
        </motion.div>
      )}
    </div>
  );
}

export default function EditQuizPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <QuizPageWithLoading
      animation="scaleRotate"
      customLoadingMessage="Loading quiz edit page..."
    >
      <EditQuizPageContent params={params} />
    </QuizPageWithLoading>
  );
}

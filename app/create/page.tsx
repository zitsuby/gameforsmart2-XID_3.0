"use client";

import type React from "react";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Toggle } from "@/components/ui/toggle";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/lib/supabase";
import {
  batchInsertQuiz,
  sequentialInsertQuiz,
  verifyDatabaseSchema,
  type QuizData,
} from "@/lib/quiz-batch-insert";
import { generateXID } from "@/lib/id-generator";
import {
  ArrowLeft,
  ArrowRight,
  Globe,
  Lock,
  Info,
  Plus,
  Trash2,
  Brain,
  Image as ImageIcon,
  Bot,
  Sparkles,
  CheckCircle,
  Settings,
  FileText,
  Wand2,
  ChevronLeft,
  ChevronRight,
  Upload,
  Download,
  Edit,
  Zap,
  Route,
  Eye,
  Slack,
  AlertTriangle,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import ImageUpload from "@/components/ui/image-upload";
import CompactImageUpload from "@/components/ui/compact-image-upload";
import { uploadImage } from "@/lib/upload-image";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { useI18n } from "@/hooks/use-i18n";
import { useToast } from "@/hooks/use-toast";
import { QuizPageWithLoading } from "@/components/ui/page-with-loading";
import BackButton from "@/components/back-button";

// Types - Using optimized structure
type Answer = {
  id: string;
  answer: string;
  image: string | null;
};

type Question = {
  id: string;
  question: string;
  points: number;
  image: string | null;
  answers: Answer[];
  correct: string; // Index of correct answer (0, 1, 2, 3)
  type: string; // Question type
};

type ValidationIssue = {
  questionIndex: number;
  questionNumber: number;
  issues: string[];
};

const defaultQuestion: Question = {
  id: generateXID(),
  question: "",
  points: 10,
  image: null,
  correct: "0", // First answer is correct by default
  type: "multiple_choice",
  answers: [
    {
      id: "0",
      answer: "",
      image: null,
    },
    {
      id: "1",
      answer: "",
      image: null,
    },
    {
      id: "2",
      answer: "",
      image: null,
    },
    {
      id: "3",
      answer: "",
      image: null,
    },
  ],
};

// Helper functions for translations
const getCategories = (t: (key: string) => string) => [
  { value: "general", label: t("dashboard.categories.general") || "General" },
  { value: "science", label: t("dashboard.categories.science") || "Science" },
  { value: "math", label: t("dashboard.categories.math") || "Mathematics" },
  { value: "history", label: t("dashboard.categories.history") || "History" },
  {
    value: "geography",
    label: t("dashboard.categories.geography") || "Geography",
  },
  {
    value: "language",
    label: t("dashboard.categories.language") || "Language",
  },
  {
    value: "technology",
    label: t("dashboard.categories.technology") || "Technology",
  },
  { value: "sports", label: t("dashboard.categories.sports") || "Sports" },
  {
    value: "entertainment",
    label: t("dashboard.categories.entertainment") || "Entertainment",
  },
  {
    value: "business",
    label: t("dashboard.categories.business") || "Business",
  },
];

const getLanguages = (t: (key: string) => string) => [
  { value: "id", label: t("dashboard.languages.indonesian") || "Indonesian" },
  { value: "en", label: t("dashboard.languages.english") || "English" },
];

// Answer colors for display purposes
const answerColors = [
  "#e74c3c", // Red
  "#3498db", // Blue
  "#2ecc71", // Green
  "#f1c40f", // Yellow
];

function CreateQuizWizard() {
  const { user } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const { t } = useI18n();

  // Dynamic options based on translation
  const categories = getCategories(t);
  const languages = getLanguages(t);

  // Wizard state
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitRequestId, setSubmitRequestId] = useState<string | null>(null);
  const [lastSubmitTime, setLastSubmitTime] = useState(0);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [selectedMethod, setSelectedMethod] = useState<
    "ai" | "excel" | "manual" | null
  >(null);
  const [showAIHelper, setShowAIHelper] = useState(false);

  // Form data
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    is_public: false,
    category: "general",
    language: "id",
    image_url: null as string | null,
  });

  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [currentPage, setCurrentPage] = useState(0);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiOptions, setAiOptions] = useState({
    generateMetadata: true,
    questionCount: 5,
    randomizeCorrectAnswer: true,
    selectedModel: "z-ai/glm-4.5-air:free", // Updated to GLM 4.5 Air Free
    appendToExisting: true, // true = tambahkan ke soal yang ada, false = ganti semua soal
    updateMetadata: true, // true = update judul/deskripsi berdasarkan prompt baru
  });

  const [availableModels, setAvailableModels] = useState<any>(null);
  const [loadingModels, setLoadingModels] = useState(false);

  // Validation dialog state
  const [showValidationDialog, setShowValidationDialog] = useState(false);
  const [validationIssues, setValidationIssues] = useState<ValidationIssue[]>(
    []
  );

  // Wizard steps configuration - dynamic based on selected method
  const wizardSteps =
    selectedMethod === "manual"
      ? [
          {
            id: "method",
            title: t("createQuiz.generate.wizard.selectMethod"),
            description: t("createQuiz.generate.wizard.methodDescription"),
            icon: Route,
            completed: selectedMethod !== null,
          },
          {
            id: "info",
            title: t("createQuiz.generate.wizard.quizDetails"),
            description: t("createQuiz.generate.wizard.basicQuizDetails"),
            icon: Info,
            completed:
              formData.title.trim().length > 0 &&
              formData.description.trim().length > 0,
          },
          {
            id: "questions",
            title: t("createQuiz.generate.editor.createQuestions"),
            description: t("createQuiz.generate.wizard.buildManually"),
            icon: Edit,
            completed:
              questions.length > 0 &&
              questions.some(
                (q) =>
                  q.question.trim().length > 0 &&
                  q.answers.some((a, index) => q.correct === index.toString())
              ),
          },
          {
            id: "preview",
            title: t("createQuiz.generate.wizard.previewSave"),
            description: t("createQuiz.generate.wizard.finalReviewSave"),
            icon: CheckCircle,
            completed: false,
          },
        ]
      : [
          {
            id: "method",
            title: t("createQuiz.generate.wizard.selectMethod"),
            description: t("createQuiz.generate.wizard.methodDescription"),
            icon: Route,
            completed: selectedMethod !== null,
          },
          {
            id: selectedMethod === "ai" ? "generate" : "import",
            title:
              selectedMethod === "ai"
                ? t("createQuiz.generate.wizard.generateWithAI")
                : t("createQuiz.generate.wizard.importFromExcel"),
            description:
              selectedMethod === "ai"
                ? t("createQuiz.generate.wizard.generateQuestionsAI")
                : t("createQuiz.generate.wizard.importFromExcelFile"),
            icon: selectedMethod === "ai" ? Wand2 : Upload,
            completed: questions.length > 0 && formData.title.trim().length > 0,
          },
          {
            id: "questions",
            title: t("createQuiz.generate.wizard.editQuiz"),
            description: t("createQuiz.generate.wizard.reviewEditQuestions"),
            icon: Edit,
            completed:
              questions.length > 0 &&
              questions.some(
                (q) =>
                  q.question.trim().length > 0 &&
                  q.answers.some((a, index) => q.correct === index.toString())
              ),
          },
          {
            id: "preview",
            title: t("createQuiz.generate.wizard.previewSave"),
            description: t("createQuiz.generate.wizard.finalReviewSave"),
            icon: CheckCircle,
            completed: false,
          },
        ];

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

  // Auto-advance when method is selected
  const handleMethodSelection = (method: "ai" | "excel" | "manual") => {
    setSelectedMethod(method);
    // Auto-advance after short delay for visual feedback
    setTimeout(() => {
      nextStep();
    }, 800);
  };

  // Auto-adjust current question index when questions change
  useEffect(() => {
    if (questions.length > 0 && currentQuestionIndex >= questions.length) {
      setCurrentQuestionIndex(questions.length - 1);
    }
  }, [questions.length, currentQuestionIndex]);

  // Update current page when question index changes (but prevent loops)
  useEffect(() => {
    const newPage = Math.floor(currentQuestionIndex / questionsPerPage);
    if (newPage !== currentPage && questions.length > 0) {
      setCurrentPage(newPage);
    }
  }, [currentQuestionIndex, questions.length]);

  // Fetch user profile to get XID
  useEffect(() => {
    const fetchProfile = async () => {
      if (!user?.id) return;

      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("id")
          .eq("auth_user_id", user.id)
          .single();

        if (error) {
          console.error("Error fetching profile:", error);
          toast({
            title: "Error",
            description: "Failed to load profile data",
            variant: "destructive",
          });
          return;
        }

        setProfileId(data.id);
      } catch (error) {
        console.error("Profile fetch error:", error);
      }
    };

    fetchProfile();
  }, [user?.id, toast]);

  // Fetch available models
  const fetchAvailableModels = async () => {
    if (loadingModels || availableModels) return;

    setLoadingModels(true);
    try {
      const response = await fetch("/api/ai/models");
      if (response.ok) {
        const data = await response.json();
        setAvailableModels(data);
        
        // Set default model from API if current selection is invalid
        if (data.default && (!aiOptions.selectedModel || aiOptions.selectedModel === "x-ai/grok-4-fast:free")) {
          setAiOptions((prev) => ({
            ...prev,
            selectedModel: data.default,
          }));
        }
      }
    } catch (error) {
      console.error("Error fetching models:", error);
    } finally {
      setLoadingModels(false);
    }
  };
  
  // Fetch models on component mount
  useEffect(() => {
    fetchAvailableModels();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Generate questions with AI
  const generateQuestionsWithAI = async () => {
    if (!aiPrompt.trim()) return;

    // Confirm if user wants to replace existing questions
    if (questions.length > 0 && !aiOptions.appendToExisting) {
      const confirmed = window.confirm(
        `Anda akan mengganti ${questions.length} soal yang sudah ada. Lanjutkan?`
      );
      if (!confirmed) return;
    }

    setAiGenerating(true);
    try {
      const response = await fetch("/api/ai/generate-questions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prompt: aiPrompt,
          language: formData.language,
          count: aiOptions.questionCount,
          generateMetadata: aiOptions.generateMetadata,
          model: aiOptions.selectedModel,
          randomizeCorrectAnswer: aiOptions.randomizeCorrectAnswer,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to generate questions");
      }

      // Update metadata based on current prompt
      if (aiOptions.generateMetadata && aiOptions.updateMetadata) {
        if (data.metadata) {
          // Use AI-generated metadata and combine with existing if needed
          const combinedMetadata = combineMetadata(
            formData,
            data.metadata,
            aiPrompt,
            formData.language,
            aiOptions.appendToExisting && questions.length > 0
          );
          setFormData((prev) => ({
            ...prev,
            title: combinedMetadata.title,
            description: combinedMetadata.description,
            category: combinedMetadata.category,
            language: data.metadata.language || prev.language,
          }));
        } else {
          // Generate basic metadata from prompt if AI didn't provide it
          const basicMetadata = generateBasicMetadata(
            aiPrompt,
            formData.language
          );
          const combinedMetadata = combineMetadata(
            formData,
            basicMetadata,
            aiPrompt,
            formData.language,
            aiOptions.appendToExisting && questions.length > 0
          );
          setFormData((prev) => ({
            ...prev,
            title: combinedMetadata.title,
            description: combinedMetadata.description,
            category: combinedMetadata.category,
          }));
        }
      } else if (!formData.title.trim()) {
        // Set default title if not provided and metadata generation is disabled
        setFormData((prev) => ({
          ...prev,
          title:
            prev.title || t("createQuiz.generate.messages.aiGeneratedQuiz"),
          description:
            prev.description ||
            t("createQuiz.generate.messages.aiGeneratedDescription"),
        }));
      }

      // Transform questions to optimized structure
      const generatedQuestions = data.questions.map((q: any) => {
        // Find correct answer index
        const correctIndex = q.answers.findIndex((a: any) => a.is_correct);

        return {
          ...defaultQuestion,
          id: generateXID(),
          question: q.question_text,
          image: q.image_url || null,
          correct: correctIndex.toString(), // Convert to string index
          answers: q.answers.map((a: any, index: number) => ({
            id: index.toString(),
            answer: a.answer_text,
            image: a.image_url || null,
          })),
        };
      });

      setQuestions((prev) => {
        const newQuestions = aiOptions.appendToExisting
          ? [...prev, ...generatedQuestions]
          : generatedQuestions;

        // Generate detailed message with debug info
        let message = aiOptions.appendToExisting
          ? `${generatedQuestions.length} soal baru ditambahkan. Total: ${newQuestions.length} soal`
          : `${generatedQuestions.length} soal berhasil dibuat`;

        let toastVariant: "default" | "destructive" = "default";
        let toastTitle = t("common.success");

        // Check if we have debug info and show detailed status
        if (data.debug) {
          const debug = data.debug;
          const requested = debug.generation_summary.requested;
          const generated = debug.generation_summary.ai_generated;
          const returned = debug.generation_summary.final_returned;
          const filtered = debug.generation_summary.filtered_out;

          if (returned < requested) {
            // Show warning if not all questions were generated
            toastVariant = "default"; // Keep as success but add warning info
            message += `\n\n⚠️ Info Generasi:`;
            message += `\n• Diminta: ${requested} soal`;
            message += `\n• AI generate: ${generated} soal`;
            message += `\n• Berhasil: ${returned} soal`;

            if (filtered > 0) {
              message += `\n• Difilter: ${filtered} soal (tidak valid)`;

              // Show specific reasons
              if (debug.validation_issues?.reasons) {
                const reasons = debug.validation_issues.reasons;
                if (reasons.missing_question_text > 0) {
                  message += `\n  - ${reasons.missing_question_text} soal tanpa teks pertanyaan`;
                }
                if (reasons.no_correct_answer > 0) {
                  message += `\n  - ${reasons.no_correct_answer} soal tanpa jawaban benar`;
                }
                if (reasons.empty_answer_text > 0) {
                  message += `\n  - ${reasons.empty_answer_text} soal dengan pilihan kosong`;
                }
                if (reasons.insufficient_answers > 0) {
                  message += `\n  - ${reasons.insufficient_answers} soal kurang pilihan jawaban`;
                }
              }
            }

            // Add success rate
            message += `\n\n📊 Tingkat Keberhasilan: ${debug.analysis.success_rate}`;

            // Add recommendation
            if (debug.analysis.status === "NEEDS_IMPROVEMENT") {
              message += `\n\n💡 Saran: Coba prompt yang lebih sederhana atau kurangi jumlah soal`;
            } else if (generated < requested) {
              message += `\n\n💡 Saran: AI hanya generate ${generated} soal. Coba dengan prompt yang lebih spesifik`;
            }
          }
        }

        toast({
          title: toastTitle,
          description: message,
          variant: toastVariant,
          duration: 8000, // Longer duration for detailed info
        });

        return newQuestions;
      });
      setAiPrompt("");

      // Auto-advance to next step
      setTimeout(() => {
        nextStep();
      }, 1000);
    } catch (error) {
      console.error("Error generating questions:", error);
      toast({
        title: t("common.error"),
        description:
          error instanceof Error
            ? error.message
            : t("createQuiz.generate.messages.errorGenerating"),
        variant: "destructive",
      });
    } finally {
      setAiGenerating(false);
    }
  };

  // Validate all questions before submission
  const validateQuestions = (): ValidationIssue[] => {
    const issues: ValidationIssue[] = [];

    questions.forEach((question, index) => {
      const questionIssues: string[] = [];

      // Check if question text is empty
      if (!question.question || question.question.trim() === "") {
        questionIssues.push("Pertanyaan harus diisi");
      }

      // Check each answer
      question.answers.forEach((answer, answerIndex) => {
        const hasText = answer.answer && answer.answer.trim() !== "";
        const hasImage = answer.image && answer.image.trim() !== "";

        if (!hasText && !hasImage) {
          questionIssues.push(
            `Jawaban ${String.fromCharCode(
              65 + answerIndex
            )} harus memiliki teks atau gambar`
          );
        }
      });

      // Check if there's at least one correct answer
      const hasCorrectAnswer = question.answers.some(
        (a) => a.id === question.correct
      );
      if (!hasCorrectAnswer) {
        questionIssues.push("Belum ada jawaban yang ditandai sebagai benar");
      }

      if (questionIssues.length > 0) {
        issues.push({
          questionIndex: index,
          questionNumber: index + 1,
          issues: questionIssues,
        });
      }
    });

    return issues;
  };

  // Handle fix button click from validation dialog
  const handleFixValidation = () => {
    if (validationIssues.length > 0) {
      const firstIssueIndex = validationIssues[0].questionIndex;
      // Navigate to questions step
      setCurrentStep(selectedMethod === "manual" ? 2 : 2);
      // Navigate to the problematic question
      navigateToQuestion(firstIssueIndex);
      setShowValidationDialog(false);
    }
  };

  // Save quiz with protection against multiple submissions
  const handleSubmit = async () => {
    // Validate questions first
    const issues = validateQuestions();
    if (issues.length > 0) {
      setValidationIssues(issues);
      setShowValidationDialog(true);
      return;
    }

    const now = Date.now();

    // Check if profileId is available
    if (!profileId) {
      toast({
        title: "Error",
        description: "Profile data not loaded. Please refresh the page.",
        variant: "destructive",
      });
      return;
    }

    // Debouncing: Prevent submissions within 2 seconds
    if (now - lastSubmitTime < 2000) {
      toast({
        title: "⚠️ Pelan-pelan",
        description: "Mohon tunggu sebentar sebelum menyimpan lagi",
        variant: "default",
        duration: 2000,
      });
      return;
    }

    // Prevent multiple simultaneous submissions
    if (isSubmitting || loading) {
      return;
    }

    setLastSubmitTime(now);

    if (!user) {
      toast({
        title: t("common.error"),
        description: t("createQuiz.generate.messages.loginRequired"),
        variant: "destructive",
      });
      return;
    }

    if (questions.length === 0) {
      toast({
        title: t("common.error"),
        description: t("createQuiz.generate.messages.addOneQuestion"),
        variant: "destructive",
      });
      return;
    }

    // Generate unique request ID
    const requestId = generateXID();
    setSubmitRequestId(requestId);
    setIsSubmitting(true);
    setLoading(true);
    try {
      const quizData: QuizData = {
        title: formData.title,
        description: formData.description,
        is_public: formData.is_public,
        category: formData.category,
        language: formData.language,
        image_url: formData.image_url,
        creator_id: profileId,
        questions: questions.map((q) => ({
          question_text: q.question,
          points: q.points,
          image_url: q.image,
          question_type: q.type,
          answers: q.answers.map((a, index) => ({
            answer_text: a.answer,
            is_correct: q.correct === a.id,
            color: answerColors[index],
            order_index: index,
            image_url: a.image,
          })),
        })),
      };

      const result = await batchInsertQuiz(quizData);

      toast({
        title: t("common.success"),
        description: t("createQuiz.generate.messages.quizCreatedSuccess"),
        variant: "default",
      });

      router.push("/dashboard");
    } catch (error) {
      console.error("Error creating quiz:", error);
      toast({
        title: t("common.error"),
        description: t("createQuiz.generate.messages.failedCreateQuiz"),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
      setIsSubmitting(false);
      setSubmitRequestId(null);
    }
  };

  // Handle Excel import
  const handleExcelImport = async (file: File) => {
    try {
      // Import parseExcelFile from excel-utils
      const { parseExcelFile } = await import("@/lib/excel-utils");
      const excelData = await parseExcelFile(file);

      if (excelData.questions && excelData.questions.length > 0) {
        // Convert Excel data to optimized question format
        const importedQuestions = excelData.questions.map((q: any) => {
          // Map Excel answer letters to indices
          const correctAnswerMap: { [key: string]: string } = {
            A: "0",
            B: "1",
            C: "2",
            D: "3",
          };

          const answers = [
            {
              id: "0",
              answer: q.answer_a || "",
              image: null,
            },
            {
              id: "1",
              answer: q.answer_b || "",
              image: null,
            },
            {
              id: "2",
              answer: q.answer_c || "",
              image: null,
            },
            {
              id: "3",
              answer: q.answer_d || "",
              image: null,
            },
          ];

          return {
            ...defaultQuestion,
            id: generateXID(),
            question: q.question_text || "",
            points: q.points || 10,
            image: q.image_url || null,
            correct: correctAnswerMap[q.correct_answer] || "0",
            answers: answers,
          };
        });

        setQuestions(importedQuestions);

        // Apply metadata if available, or set defaults
        if (excelData.title) {
          setFormData((prev) => ({
            ...prev,
            title: excelData.title || prev.title,
          }));
        } else if (!formData.title.trim()) {
          setFormData((prev) => ({
            ...prev,
            title: prev.title || t("createQuiz.generate.messages.importedQuiz"),
          }));
        }

        if (excelData.description) {
          setFormData((prev) => ({
            ...prev,
            description: excelData.description || prev.description,
          }));
        } else if (!formData.description.trim()) {
          setFormData((prev) => ({
            ...prev,
            description:
              prev.description ||
              t("createQuiz.generate.messages.importedDescription"),
          }));
        }

        if (excelData.category)
          setFormData((prev) => ({
            ...prev,
            category: excelData.category || prev.category,
          }));

        toast({
          title: t("common.success"),
          description: t("createQuiz.generate.messages.questionsImported", {
            count: importedQuestions.length,
          }),
          variant: "default",
        });

        // Auto-advance to next step
        setTimeout(() => {
          nextStep();
        }, 1000);
      }
    } catch (error) {
      console.error("Excel import error:", error);
      toast({
        title: t("common.error"),
        description: t("createQuiz.generate.messages.failedImportExcel"),
        variant: "destructive",
      });
    }
  };

  // Download Excel template
  const downloadExcelTemplate = async () => {
    try {
      const { downloadExcelTemplate } = await import("@/lib/excel-utils");
      await downloadExcelTemplate();
      toast({
        title: t("common.success"),
        description: t("createQuiz.generate.messages.templateDownloaded"),
        variant: "default",
      });
    } catch (error) {
      console.error("Download template error:", error);
      toast({
        title: t("common.error"),
        description: t("createQuiz.generate.messages.failedDownloadTemplate"),
        variant: "destructive",
      });
    }
  };

  // Add question manually
  const addQuestion = () => {
    const newQuestion = {
      ...defaultQuestion,
      id: generateXID(),
      answers: defaultQuestion.answers.map((a, index) => ({
        ...a,
        id: index.toString(),
      })),
    };

    setQuestions((prev) => {
      const newQuestions = [...prev, newQuestion];
      // Navigate to the newly added question
      const newIndex = newQuestions.length - 1;
      setCurrentQuestionIndex(newIndex);
      const newPage = Math.floor(newIndex / questionsPerPage);
      setCurrentPage(newPage);
      return newQuestions;
    });
  };

  // Update question
  const updateQuestion = (questionId: string, field: string, value: any) => {
    setQuestions((prev) =>
      prev.map((q) => (q.id === questionId ? { ...q, [field]: value } : q))
    );
  };

  // Update answer
  const updateAnswer = (
    questionId: string,
    answerId: string,
    field: string,
    value: any
  ) => {
    setQuestions((prev) =>
      prev.map((q) =>
        q.id === questionId
          ? {
              ...q,
              answers: q.answers.map((a) =>
                a.id === answerId ? { ...a, [field]: value } : a
              ),
            }
          : q
      )
    );
  };

  // Delete question
  const deleteQuestion = (questionId: string) => {
    setQuestions((prev) => {
      const newQuestions = prev.filter((q) => q.id !== questionId);
      // If we're deleting the current question and it's the last one on the page
      if (
        newQuestions.length > 0 &&
        currentQuestionIndex >= newQuestions.length
      ) {
        // Move to the last available question
        const newIndex = newQuestions.length - 1;
        setCurrentQuestionIndex(newIndex);
        const newPage = Math.floor(newIndex / questionsPerPage);
        setCurrentPage(newPage);
      } else if (newQuestions.length === 0) {
        // If no questions left, reset to page 0
        setCurrentQuestionIndex(0);
        setCurrentPage(0);
      }
      return newQuestions;
    });
  };

  // Navigate to specific question (with page sync)
  const navigateToQuestion = (questionIndex: number) => {
    if (questionIndex >= 0 && questionIndex < questions.length) {
      setCurrentQuestionIndex(questionIndex);
      const newPage = Math.floor(questionIndex / questionsPerPage);
      if (newPage !== currentPage) {
        setCurrentPage(newPage);
      }
    }
  };

  // Generate basic metadata from prompt
  const generateBasicMetadata = (prompt: string, language: string) => {
    const lowercasePrompt = prompt.toLowerCase();

    // Determine category based on keywords in prompt
    let category = "general";
    if (
      lowercasePrompt.includes("matematik") ||
      lowercasePrompt.includes("math") ||
      lowercasePrompt.includes("aljabar") ||
      lowercasePrompt.includes("geometri") ||
      lowercasePrompt.includes("kalkulus") ||
      lowercasePrompt.includes("statistik")
    ) {
      category = "math";
    } else if (
      lowercasePrompt.includes("fisika") ||
      lowercasePrompt.includes("kimia") ||
      lowercasePrompt.includes("biologi") ||
      lowercasePrompt.includes("science") ||
      lowercasePrompt.includes("sains")
    ) {
      category = "science";
    } else if (
      lowercasePrompt.includes("sejarah") ||
      lowercasePrompt.includes("history")
    ) {
      category = "history";
    } else if (
      lowercasePrompt.includes("geografi") ||
      lowercasePrompt.includes("geography")
    ) {
      category = "geography";
    } else if (
      lowercasePrompt.includes("bahasa") ||
      lowercasePrompt.includes("language") ||
      lowercasePrompt.includes("indonesia") ||
      lowercasePrompt.includes("english")
    ) {
      category = "language";
    } else if (
      lowercasePrompt.includes("teknologi") ||
      lowercasePrompt.includes("technology") ||
      lowercasePrompt.includes("komputer") ||
      lowercasePrompt.includes("programming") ||
      lowercasePrompt.includes("informatika") ||
      lowercasePrompt.includes("coding")
    ) {
      category = "technology";
    } else if (
      lowercasePrompt.includes("olahraga") ||
      lowercasePrompt.includes("sports")
    ) {
      category = "sports";
    } else if (
      lowercasePrompt.includes("hiburan") ||
      lowercasePrompt.includes("entertainment") ||
      lowercasePrompt.includes("film") ||
      lowercasePrompt.includes("musik")
    ) {
      category = "entertainment";
    } else if (
      lowercasePrompt.includes("bisnis") ||
      lowercasePrompt.includes("business") ||
      lowercasePrompt.includes("ekonomi") ||
      lowercasePrompt.includes("economy")
    ) {
      category = "business";
    }

    // Generate title and description
    const promptWords = prompt.split(" ").slice(0, 4); // Take first 4 words for title
    const mainTopic = promptWords.slice(0, 3).join(" "); // First 3 words for description

    const title =
      language === "id"
        ? `Quiz ${
            promptWords.join(" ").charAt(0).toUpperCase() +
            promptWords.join(" ").slice(1)
          }`
        : `${
            promptWords.join(" ").charAt(0).toUpperCase() +
            promptWords.join(" ").slice(1)
          } Quiz`;

    const description =
      language === "id"
        ? `Tes pengetahuan ${mainTopic.toLowerCase()}`
        : `Knowledge test about ${mainTopic.toLowerCase()}`;

    return { title, description, category };
  };

  // Combine existing metadata with new metadata for appended questions
  const combineMetadata = (
    existingFormData: any,
    newMetadata: any,
    currentPrompt: string,
    language: string,
    shouldCombine: boolean
  ) => {
    if (!shouldCombine || !existingFormData.title.trim()) {
      // If not combining or no existing title, use new metadata as-is
      return newMetadata;
    }

    // Extract topics from existing title and new metadata/prompt
    const existingTitle = existingFormData.title
      .replace(/^Quiz\s*/i, "")
      .trim();
    const newTopic = extractTopicFromPrompt(currentPrompt);

    // Check if new topic is already in existing title
    const existingTitleLower = existingTitle.toLowerCase();
    const newTopicLower = newTopic.toLowerCase();

    if (existingTitleLower.includes(newTopicLower)) {
      // Topic already exists, keep existing metadata
      return {
        title: existingFormData.title,
        description: existingFormData.description,
        category: newMetadata.category || existingFormData.category,
      };
    }

    // Combine topics
    const combinedTitle =
      language === "id"
        ? `Quiz ${existingTitle} dan ${newTopic}`
        : `${existingTitle} and ${newTopic} Quiz`;

    const combinedDescription =
      language === "id"
        ? `Tes pengetahuan ${existingTitle.toLowerCase()} dan ${newTopic.toLowerCase()}`
        : `Knowledge test about ${existingTitle.toLowerCase()} and ${newTopic.toLowerCase()}`;

    // Use general category if topics are from different categories
    const combinedCategory = determineMainCategory(
      existingFormData.category,
      newMetadata.category
    );

    return {
      title: combinedTitle,
      description: combinedDescription,
      category: combinedCategory,
    };
  };

  // Extract main topic from prompt (remove common words)
  const extractTopicFromPrompt = (prompt: string) => {
    const commonWords = [
      // Indonesian
      "buatkan",
      "buat",
      "saya",
      "soal",
      "pertanyaan",
      "quiz",
      "tentang",
      "untuk",
      "dari",
      "yang",
      "dan",
      "atau",
      // English
      "make",
      "create",
      "questions",
      "about",
      "quiz",
      "for",
      "from",
      "the",
      "and",
      "or",
      "of",
      "to",
      "in",
    ];

    const words = prompt
      .toLowerCase()
      .replace(/[^\w\s]/g, " ") // Remove punctuation
      .split(/\s+/) // Split by whitespace
      .filter(
        (word) =>
          word.length > 2 && !commonWords.includes(word) && !word.match(/^\d+$/) // Remove pure numbers
      )
      .slice(0, 3); // Take first 3 meaningful words

    // Capitalize first letter of each word
    return words
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  // Determine main category when combining different topics
  const determineMainCategory = (category1: string, category2: string) => {
    if (category1 === category2) {
      return category1;
    }

    // If different categories, use general unless one is general
    if (category1 === "general") return category2;
    if (category2 === "general") return category1;

    // If both are specific but different, use general
    return "general";
  };

  useEffect(() => {
    fetchAvailableModels();
  }, []);

  // Step 0: Method Selection
  const renderMethodStep = () => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <div className="text-center">
        <h2 className="text-2xl font-bold text-slate-800 mb-2">
          {t("createQuiz.generate.method.title")}
        </h2>
        <p className="text-slate-600">
          {t("createQuiz.generate.method.subtitle")}
        </p>
      </div>

      <div className="grid gap-8 md:grid-cols-3">
        {/* AI Generation */}
        <motion.div
          whileHover={{ scale: 1.05, y: -5 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => handleMethodSelection("ai")}
          className={cn(
            "relative p-8 rounded-xl border-2 cursor-pointer transition-all duration-300 overflow-hidden group",
            selectedMethod === "ai"
              ? "border-blue-500 bg-gradient-to-br from-blue-50 via-blue-50 to-purple-50 shadow-2xl shadow-blue-500/30 ring-4 ring-blue-200/50"
              : "border-slate-200 hover:border-blue-300 hover:shadow-xl hover:shadow-blue-500/10 bg-white/80 backdrop-blur-sm"
          )}
        >
          <div className="text-center space-y-4">
            <div
              className={cn(
                "w-16 h-16 rounded-full mx-auto flex items-center justify-center",
                selectedMethod === "ai"
                  ? "bg-blue-500 text-white"
                  : "bg-blue-100 text-blue-600"
              )}
            >
              <Wand2 className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-slate-800 mb-2">
                {t("createQuiz.generate.method.ai.title")}
              </h3>
              <p className="text-sm text-slate-600">
                {t("createQuiz.generate.method.ai.description")}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 justify-center">
              <span className="px-3 py-1 bg-green-100 text-green-700 text-xs rounded-full">
                {t("createQuiz.generate.method.ai.badges.fast")}
              </span>
              <span className="px-3 py-1 bg-blue-100 text-blue-700 text-xs rounded-full">
                {t("createQuiz.generate.method.ai.badges.smart")}
              </span>
              <span className="px-3 py-1 bg-purple-100 text-purple-700 text-xs rounded-full">
                {t("createQuiz.generate.method.ai.badges.recommended")}
              </span>
            </div>
          </div>
        </motion.div>

        {/* Excel Import */}
        <motion.div
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => handleMethodSelection("excel")}
          className={cn(
            "p-6 rounded-xl border-2 cursor-pointer transition-all duration-200",
            selectedMethod === "excel"
              ? "border-green-500 bg-green-50 shadow-lg shadow-green-500/20"
              : "border-slate-200 hover:border-green-300 hover:shadow-md"
          )}
        >
          <div className="text-center space-y-4">
            <div
              className={cn(
                "w-16 h-16 rounded-full mx-auto flex items-center justify-center",
                selectedMethod === "excel"
                  ? "bg-green-500 text-white"
                  : "bg-green-100 text-green-600"
              )}
            >
              <Upload className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-slate-800 mb-2">
                {t("createQuiz.generate.method.excel.title")}
              </h3>
              <p className="text-sm text-slate-600">
                {t("createQuiz.generate.method.excel.description")}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 justify-center">
              <span className="px-3 py-1 bg-orange-100 text-orange-700 text-xs rounded-full">
                {t("createQuiz.generate.method.excel.badges.bulk")}
              </span>
              <span className="px-3 py-1 bg-green-100 text-green-700 text-xs rounded-full">
                {t("createQuiz.generate.method.excel.badges.organized")}
              </span>
            </div>
          </div>
        </motion.div>

        {/* Manual Creation */}
        <motion.div
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => handleMethodSelection("manual")}
          className={cn(
            "p-6 rounded-xl border-2 cursor-pointer transition-all duration-200",
            selectedMethod === "manual"
              ? "border-purple-500 bg-purple-50 shadow-lg shadow-purple-500/20"
              : "border-slate-200 hover:border-purple-300 hover:shadow-md"
          )}
        >
          <div className="text-center space-y-4">
            <div
              className={cn(
                "w-16 h-16 rounded-full mx-auto flex items-center justify-center",
                selectedMethod === "manual"
                  ? "bg-purple-500 text-white"
                  : "bg-purple-100 text-purple-600"
              )}
            >
              <Edit className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-slate-800 mb-2">
                {t("createQuiz.generate.method.manual.title")}
              </h3>
              <p className="text-sm text-slate-600">
                {t("createQuiz.generate.method.manual.description")}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 justify-center">
              <span className="px-3 py-1 bg-indigo-100 text-indigo-700 text-xs rounded-full">
                {t("createQuiz.generate.method.manual.badges.custom")}
              </span>
              <span className="px-3 py-1 bg-purple-100 text-purple-700 text-xs rounded-full">
                {t("createQuiz.generate.method.manual.badges.flexible")}
              </span>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Auto-advance feedback */}
      {selectedMethod && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-6"
        ></motion.div>
      )}
    </motion.div>
  );

  // Step 1: Quiz Information
  const renderInfoStep = () => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      {/* Quiz Info */}
      <Card className="border-none shadow-none bg-gradient-to-br from-white to-slate-50/50 backdrop-blur-sm">
        <CardHeader className="p-0 pb-4">
          <CardTitle className="text-xl text-slate-800 flex items-center space-x-2">
            <Settings className="w-6 h-6 text-blue-600" />
            <span>{t("createQuiz.info.title")}</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="flex flex-col md:flex-row gap-6 w-full">
            <div className="flex flex-col gap-2 w-full md:w-[50%]">
              {/* title */}
              <div className="">
                <Label
                  htmlFor="manual-title"
                  className="text-slate-700 font-medium"
                >
                  {t("createQuiz.info.quizTitle")}{" "}
                </Label>
                <Input
                  id="manual-title"
                  placeholder={t("createQuiz.info.quizTitlePlaceholder")}
                  value={formData.title}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, title: e.target.value }))
                  }
                  className="border-2 focus:border-blue-400 transition-colors"
                />
              </div>
              {/* description*/}
              <div>
                <Label
                  htmlFor="manual-description"
                  className="text-slate-700 font-medium"
                >
                  {t("createQuiz.info.description")}
                </Label>
                <Textarea
                  id="manual-description"
                  placeholder={t("createQuiz.info.descriptionPlaceholder")}
                  value={formData.description}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  rows={2}
                  className="border-2 focus:border-blue-400 transition-colors resize-none"
                />
              </div>
              {/* category and language */}
              <div className="flex items-center gap-2">
                <div className="w-[50%]">
                  <Label
                    htmlFor="manual-category"
                    className="text-slate-700 font-medium"
                  >
                    {t("createQuiz.info.category")}
                  </Label>
                  <Select
                    value={formData.category}
                    onValueChange={(value) =>
                      setFormData((prev) => ({ ...prev, category: value }))
                    }
                  >
                    <SelectTrigger className="border-2 focus:border-blue-400">
                      <SelectValue
                        placeholder={t("createQuiz.info.categoryPlaceholder")}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="general">
                        🌍 {t("dashboard.categories.general")}
                      </SelectItem>
                      <SelectItem value="science">
                        🔬 {t("dashboard.categories.science")}
                      </SelectItem>
                      <SelectItem value="math">
                        📊 {t("dashboard.categories.math")}
                      </SelectItem>
                      <SelectItem value="history">
                        📚 {t("dashboard.categories.history")}
                      </SelectItem>
                      <SelectItem value="geography">
                        🗺️ {t("dashboard.categories.geography")}
                      </SelectItem>
                      <SelectItem value="language">
                        💬 {t("dashboard.categories.language")}
                      </SelectItem>
                      <SelectItem value="technology">
                        💻 {t("dashboard.categories.technology")}
                      </SelectItem>
                      <SelectItem value="sports">
                        ⚽ {t("dashboard.categories.sports")}
                      </SelectItem>
                      <SelectItem value="entertainment">
                        🎬 {t("dashboard.categories.entertainment")}
                      </SelectItem>
                      <SelectItem value="business">
                        💼 {t("dashboard.categories.business")}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {/* language */}
                <div className="w-[50%]">
                  <Label
                    htmlFor="manual-language"
                    className="text-slate-700 font-medium"
                  >
                    {t("createQuiz.info.language")}
                  </Label>
                  <Select
                    value={formData.language}
                    onValueChange={(value) =>
                      setFormData((prev) => ({ ...prev, language: value }))
                    }
                  >
                    <SelectTrigger className="border-2 focus:border-blue-400">
                      <SelectValue
                        placeholder={t("createQuiz.info.languagePlaceholder")}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="id">
                        🇮🇩 {t("dashboard.languages.indonesian")}
                      </SelectItem>
                      <SelectItem value="en">
                        🇺🇸 {t("dashboard.languages.english")}
                      </SelectItem>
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
                    {t("createQuiz.generate.labels.visibility")}
                  </Label>
                  <div className="flex items-center justify-between px-4 py-2 bg-gradient-to-r from-slate-50 to-slate-100 rounded-xl border-2 border-slate-200">
                    <div className="flex items-center space-x-3">
                      {formData.is_public ? (
                        <Globe className="w-5 h-5 text-green-600" />
                      ) : (
                        <Lock className="w-5 h-5 text-slate-600" />
                      )}
                      <div>
                        <span className="text-sm font-semibold text-slate-800">
                          {formData.is_public
                            ? t("createQuiz.info.visibility.public")
                            : t("createQuiz.info.visibility.private")}
                        </span>
                      </div>
                    </div>
                    <Toggle
                      checked={formData.is_public}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          is_public: e.target.checked,
                        }))
                      }
                      size="large"
                    />
                  </div>
                </div>
              </div>
              {/* images */}
              <div className="">
                <Label className="text-slate-700 font-medium">Quiz Image</Label>
                <ImageUpload
                  imageUrl={formData.image_url}
                  onImageChange={(url) =>
                    setFormData((prev) => ({ ...prev, image_url: url }))
                  }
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

  // Step 2: AI Generation
  const renderGenerateStep = () => (
    <div className="space-y-8 border-none w-full">
      {/* Quick Quiz Setup */}

      <div className="flex w-full gap-8">
        <motion.div
          initial={{ opacity: 0, x: -30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.4 }}
          className="space-y-6 w-full"
        >
          <Card className="border-none shadow-none bg-transparent p-0">
            <CardHeader className="p-0 flex flex-col md:flex-row justify-between items-center pb-2 md:pb-0">
              <div className="text-xl text-slate-800 flex items-center space-x-2">
                <Bot className="w-6 h-6 text-blue-600" />
                <span>{t("createQuiz.generate.title")}</span>
              </div>

              {/* Isi Otomatis and AI Model */}
              <div className="flex flex-col md:flex-row items-center gap-2 md:gap-4">
                {/* Isi Otomatis - Outside Label */}

                {/* AI Model */}
                <div className="flex items-center gap-2">
                  <Label className="text-slate-700 font-medium whitespace-nowrap ">
                    {t("createQuiz.generate.settings.aiModel")}
                  </Label>
                  {availableModels ? (
                    <Select
                      value={aiOptions.selectedModel}
                      onValueChange={(value) =>
                        setAiOptions((prev) => ({
                          ...prev,
                          selectedModel: value,
                        }))
                      }
                    >
                      <SelectTrigger className="border-2 focus:border-purple-400">
                        <SelectValue
                          placeholder={t(
                            "createQuiz.generate.settings.aiModel"
                          )}
                        />
                      </SelectTrigger>
                      <SelectContent>
                        {/* OpenRouter Models - Gemini hidden as per requirement */}
                        {availableModels.models.openrouter &&
                          Object.keys(availableModels.models.openrouter)
                            .length > 0 && (
                            <>
                              <div className="text-xs font-semibold text-slate-500 px-2 py-1 border-b border-slate-200">
                                OpenRouter AI Models
                              </div>
                              {Object.entries(
                                availableModels.models.openrouter
                              ).map(([modelId, modelInfo]: [string, any]) => (
                                <SelectItem key={modelId} value={modelId}>
                                  <div className="flex items-center justify-between w-full gap-2">
                                    <span className="font-medium">
                                      {modelId}
                                    </span>
                                    <div className="flex items-center gap-1">
                                      {modelInfo.cost === "free" && (
                                        <span className="text-xs font-semibold text-green-600">
                                          FREE
                                        </span>
                                      )}
                                      {modelInfo.recommended && (
                                        <span className="bg-green-100 text-green-800 text-xs px-2 py-1 rounded-full font-semibold">
                                          ⭐
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </SelectItem>
                              ))}
                            </>
                          )}
                      </SelectContent>
                    </Select>
                  ) : (
                    <div className="p-4 bg-slate-50 rounded-xl animate-pulse border-2 border-slate-200">
                      <div className="h-4 bg-slate-200 rounded w-3/4"></div>
                    </div>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-2 w-full p-0">
              {/* Status Info */}
              {questions.length > 0 && (
                <div className="mb-4 p-3 bg-gradient-to-r from-green-50 to-blue-50 rounded-lg border border-green-200">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                      <span className="text-sm font-medium text-green-800">
                        {questions.length} soal sudah ada
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 space-y-0.5">
                      <div>
                        Soal:{" "}
                        {aiOptions.appendToExisting
                          ? "➕ Tambah ke yang ada"
                          : "🔄 Ganti semua"}
                      </div>
                      <div>
                        Judul:{" "}
                        {aiOptions.updateMetadata
                          ? aiOptions.appendToExisting
                            ? "🔗 Gabungkan topik"
                            : "🔄 Update sesuai prompt"
                          : "📌 Tetap sama"}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <Label htmlFor="prompt" className="text-slate-700 font-medium">
                {t("createQuiz.generate.prompts.aiGeneration")}
              </Label>
              <div className="flex flex-col items-center gap-2">
                <div className="flex flex-col md:flex-row items-center justify-center gap-2 w-full">
                  <Textarea
                    id="prompt"
                    placeholder={t(
                      "createQuiz.generate.prompts.aiPromptPlaceholder"
                    )}
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    rows={3}
                    className="resize-none border-2 focus:border-blue-400 transition-colors text-base leading-relaxed w-full md:w-[70%]"
                  />

                  {/* Number of Questions */}
                  <div className="w-full md:w-[30%]">
                    <div className="px-4 py-3 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl border-2 border-blue-200">
                      <div className="flex justify-between items-center mb-3">
                        <span className="text-sm font-semibold text-slate-800">
                          {t("createQuiz.generate.settings.questionCount")}
                        </span>
                        <span className="font-bold text-xl bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                          {aiOptions.questionCount}
                        </span>
                      </div>
                      <Slider
                        min={5}
                        max={50}
                        step={5}
                        value={[aiOptions.questionCount]}
                        onValueChange={(value) =>
                          setAiOptions((prev) => ({
                            ...prev,
                            questionCount: value[0],
                          }))
                        }
                        className="w-full"
                      />
                      <div className="flex justify-between text-xs text-slate-500 mt-2">
                        <span>
                          5 {t("createQuiz.generate.editor.soalLabel")}
                        </span>
                        <span>
                          50 {t("createQuiz.generate.editor.soalLabel")}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
                {/* generate button */}
                <motion.div
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className=""
                >
                  <Button
                    onClick={generateQuestionsWithAI}
                    disabled={!aiPrompt.trim() || aiGenerating}
                    className="h-10 text-lg font-semibold bg-gradient-to-r from-blue-500 via-purple-500 to-indigo-600 hover:from-blue-600 hover:via-purple-600 hover:to-indigo-700 shadow-xl hover:shadow-2xl transition-all duration-300 disabled:opacity-50"
                  >
                    {aiGenerating ? (
                      <div className="flex items-center space-x-3">
                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-white"></div>
                        <span>
                          {t("createQuiz.generate.actions.generating.creating")}
                        </span>
                        <Sparkles className="w-5 h-5 animate-pulse" />
                      </div>
                    ) : (
                      <div className="flex items-center space-x-3">
                        <Wand2 className="w-6 h-6" />
                        <span>{t("createQuiz.generate.actions.generate")}</span>
                        <Sparkles className="w-5 h-5" />
                      </div>
                    )}
                  </Button>
                </motion.div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
      >
        <Card className="border-none shadow-none bg-gradient-to-br from-white to-slate-50/50 backdrop-blur-sm">
          <CardHeader className="p-0 pb-4">
            <CardTitle className="text-xl text-slate-800 flex items-center space-x-2">
              <Settings className="w-6 h-6 text-blue-600" />
              <span>{t("createQuiz.info.title")}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="flex flex-col md:flex-row gap-6 w-full">
              <div className="flex flex-col gap-2 w-full md:w-[50%]">
                {/* title */}
                <div className="">
                  <Label
                    htmlFor="ai-title"
                    className="text-slate-700 font-medium"
                  >
                    {t("createQuiz.info.quizTitle")}{" "}
                  </Label>
                  <Input
                    id="ai-title"
                    placeholder={t("createQuiz.info.quizTitlePlaceholder")}
                    value={formData.title}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        title: e.target.value,
                      }))
                    }
                    className="border-2 focus:border-blue-400 transition-colors"
                  />
                </div>
                {/* description*/}
                <div>
                  <Label
                    htmlFor="ai-description"
                    className="text-slate-700 font-medium"
                  >
                    {t("createQuiz.info.description")}
                  </Label>
                  <Textarea
                    id="ai-description"
                    placeholder={t("createQuiz.info.descriptionPlaceholder")}
                    value={formData.description}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        description: e.target.value,
                      }))
                    }
                    rows={2}
                    className="border-2 focus:border-blue-400 transition-colors resize-none"
                  />
                </div>
                {/* category and language */}
                <div className="flex items-center gap-2">
                  <div className="w-[50%]">
                    <Label
                      htmlFor="ai-category"
                      className="text-slate-700 font-medium"
                    >
                      {t("createQuiz.info.category")}
                    </Label>
                    <Select
                      value={formData.category}
                      onValueChange={(value) =>
                        setFormData((prev) => ({ ...prev, category: value }))
                      }
                    >
                      <SelectTrigger className="border-2 focus:border-blue-400">
                        <SelectValue
                          placeholder={t("createQuiz.info.categoryPlaceholder")}
                        />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="general">
                          🌍 {t("dashboard.categories.general")}
                        </SelectItem>
                        <SelectItem value="science">
                          🔬 {t("dashboard.categories.science")}
                        </SelectItem>
                        <SelectItem value="math">
                          📊 {t("dashboard.categories.math")}
                        </SelectItem>
                        <SelectItem value="history">
                          📚 {t("dashboard.categories.history")}
                        </SelectItem>
                        <SelectItem value="geography">
                          🗺️ {t("dashboard.categories.geography")}
                        </SelectItem>
                        <SelectItem value="language">
                          💬 {t("dashboard.categories.language")}
                        </SelectItem>
                        <SelectItem value="technology">
                          💻 {t("dashboard.categories.technology")}
                        </SelectItem>
                        <SelectItem value="sports">
                          ⚽ {t("dashboard.categories.sports")}
                        </SelectItem>
                        <SelectItem value="entertainment">
                          🎬 {t("dashboard.categories.entertainment")}
                        </SelectItem>
                        <SelectItem value="business">
                          💼 {t("dashboard.categories.business")}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {/* language */}
                  <div className="w-[50%]">
                    <Label
                      htmlFor="ai-language"
                      className="text-slate-700 font-medium"
                    >
                      {t("createQuiz.info.language")}
                    </Label>
                    <Select
                      value={formData.language}
                      onValueChange={(value) =>
                        setFormData((prev) => ({ ...prev, language: value }))
                      }
                    >
                      <SelectTrigger className="border-2 focus:border-blue-400">
                        <SelectValue
                          placeholder={t("createQuiz.info.languagePlaceholder")}
                        />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="id">
                          🇮🇩 {t("dashboard.languages.indonesian")}
                        </SelectItem>
                        <SelectItem value="en">
                          🇺🇸 {t("dashboard.languages.english")}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                {/* category */}
              </div>

              <div className="flex flex-col gap-2 w-full md:w-[50%]">
                {/* visibility */}
                <div>
                  <div>
                    <Label className="text-slate-700 font-medium">
                      {t("createQuiz.generate.labels.visibility")}
                    </Label>
                    <div className="flex items-center justify-between px-4 py-2 bg-gradient-to-r from-slate-50 to-slate-100 rounded-xl border-2 border-slate-200">
                      <div className="flex items-center space-x-3">
                        {formData.is_public ? (
                          <Globe className="w-5 h-5 text-green-600" />
                        ) : (
                          <Lock className="w-5 h-5 text-slate-600" />
                        )}
                        <div>
                          <span className="text-sm font-semibold text-slate-800">
                            {formData.is_public
                              ? t("createQuiz.info.visibility.public")
                              : t("createQuiz.info.visibility.private")}
                          </span>
                        </div>
                      </div>
                      <Toggle
                        checked={formData.is_public}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            is_public: e.target.checked,
                          }))
                        }
                        size="large"
                      />
                    </div>
                  </div>
                </div>
                {/* images */}
                <div className="">
                  <Label className="text-slate-700 font-medium">
                    Quiz Image
                  </Label>
                  <ImageUpload
                    imageUrl={formData.image_url}
                    onImageChange={(url) =>
                      setFormData((prev) => ({ ...prev, image_url: url }))
                    }
                    label=""
                    className="w-full max-w-md"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div></div>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );

  // Step 3a: Excel Import
  const renderImportStep = () => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      {/* Quick Quiz Info */}
      <Card className="border-none shadow-none bg-gradient-to-br from-white to-slate-50/50 backdrop-blur-sm">
        <CardHeader className="p-0 pb-4">
          <CardTitle className="text-xl text-slate-800 flex items-center space-x-2">
            <Settings className="w-6 h-6 text-blue-600" />
            <span>{t("createQuiz.info.title")}</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="flex flex-col md:flex-row gap-6 w-full">
            <div className="flex flex-col gap-2 w-full md:w-[50%]">
              {/* title */}
              <div className="">
                <Label
                  htmlFor="excel-title"
                  className="text-slate-700 font-medium"
                >
                  {t("createQuiz.info.quizTitle")}{" "}
                </Label>
                <Input
                  id="excel-title"
                  placeholder={t("createQuiz.info.quizTitlePlaceholder")}
                  value={formData.title}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, title: e.target.value }))
                  }
                  className="border-2 focus:border-blue-400 transition-colors"
                />
              </div>
              {/* description*/}
              <div>
                <Label
                  htmlFor="excel-description"
                  className="text-slate-700 font-medium"
                >
                  {t("createQuiz.info.description")}
                </Label>
                <Textarea
                  id="excel-description"
                  placeholder={t("createQuiz.info.descriptionPlaceholder")}
                  value={formData.description}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  rows={2}
                  className="border-2 focus:border-blue-400 transition-colors resize-none"
                />
              </div>
              {/* category and language */}
              <div className="flex items-center gap-2">
                <div className="w-[50%]">
                  <Label
                    htmlFor="excel-category"
                    className="text-slate-700 font-medium"
                  >
                    {t("createQuiz.info.category")}
                  </Label>
                  <Select
                    value={formData.category}
                    onValueChange={(value) =>
                      setFormData((prev) => ({ ...prev, category: value }))
                    }
                  >
                    <SelectTrigger className="border-2 focus:border-blue-400">
                      <SelectValue
                        placeholder={t("createQuiz.info.categoryPlaceholder")}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="general">
                        🌍 {t("dashboard.categories.general")}
                      </SelectItem>
                      <SelectItem value="science">
                        🔬 {t("dashboard.categories.science")}
                      </SelectItem>
                      <SelectItem value="math">
                        📊 {t("dashboard.categories.math")}
                      </SelectItem>
                      <SelectItem value="history">
                        📚 {t("dashboard.categories.history")}
                      </SelectItem>
                      <SelectItem value="geography">
                        🗺️ {t("dashboard.categories.geography")}
                      </SelectItem>
                      <SelectItem value="language">
                        💬 {t("dashboard.categories.language")}
                      </SelectItem>
                      <SelectItem value="technology">
                        💻 {t("dashboard.categories.technology")}
                      </SelectItem>
                      <SelectItem value="sports">
                        ⚽ {t("dashboard.categories.sports")}
                      </SelectItem>
                      <SelectItem value="entertainment">
                        🎬 {t("dashboard.categories.entertainment")}
                      </SelectItem>
                      <SelectItem value="business">
                        💼 {t("dashboard.categories.business")}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {/* language */}
                <div className="w-[50%]">
                  <Label
                    htmlFor="excel-language"
                    className="text-slate-700 font-medium"
                  >
                    {t("createQuiz.info.language")}
                  </Label>
                  <Select
                    value={formData.language}
                    onValueChange={(value) =>
                      setFormData((prev) => ({ ...prev, language: value }))
                    }
                  >
                    <SelectTrigger className="border-2 focus:border-blue-400">
                      <SelectValue
                        placeholder={t("createQuiz.info.languagePlaceholder")}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="id">
                        🇮🇩 {t("dashboard.languages.indonesian")}
                      </SelectItem>
                      <SelectItem value="en">
                        🇺🇸 {t("dashboard.languages.english")}
                      </SelectItem>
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
                    {t("createQuiz.generate.labels.visibility")}
                  </Label>
                  <div className="flex items-center justify-between px-4 py-2 bg-gradient-to-r from-slate-50 to-slate-100 rounded-xl border-2 border-slate-200">
                    <div className="flex items-center space-x-3">
                      {formData.is_public ? (
                        <Globe className="w-5 h-5 text-green-600" />
                      ) : (
                        <Lock className="w-5 h-5 text-slate-600" />
                      )}
                      <div>
                        <span className="text-sm font-semibold text-slate-800">
                          {formData.is_public
                            ? t("createQuiz.info.visibility.public")
                            : t("createQuiz.info.visibility.private")}
                        </span>
                      </div>
                    </div>
                    <Toggle
                      checked={formData.is_public}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          is_public: e.target.checked,
                        }))
                      }
                      size="large"
                    />
                  </div>
                </div>
              </div>
              {/* images */}
              <div className="">
                <Label className="text-slate-700 font-medium">Quiz Image</Label>
                <ImageUpload
                  imageUrl={formData.image_url}
                  onImageChange={(url) =>
                    setFormData((prev) => ({ ...prev, image_url: url }))
                  }
                  label=""
                  className="w-full max-w-md"
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6">
        {/* Right Column - File Upload */}
        <Card className="border border-slate-200">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Upload className="w-5 h-5 text-green-600" />
              <span>Upload Excel File</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="border-2 border-dashed border-slate-300 rounded-lg p-6 text-center hover:border-green-400 transition-colors">
              <Upload className="w-10 h-10 text-slate-400 mx-auto mb-3" />
              <p className="text-slate-600 mb-4">
                Drag and drop your Excel file here, or click to browse
              </p>
              <input
                type="file"
                accept=".xlsx,.xls"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    handleExcelImport(file);
                  }
                }}
                className="hidden"
                id="excel-upload"
              />
              <label
                htmlFor="excel-upload"
                className="inline-flex items-center space-x-2 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 cursor-pointer transition-colors"
              >
                <Upload className="w-4 h-4" />
                <span>Choose Excel File</span>
              </label>
            </div>
          </CardContent>
        </Card>
      </div>

      {questions.length > 0 && (
        <Alert>
          <CheckCircle className="h-4 w-4" />
          <AlertDescription>
            Successfully imported {questions.length} questions from Excel file!
          </AlertDescription>
        </Alert>
      )}
    </motion.div>
  );

  // Step 3b: Simple Questions Editor with Navigation
  const questionsPerPage = 20;
  const totalPages = Math.ceil(questions.length / questionsPerPage);
  const startIndex = currentPage * questionsPerPage;
  const endIndex = Math.min(startIndex + questionsPerPage, questions.length);
  const currentPageQuestions = questions.slice(startIndex, endIndex);

  const renderQuestionsStep = () => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <div className="flex flex-col sm:flex-row gap-2 sm:gap-0 sm:items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 mb-2">
            {selectedMethod === "ai"
              ? t("createQuiz.generate.editor.reviewEditQuestions")
              : selectedMethod === "excel"
              ? t("createQuiz.generate.editor.reviewImportedQuestions")
              : t("createQuiz.generate.editor.createQuestions")}
          </h2>
          <p className="text-slate-600">
            {selectedMethod === "ai"
              ? t("createQuiz.generate.wizard.reviewAIQuestions")
              : selectedMethod === "excel"
              ? t("createQuiz.generate.wizard.reviewImportedQuestions")
              : t("createQuiz.generate.wizard.buildManually")}
          </p>
        </div>

        <div className="flex items-center space-x-2">
          {selectedMethod === "manual" && (
            <Button
              onClick={() => setShowAIHelper(!showAIHelper)}
              variant="outline"
              className="flex items-center space-x-2 border-blue-500 text-blue-600 hover:bg-blue-50"
            >
              <Zap className="w-4 h-4" />
              <span>AI Helper</span>
            </Button>
          )}
          <Button
            onClick={addQuestion}
            className="flex items-center space-x-2 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 px-6 py-2.5 rounded-xl font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>{t("createQuiz.generate.editor.addQuestion")}</span>
          </Button>
        </div>
      </div>

      {/* AI Helper Panel for Manual Mode */}
      {selectedMethod === "manual" && showAIHelper && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl p-6 border border-blue-200"
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-blue-800 flex items-center space-x-2">
              <Zap className="w-5 h-5" />
              <span>AI Question Helper</span>
            </h3>
            <Button
              onClick={() => setShowAIHelper(false)}
              variant="ghost"
              size="sm"
              className="text-blue-600 hover:text-blue-800"
            >
              ×
            </Button>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Describe the question you want to create</Label>
              <Textarea
                placeholder="Example: Create a question about photosynthesis for middle school students..."
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                rows={3}
              />
            </div>

            <Button
              onClick={generateQuestionsWithAI}
              disabled={!aiPrompt.trim() || aiGenerating}
              className="w-full bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700"
            >
              {aiGenerating ? (
                <div className="flex items-center space-x-2">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  <span>Generating...</span>
                </div>
              ) : (
                <div className="flex items-center space-x-2">
                  <Zap className="w-4 h-4" />
                  <span>Generate Questions with AI</span>
                </div>
              )}
            </Button>
          </div>
        </motion.div>
      )}

      {/* Questions Editor */}
      {questions.length === 0 ? (
        <div className="text-center py-12">
          <FileText className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-slate-600 mb-2">
            {t("createQuiz.generate.editor.noQuestionsYet")}
          </h3>
          <p className="text-slate-500 mb-4">
            {selectedMethod === "manual"
              ? t("createQuiz.generate.editor.manualDescription")
              : t("createQuiz.generate.editor.noQuestionsDescription")}
          </p>
          {selectedMethod === "manual" && (
            <Button
              onClick={addQuestion}
              className="flex items-center space-x-2 mx-auto bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 px-6 py-2.5 rounded-xl font-semibold"
            >
              <Plus className="w-4 h-4" />
              <span>{t("createQuiz.generate.editor.addFirstQuestion")}</span>
            </Button>
          )}
        </div>
      ) : (
        <div className="flex flex-col md:grid md:grid-cols-12 gap-6">
          {/* Question Navigation Sidebar */}
          <div className="md:col-span-3">
            <Card className="border border-slate-200 sticky top-4">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center space-x-2">
                  <Route className="w-4 h-4 text-blue-600" />
                  <span>
                    {t("createQuiz.generate.editor.questionNavigator")}
                  </span>
                </CardTitle>
                <p className="text-xs text-slate-500">
                  Page {currentPage + 1} of {totalPages}
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Pagination Controls */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-between">
                    <Button
                      onClick={() => {
                        const newPage = Math.max(0, currentPage - 1);
                        setCurrentPage(newPage);
                        // Also update current question index to first question of the new page
                        setCurrentQuestionIndex(newPage * questionsPerPage);
                      }}
                      disabled={currentPage === 0}
                      variant="outline"
                      size="sm"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </Button>
                    <span className="text-xs text-slate-600">
                      {startIndex + 1}-{endIndex} of {questions.length}
                    </span>
                    <Button
                      onClick={() => {
                        const newPage = Math.min(
                          totalPages - 1,
                          currentPage + 1
                        );
                        setCurrentPage(newPage);
                        // Also update current question index to first question of the new page
                        setCurrentQuestionIndex(newPage * questionsPerPage);
                      }}
                      disabled={currentPage >= totalPages - 1}
                      variant="outline"
                      size="sm"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  {currentPageQuestions.map((question, pageIndex) => {
                    const globalIndex = startIndex + pageIndex;
                    return (
                      <motion.button
                        key={question.id}
                        onClick={() => navigateToQuestion(globalIndex)}
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        className={cn(
                          "w-8 h-8 rounded-lg border-2 flex items-center justify-center text-sm font-semibold transition-all",
                          currentQuestionIndex === globalIndex
                            ? "bg-green-500 text-white border-green-500 shadow-lg"
                            : question.question.trim() &&
                              question.answers.some(
                                (a, index) =>
                                  question.correct === index.toString()
                              ) &&
                              question.answers.every((a) => a.answer.trim())
                            ? "bg-green-100 text-green-700 border-green-300 hover:bg-green-200"
                            : "bg-slate-100 text-slate-600 border-slate-300 hover:bg-slate-200"
                        )}
                      >
                        {globalIndex + 1}
                      </motion.button>
                    );
                  })}
                </div>

                <div className="mt-4 space-y-2">
                  <div className="flex items-center space-x-2 text-xs">
                    <div className="w-3 h-3 rounded bg-green-500"></div>
                    <span className="text-slate-600">
                      {t("createQuiz.generate.editor.currentQuestion")}
                    </span>
                  </div>
                  <div className="flex items-center space-x-2 text-xs">
                    <div className="w-3 h-3 rounded bg-green-100 border border-green-300"></div>
                    <span className="text-slate-600">
                      {t("createQuiz.generate.editor.answeredQuestion")}
                    </span>
                  </div>
                  <div className="flex items-center space-x-2 text-xs">
                    <div className="w-3 h-3 rounded bg-slate-100 border border-slate-300"></div>
                    <span className="text-slate-600">
                      {t("createQuiz.generate.editor.unansweredQuestion")}
                    </span>
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t border-slate-200">
                  <div className="text-xs text-slate-500 space-y-1">
                    <div>
                      {t("createQuiz.generate.editor.progress")}:{" "}
                      {
                        questions.filter(
                          (q) =>
                            q.question.trim() &&
                            q.answers.some(
                              (a, index) => q.correct === index.toString()
                            ) &&
                            q.answers.every((a) => a.answer.trim())
                        ).length
                      }
                      /{questions.length}
                    </div>
                    <div className="w-full bg-slate-200 rounded-full h-2">
                      <div
                        className="bg-green-500 h-2 rounded-full transition-all duration-300"
                        style={{
                          width: `${
                            (questions.filter(
                              (q) =>
                                q.question.trim() &&
                                q.answers.some(
                                  (a, index) => q.correct === index.toString()
                                ) &&
                                q.answers.every((a) => a.answer.trim())
                            ).length /
                              questions.length) *
                            100
                          }%`,
                        }}
                      ></div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Current Question Editor */}
          <div className="md:col-span-9">
            {questions[currentQuestionIndex] && (
              <motion.div
                key={currentQuestionIndex}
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
                            {t("createQuiz.generate.editor.questionLabel")}{" "}
                            {currentQuestionIndex + 1}
                          </span>
                          <span className="block sm:hidden">
                            {currentQuestionIndex + 1}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center space-x-3">
                        <div className="flex items-center space-x-2">
                          <Label className="text-white text-sm font-medium">
                            {t("createQuiz.generate.editor.pointsLabel")}
                          </Label>
                          <Input
                            type="number"
                            min="1"
                            max="10000"
                            value={questions[currentQuestionIndex].points}
                            onChange={(e) =>
                              updateQuestion(
                                questions[currentQuestionIndex].id,
                                "points",
                                parseInt(e.target.value) || 10
                              )
                            }
                            className="w-20 h-8 text-center text-sm font-semibold bg-white/90 border-white/20 text-slate-800"
                          />
                        </div>
                        <Button
                          onClick={() =>
                            deleteQuestion(questions[currentQuestionIndex].id)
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
                        {t("createQuiz.generate.editor.questionLabel")}
                      </Label>
                      <div className="flex flex-col sm:flex-row items-center gap-4">
                        <div className="w-full sm:w-[70%]">
                          <Textarea
                            value={questions[currentQuestionIndex].question}
                            onChange={(e) =>
                              updateQuestion(
                                questions[currentQuestionIndex].id,
                                "question",
                                e.target.value
                              )
                            }
                            placeholder={t(
                              "createQuiz.generate.editor.questionPlaceholder"
                            )}
                            className="border-2 focus:border-green-400 transition-colors"
                            rows={2}
                          />
                        </div>
                        <div className="w-full sm:w-[30%]">
                          <CompactImageUpload
                            imageUrl={questions[currentQuestionIndex].image}
                            onImageChange={(url) =>
                              updateQuestion(
                                questions[currentQuestionIndex].id,
                                "image",
                                url
                              )
                            }
                            className="w-full"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Answer Options */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label className="text-slate-700 font-medium">
                          {t("createQuiz.generate.editor.answersLabel")}
                        </Label>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {questions[currentQuestionIndex].answers.map(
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
                                questions[currentQuestionIndex].correct ===
                                  answer.id
                                  ? "border-green-300 bg-green-50 shadow-sm"
                                  : "border-slate-200 bg-white hover:border-slate-300"
                              )}
                            >
                              {/* Answer Header */}
                              <div className="flex items-center justify-between mb-3">
                                <div className="flex items-center space-x-2">
                                  <div
                                    className="w-6 h-6 rounded-lg flex items-center justify-center text-white text-xs font-bold shadow-sm"
                                    style={{
                                      backgroundColor: answerColors[aIndex],
                                    }}
                                  >
                                    {String.fromCharCode(65 + aIndex)}
                                  </div>
                                  <div className="flex items-center space-x-2">
                                    <input
                                      type="radio"
                                      id={`correct-${answer.id}`}
                                      name={`correct-${questions[currentQuestionIndex].id}`}
                                      checked={
                                        questions[currentQuestionIndex]
                                          .correct === answer.id
                                      }
                                      onChange={() => {
                                        updateQuestion(
                                          questions[currentQuestionIndex].id,
                                          "correct",
                                          answer.id
                                        );
                                      }}
                                      className="text-green-600 focus:ring-green-500 w-3 h-3"
                                      aria-label={`Mark answer ${String.fromCharCode(
                                        65 + aIndex
                                      )} as correct`}
                                    />
                                    <Label
                                      htmlFor={`correct-${answer.id}`}
                                      className="text-xs font-medium text-slate-600 cursor-pointer"
                                    >
                                      {t(
                                        "createQuiz.generate.editor.correctLabel"
                                      )}
                                    </Label>
                                  </div>
                                </div>

                                {/* Add Image Button */}
                                <button
                                  type="button"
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
                                          const imageUrl = await uploadImage(
                                            file
                                          );
                                          updateAnswer(
                                            questions[currentQuestionIndex].id,
                                            answer.id,
                                            "image",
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
                                  title={`Add image to answer ${String.fromCharCode(
                                    65 + aIndex
                                  )}`}
                                  aria-label={`Add image to answer ${String.fromCharCode(
                                    65 + aIndex
                                  )}`}
                                >
                                  <Plus className="w-3 h-3" />
                                  <ImageIcon className="w-3 h-3" />
                                </button>
                              </div>

                              {/* Answer Text */}
                              <Input
                                value={answer.answer}
                                onChange={(e) =>
                                  updateAnswer(
                                    questions[currentQuestionIndex].id,
                                    answer.id,
                                    "answer",
                                    e.target.value
                                  )
                                }
                                placeholder={`Jawaban ${String.fromCharCode(
                                  65 + aIndex
                                )}`}
                                className="border-slate-300 focus:border-green-500 focus:ring-green-500 hover:border-green-300 rounded-lg h-9 text-xs transition-all duration-200"
                              />

                              {/* Answer Image Display */}
                              {/* Backward compatibility: support both 'img' and 'image' */}
                              {(answer.img ?? answer.image) && (
                                <div className="mt-2 relative">
                                  <div className="relative w-full h-20 rounded border border-slate-200 overflow-hidden bg-slate-50">
                                    <Image
                                      src={answer.img ?? answer.image}
                                      alt={`Answer ${String.fromCharCode(
                                        65 + aIndex
                                      )} image`}
                                      fill
                                      className="object-cover"
                                    />
                                    {/* Remove Image Button */}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateAnswer(
                                          questions[currentQuestionIndex].id,
                                          answer.id,
                                          "image",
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
                          navigateToQuestion(
                            Math.max(0, currentQuestionIndex - 1)
                          )
                        }
                        disabled={currentQuestionIndex === 0}
                        variant="outline"
                        className="flex items-center border-blue-500 text-blue-600 hover:bg-blue-50 hover:border-blue-600 shadow-md hover:shadow-lg transition-all duration-300 rounded-xl px-4 py-2.5 font-semibold"
                      >
                        <ChevronLeft className="w-4 h-4" />
                        <span className="hidden sm:block">
                          {t("createQuiz.generate.editor.previous")}
                        </span>
                      </Button>

                      <div className="text-sm text-slate-500">
                        {t("createQuiz.generate.editor.questionCounter", {
                          current: currentQuestionIndex + 1,
                          total: questions.length,
                        })}
                      </div>

                      <Button
                        onClick={() =>
                          navigateToQuestion(
                            Math.min(
                              questions.length - 1,
                              currentQuestionIndex + 1
                            )
                          )
                        }
                        disabled={currentQuestionIndex === questions.length - 1}
                        className="flex items-center sm:space-x-2 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 px-6 py-2.5 rounded-xl font-semibold"
                      >
                        <span className="hidden sm:block">
                          {t("createQuiz.generate.editor.next")}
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

  // Step 4: Preview
  const renderPreviewStep = () => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <div className="flex flex-col sm:flex-row gap-2 sm:gap-0 items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">
            {t("createQuiz.generate.preview.title")}
          </h2>
        </div>

        {/* Download Template and Export Buttons */}
        <div className="flex items-center gap-2">
          <Button
            onClick={downloadExcelTemplate}
            variant="outline"
            size="sm"
            className="flex items-center border-blue-300 text-blue-600 hover:bg-blue-50"
          >
            <Download className="w-4 h-4" />
            <span>{t("createQuiz.generate.buttons.template")}</span>
          </Button>

          <Button
            onClick={async () => {
              try {
                const { exportQuestionsToExcel } = await import(
                  "@/lib/excel-utils"
                );
                const quizData = {
                  title:
                    formData.title ||
                    t("createQuiz.generate.messages.exportedQuiz"),
                  description: formData.description || "",
                  category: formData.category,
                  language: formData.language,
                  questions: questions.map((q) => ({
                    id: q.id,
                    question_text: q.question,
                    points: q.points,
                    image_url: q.image,
                    answers: q.answers.map((a, index) => ({
                      id: a.id,
                      answer_text: a.answer,
                      is_correct: q.correct === a.id,
                      color: answerColors[index],
                      image_url: a.image,
                    })),
                  })),
                };
                await exportQuestionsToExcel(quizData);
                toast({
                  title: t("common.success"),
                  description: t(
                    "createQuiz.generate.messages.questionsExported",
                    {
                      count: questions.length,
                    }
                  ),
                  variant: "default",
                });
              } catch (error) {
                console.error("Export error:", error);
                toast({
                  title: t("common.error"),
                  description: t(
                    "createQuiz.generate.messages.failedExportQuestions"
                  ),
                  variant: "destructive",
                });
              }
            }}
            disabled={questions.length === 0}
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
          <div className="flex items-start space-x-4">
            {formData.image_url && (
              <div className="flex-shrink-0 w-20 h-20 rounded-lg overflow-hidden border border-slate-200">
                <Image
                  src={formData.image_url}
                  alt="Quiz image"
                  width={80}
                  height={80}
                  className="object-cover w-full h-full"
                />
              </div>
            )}
            <div className="flex-1">
              <CardTitle className="flex items-center justify-between">
                {formData.title}
              </CardTitle>
              <p className="text-slate-600 mt-2">{formData.description}</p>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
            <div className="bg-blue-50 rounded-lg p-3">
              <div className="text-xl font-bold text-blue-600">
                {questions.length}
              </div>
              <div className="text-xs text-slate-500">
                {t("createQuiz.generate.editor.questionsLabel")}
              </div>
            </div>
            <div className="bg-green-50 rounded-lg p-3">
              <div className="text-xl font-bold text-green-600 capitalize">
                {formData.category}
              </div>
              <div className="text-xs text-slate-500">
                {t("createQuiz.generate.labels.category")}
              </div>
            </div>
            <div className="bg-purple-50 rounded-lg p-3">
              <div className="text-xl font-bold text-purple-600">
                {formData.language.toUpperCase()}
              </div>
              <div className="text-xs text-slate-500">
                {t("createQuiz.generate.labels.language")}
              </div>
            </div>
            <div className="bg-orange-50 rounded-lg p-3">
              <div className="text-xl font-bold text-orange-600">
                {formData.is_public
                  ? t("createQuiz.generate.labels.public")
                  : t("createQuiz.generate.labels.private")}
              </div>
              <div className="text-xs text-slate-500">
                {t("createQuiz.generate.labels.visibility")}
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
            <span>{t("createQuiz.generate.preview.questionsPreview")}</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="max-h-96 overflow-y-auto space-y-4">
            {questions.length > 0 ? (
              questions.map((question, index) => (
                <div
                  key={question.id}
                  className="border border-slate-200 rounded-lg p-4 bg-slate-50/50"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <div className="flex items-start space-x-3">
                        <div className="font-medium text-slate-800 flex-1">
                          {index + 1}. {question.question}
                          {/* Backward compatibility: support both 'img' and 'image' */}
                          {(question.img ?? question.image) && (
                            <div className="flex-shrink-0 w-12 h-12 rounded overflow-hidden border border-slate-300">
                              <Image
                                src={question.img ?? question.image}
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
                          style={{ backgroundColor: answerColors[answerIndex] }}
                        >
                          {String.fromCharCode(65 + answerIndex)}
                        </div>
                        {answer.image && (
                          <div className="w-6 h-6 rounded overflow-hidden border border-slate-300 flex-shrink-0">
                            <Image
                              src={answer.image}
                              alt="Answer image"
                              width={24}
                              height={24}
                              className="object-cover w-full h-full"
                            />
                          </div>
                        )}
                        <span className="flex-1">{answer.answer}</span>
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
                <p>{t("createQuiz.generate.preview.noQuestionsPreview")}</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );

  const renderStepContent = () => {
    if (selectedMethod === "manual") {
      // Manual flow: Method -> Info -> Questions -> Preview
      switch (currentStep) {
        case 0:
          return renderMethodStep();
        case 1:
          return renderInfoStep();
        case 2:
          return renderQuestionsStep();
        case 3:
          return renderPreviewStep();
        default:
          return renderMethodStep();
      }
    } else {
      // AI/Excel flow: Method -> Generate/Import -> Edit Questions -> Preview
      switch (currentStep) {
        case 0:
          return renderMethodStep();
        case 1:
          if (selectedMethod === "ai") return renderGenerateStep();
          return renderImportStep();
        case 2:
          return renderQuestionsStep();
        case 3:
          return renderPreviewStep();
        default:
          return renderMethodStep();
      }
    }
  };

  return (
    <QuizPageWithLoading>
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100">
        {/* Header */}
        <header className="bg-white/80 backdrop-blur-sm border-b border-slate-200 top-0 ">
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
              {t("createQuiz.generate.editor.createNewQuiz")}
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
                          {isCompleted || isPast ? (
                            <motion.div
                              initial={{ scale: 0 }}
                              animate={{ scale: 1 }}
                              transition={{
                                type: "spring",
                                stiffness: 500,
                                damping: 30,
                              }}
                            >
                              <CheckCircle className="w-7 h-7" />
                            </motion.div>
                          ) : (
                            <Icon className="w-7 h-7 relative z-10" />
                          )}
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
                      width: `${
                        (currentStep / (wizardSteps.length - 1)) * 100
                      }%`,
                    }}
                    transition={{ duration: 0.8, ease: "easeInOut" }}
                  />
                  <motion.div
                    className="absolute inset-0 bg-gradient-to-r from-blue-400/50 via-purple-400/50 to-indigo-400/50 rounded-full blur-sm"
                    initial={{ width: "0%" }}
                    animate={{
                      width: `${
                        (currentStep / (wizardSteps.length - 1)) * 100
                      }%`,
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
              <div className="relative p-8 pb-6">{renderStepContent()}</div>

              {/* Enhanced Navigation Footer */}
              <div className="relative px-8 pb-6 bg-gradient-to-r from-slate-50/80 to-slate-100/80 backdrop-blur-sm border-t border-white/20">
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
                      <ChevronLeft className="w-5 h-5" />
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
                        <ChevronRight className="w-5 h-5" />
                      </Button>
                    </motion.div>
                  ) : (
                    <motion.div
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                    >
                      <Button
                        onClick={handleSubmit}
                        disabled={loading || isSubmitting}
                        className={`flex items-center space-x-2 px-6 py-3 rounded-2xl transition-all duration-300 ${
                          loading || isSubmitting
                            ? "bg-gray-400 cursor-not-allowed opacity-70"
                            : "bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 shadow-lg shadow-green-500/25 hover:shadow-xl hover:shadow-green-500/30"
                        }`}
                      >
                        {loading || isSubmitting ? (
                          <>
                            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                            <span className="font-medium">
                              {isSubmitting ? "Menyimpan..." : "Loading..."}
                            </span>
                          </>
                        ) : (
                          <>
                            <CheckCircle className="w-5 h-5" />
                            <span className="font-medium">Save</span>
                          </>
                        )}
                      </Button>
                    </motion.div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        </div>

        {/* Validation Dialog */}
        <Dialog
          open={showValidationDialog}
          onOpenChange={setShowValidationDialog}
        >
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center space-x-2 text-red-600">
                <AlertTriangle className="w-6 h-6" />
                <span>Validasi Soal Gagal</span>
              </DialogTitle>
              <DialogDescription>
                Terdapat {validationIssues.length} soal yang belum memenuhi
                ketentuan. Silakan perbaiki soal-soal berikut:
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 mt-4">
              {validationIssues.map((issue) => (
                <Card
                  key={issue.questionIndex}
                  className="border-red-200 bg-red-50"
                >
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center space-x-2">
                      <XCircle className="w-5 h-5 text-red-600" />
                      <span>Soal Nomor {issue.questionNumber}</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="list-disc list-inside space-y-1 text-sm text-red-800">
                      {issue.issues.map((issueText, idx) => (
                        <li key={idx}>{issueText}</li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              ))}
            </div>

            <DialogFooter className="mt-6">
              <Button
                variant="outline"
                onClick={() => setShowValidationDialog(false)}
              >
                Tutup
              </Button>
              <Button
                onClick={handleFixValidation}
                className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700"
              >
                <Edit className="w-4 h-4 mr-2" />
                Perbaiki Soal
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </QuizPageWithLoading>
  );
}

export default function CreateQuizPage() {
  return <CreateQuizWizard />;
}

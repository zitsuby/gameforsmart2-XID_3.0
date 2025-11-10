"use client";

import type React from "react";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/lib/supabase";
import { batchInsertQuiz, sequentialInsertQuiz, verifyDatabaseSchema, type QuizData } from "@/lib/quiz-batch-insert";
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
} from "lucide-react";
import Link from "next/link";
import { Alert, AlertDescription } from "@/components/ui/alert";
import ImageUpload from "@/components/ui/image-upload";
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

// Types
type Answer = {
  id: string;
  answer_text: string;
  is_correct: boolean;
  color: string;
  image_url: string | null;
};

type Question = {
  id: string;
  question_text: string;
  time_limit: number;
  points: number;
  image_url: string | null;
  answers: Answer[];
  explanation?: string;
};

const defaultQuestion: Question = {
  id: crypto.randomUUID(),
  question_text: "",
  time_limit: 20,
  points: 10,
  image_url: null,
  answers: [
    { id: crypto.randomUUID(), answer_text: "", is_correct: true, color: "#e74c3c", image_url: null },
    { id: crypto.randomUUID(), answer_text: "", is_correct: false, color: "#3498db", image_url: null },
    { id: crypto.randomUUID(), answer_text: "", is_correct: false, color: "#2ecc71", image_url: null },
    { id: crypto.randomUUID(), answer_text: "", is_correct: false, color: "#f1c40f", image_url: null },
  ],
};

function CreateQuizWizard() {
  const { user } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const { t } = useI18n();
  
  // Wizard state
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [aiGenerating, setAiGenerating] = useState(false);
  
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
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiOptions, setAiOptions] = useState({
    generateMetadata: true,
    questionCount: 5,
    randomizeCorrectAnswer: true,
    selectedModel: "x-ai/grok-4-fast:free",
  });
  
  const [availableModels, setAvailableModels] = useState<any>(null);
  const [loadingModels, setLoadingModels] = useState(false);

  // Wizard steps configuration
  const wizardSteps = [
    {
      id: "info",
      title: "Quiz Information",
      description: "Basic quiz details",
      icon: Info,
      completed: formData.title.trim().length > 0 && formData.description.trim().length > 0
    },
    {
      id: "generate",
      title: "AI Generation",
      description: "Generate questions with AI",
      icon: Wand2,
      completed: questions.length > 0
    },
    {
      id: "questions",
      title: "Edit Questions",
      description: "Review and edit questions",
      icon: FileText,
      completed: questions.length > 0 && questions.every(q => q.question_text.trim().length > 0)
    },
    {
      id: "preview",
      title: "Preview & Save",
      description: "Final review and save",
      icon: CheckCircle,
      completed: false
    }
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

  // Fetch available models
  const fetchAvailableModels = async () => {
    if (loadingModels || availableModels) return;
    
    setLoadingModels(true);
    try {
      const response = await fetch('/api/ai/models');
      if (response.ok) {
        const data = await response.json();
        setAvailableModels(data);
      }
    } catch (error) {
      console.error('Error fetching models:', error);
    } finally {
      setLoadingModels(false);
    }
  };

  // Generate questions with AI
  const generateQuestionsWithAI = async () => {
    if (!aiPrompt.trim()) return;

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
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to generate questions");
      }

      // Apply metadata if generated
      if (data.metadata && aiOptions.generateMetadata) {
        setFormData((prev) => ({
          ...prev,
          title: data.metadata.title || prev.title,
          description: data.metadata.description || prev.description,
          category: data.metadata.category || prev.category,
          language: data.metadata.language || prev.language,
        }));
      }

      // Transform questions
      const generatedQuestions = data.questions.map((q: any) => ({
        ...defaultQuestion,
        id: crypto.randomUUID(),
        question_text: q.question_text,
        image_url: q.image_url || null,
        answers: q.answers.map((a: any, index: number) => ({
          ...defaultQuestion.answers[index],
          id: crypto.randomUUID(),
          answer_text: a.answer_text,
          is_correct: a.is_correct,
        })),
      }));

      setQuestions(generatedQuestions);
      setAiPrompt("");
      
      toast({
        title: "Success",
        description: `${generatedQuestions.length} questions generated successfully`,
        variant: "default",
      });

      // Auto-advance to next step
      setTimeout(() => {
        nextStep();
      }, 1000);

    } catch (error) {
      console.error("Error generating questions:", error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to generate questions",
        variant: "destructive",
      });
    } finally {
      setAiGenerating(false);
    }
  };

  // Save quiz
  const handleSubmit = async () => {
    if (!user) {
      toast({
        title: "Error",
        description: "You must be logged in to create a quiz",
        variant: "destructive",
      });
      return;
    }

    if (questions.length === 0) {
      toast({
        title: "Error",
        description: "Please add at least one question",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const quizData: QuizData = {
        title: formData.title,
        description: formData.description,
        is_public: formData.is_public,
        category: formData.category,
        language: formData.language,
        image_url: formData.image_url,
        created_by: user.id,
        questions: questions.map(q => ({
          question_text: q.question_text,
          time_limit: q.time_limit,
          points: q.points,
          image_url: q.image_url,
          explanation: q.explanation,
          answers: q.answers.map(a => ({
            answer_text: a.answer_text,
            is_correct: a.is_correct,
            color: a.color,
            image_url: a.image_url,
          })),
        })),
      };

      const result = await batchInsertQuiz(quizData);
      
      toast({
        title: "Success",
        description: "Quiz created successfully",
        variant: "default",
      });

      router.push('/dashboard');
    } catch (error) {
      console.error("Error creating quiz:", error);
      toast({
        title: "Error",
        description: "Failed to create quiz",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAvailableModels();
  }, []);

  // Step 1: Quiz Information
  const renderInfoStep = () => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <div>
        <h2 className="text-2xl font-bold text-slate-800 mb-2">Quiz Information</h2>
        <p className="text-slate-600">Let's start with the basic details of your quiz</p>
      </div>

      <div className="grid gap-6">
        <div className="space-y-2">
          <Label htmlFor="title">Quiz Title *</Label>
          <Input
            id="title"
            placeholder="Enter an engaging title for your quiz"
            value={formData.title}
            onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
            className="text-lg"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="description">Description *</Label>
          <Textarea
            id="description"
            placeholder="Describe what your quiz is about..."
            value={formData.description}
            onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
            rows={4}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="category">Category</Label>
            <Select
              value={formData.category}
              onValueChange={(value) => setFormData(prev => ({ ...prev, category: value }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="general">General</SelectItem>
                <SelectItem value="science">Science</SelectItem>
                <SelectItem value="math">Mathematics</SelectItem>
                <SelectItem value="history">History</SelectItem>
                <SelectItem value="geography">Geography</SelectItem>
                <SelectItem value="language">Language</SelectItem>
                <SelectItem value="technology">Technology</SelectItem>
                <SelectItem value="sports">Sports</SelectItem>
                <SelectItem value="entertainment">Entertainment</SelectItem>
                <SelectItem value="business">Business</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="language">Language</Label>
            <Select
              value={formData.language}
              onValueChange={(value) => setFormData(prev => ({ ...prev, language: value }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select language" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="id">Indonesian</SelectItem>
                <SelectItem value="en">English</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
          <div className="flex items-center space-x-3">
            {formData.is_public ? (
              <Globe className="w-5 h-5 text-green-600" />
            ) : (
              <Lock className="w-5 h-5 text-slate-600" />
            )}
            <div>
              <div className="font-medium">
                {formData.is_public ? "Public Quiz" : "Private Quiz"}
              </div>
              <div className="text-sm text-slate-600">
                {formData.is_public 
                  ? "Anyone can find and play this quiz"
                  : "Only you can access this quiz"
                }
              </div>
            </div>
          </div>
          <Switch
            checked={formData.is_public}
            onCheckedChange={(checked) => setFormData(prev => ({ ...prev, is_public: checked }))}
          />
        </div>
      </div>
    </motion.div>
  );

  // Step 2: AI Generation
  const renderGenerateStep = () => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <div>
        <h2 className="text-2xl font-bold text-slate-800 mb-2">Generate with AI</h2>
        <p className="text-slate-600">Describe your quiz and let AI create questions for you</p>
      </div>

      <div className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="prompt">Quiz Description</Label>
          <Textarea
            id="prompt"
            placeholder="Example: Create a quiz about Indonesian history with 10 multiple choice questions, focusing on important events..."
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            rows={4}
            className="resize-none"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label>Auto-fill Metadata</Label>
            <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
              <span className="text-sm">Generate title & description</span>
              <Switch
                checked={aiOptions.generateMetadata}
                onCheckedChange={(checked) =>
                  setAiOptions((prev) => ({ ...prev, generateMetadata: checked }))
                }
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Number of Questions</Label>
            <div className="p-3 bg-slate-50 rounded-lg">
              <div className="flex justify-between mb-2">
                <span className="text-sm">Questions</span>
                <span className="font-bold text-blue-600">{aiOptions.questionCount}</span>
              </div>
              <Slider
                min={5}
                max={50}
                step={5}
                value={[aiOptions.questionCount]}
                onValueChange={(value) =>
                  setAiOptions((prev) => ({ ...prev, questionCount: value[0] }))
                }
              />
              <div className="flex justify-between text-xs text-slate-500 mt-1">
                <span>5</span>
                <span>50</span>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label>AI Model</Label>
            {availableModels ? (
              <Select
                value={aiOptions.selectedModel}
                onValueChange={(value) =>
                  setAiOptions((prev) => ({ ...prev, selectedModel: value }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select AI model" />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(availableModels.models.gemini).map(([modelId, modelInfo]: [string, any]) => (
                    <SelectItem key={modelId} value={modelId}>
                      <div className="flex items-center space-x-2">
                        <span>{modelId}</span>
                        {modelInfo.recommended && (
                          <span className="bg-green-100 text-green-800 text-xs px-2 py-1 rounded-full">
                            Recommended
                          </span>
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <div className="p-3 bg-slate-50 rounded-lg animate-pulse">
                <div className="h-4 bg-slate-200 rounded"></div>
              </div>
            )}
          </div>
        </div>

        <Button
          onClick={generateQuestionsWithAI}
          disabled={!aiPrompt.trim() || aiGenerating}
          className="w-full h-12 text-lg bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700"
        >
          {aiGenerating ? (
            <div className="flex items-center space-x-2">
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
              <span>Generating Questions...</span>
            </div>
          ) : (
            <div className="flex items-center space-x-2">
              <Wand2 className="w-5 h-5" />
              <span>Generate with AI</span>
            </div>
          )}
        </Button>
      </div>
    </motion.div>
  );

  // Step 3: Questions (simplified for now)
  const renderQuestionsStep = () => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <div>
        <h2 className="text-2xl font-bold text-slate-800 mb-2">Review Questions</h2>
        <p className="text-slate-600">Review and edit your generated questions</p>
      </div>

      <div className="space-y-4">
        {questions.map((question, index) => (
          <Card key={question.id} className="border border-slate-200">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">Question {index + 1}</CardTitle>
                <div className="text-sm text-slate-500">
                  {question.time_limit}s • {question.points} points
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <p className="text-slate-700">{question.question_text}</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {question.answers.map((answer, answerIndex) => (
                    <div
                      key={answer.id}
                      className={cn(
                        "p-3 rounded-lg border",
                        answer.is_correct
                          ? "bg-green-50 border-green-200 text-green-800"
                          : "bg-slate-50 border-slate-200"
                      )}
                    >
                      <div className="flex items-center space-x-2">
                        <div
                          className="w-4 h-4 rounded-full"
                          style={{ backgroundColor: answer.color }}
                        />
                        <span>{answer.answer_text}</span>
                        {answer.is_correct && (
                          <CheckCircle className="w-4 h-4 text-green-600" />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </motion.div>
  );

  // Step 4: Preview
  const renderPreviewStep = () => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <div>
        <h2 className="text-2xl font-bold text-slate-800 mb-2">Preview & Save</h2>
        <p className="text-slate-600">Final review before creating your quiz</p>
      </div>

      <Card className="border border-slate-200">
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            {formData.title}
            <div className="flex items-center space-x-2">
              {formData.is_public ? (
                <Globe className="w-5 h-5 text-green-600" />
              ) : (
                <Lock className="w-5 h-5 text-slate-600" />
              )}
            </div>
          </CardTitle>
          <p className="text-slate-600">{formData.description}</p>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
            <div>
              <div className="text-2xl font-bold text-blue-600">{questions.length}</div>
              <div className="text-sm text-slate-500">Questions</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-green-600">{formData.category}</div>
              <div className="text-sm text-slate-500">Category</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-purple-600">{formData.language.toUpperCase()}</div>
              <div className="text-sm text-slate-500">Language</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-orange-600">
                {formData.is_public ? "Public" : "Private"}
              </div>
              <div className="text-sm text-slate-500">Visibility</div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Button
        onClick={handleSubmit}
        disabled={loading}
        className="w-full h-12 text-lg bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700"
      >
        {loading ? (
          <div className="flex items-center space-x-2">
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
            <span>Creating Quiz...</span>
          </div>
        ) : (
          <div className="flex items-center space-x-2">
            <CheckCircle className="w-5 h-5" />
            <span>Create Quiz</span>
          </div>
        )}
      </Button>
    </motion.div>
  );

  const renderStepContent = () => {
    switch (currentStep) {
      case 0:
        return renderInfoStep();
      case 1:
        return renderGenerateStep();
      case 2:
        return renderQuestionsStep();
      case 3:
        return renderPreviewStep();
      default:
        return renderInfoStep();
    }
  };

  return (
    <QuizPageWithLoading>
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100">
        {/* Header */}
        <header className="bg-white/80 backdrop-blur-sm border-b border-slate-200 sticky top-0 z-40">
          <div className="container mx-auto px-4 py-4">
            <div className="flex items-center justify-between">
              <Link href="/dashboard" className="flex items-center space-x-2 text-slate-600 hover:text-slate-800">
                <ArrowLeft className="w-5 h-5" />
                <span>Back to Dashboard</span>
              </Link>
              <div className="text-sm text-slate-500">
                Step {currentStep + 1} of {wizardSteps.length}
              </div>
            </div>
          </div>
        </header>

        <div className="container mx-auto px-4 py-8">
          {/* Wizard Header */}
          <div className="max-w-4xl mx-auto mb-8">
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-center mb-8"
            >
              <h1 className="text-3xl font-bold text-slate-800 mb-2">Create New Quiz</h1>
              <p className="text-slate-600">Follow the steps to create an engaging quiz</p>
            </motion.div>

            {/* Wizard Progress Steps */}
            <div className="relative">
              <div className="flex items-center justify-between mb-8">
                {wizardSteps.map((step, index) => {
                  const Icon = step.icon;
                  const isActive = currentStep === index;
                  const isCompleted = step.completed;
                  const isPast = currentStep > index;
                  
                  return (
                    <div key={step.id} className="flex flex-col items-center relative z-10">
                      <motion.button
                        onClick={() => goToStep(index)}
                        disabled={index > currentStep + 1}
                        whileHover={{ scale: isActive ? 1 : 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        className={cn(
                          "w-12 h-12 rounded-full flex items-center justify-center mb-2 transition-all duration-300 shadow-lg",
                          isActive 
                            ? "bg-gradient-to-r from-blue-500 to-indigo-600 text-white shadow-blue-500/30" 
                            : isCompleted || isPast
                            ? "bg-green-500 text-white shadow-green-500/30"
                            : "bg-white text-slate-400 shadow-slate-200 hover:shadow-slate-300"
                        )}
                      >
                        {isCompleted || isPast ? (
                          <CheckCircle className="w-5 h-5" />
                        ) : (
                          <Icon className="w-5 h-5" />
                        )}
                      </motion.button>
                      <div className="text-center max-w-20">
                        <div className={cn(
                          "text-sm font-medium mb-1",
                          isActive ? "text-blue-600" : isCompleted || isPast ? "text-green-600" : "text-slate-500"
                        )}>
                          {step.title}
                        </div>
                        <div className="text-xs text-slate-400 hidden sm:block">
                          {step.description}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Progress Line */}
              <div className="absolute top-6 left-6 right-6 h-0.5 bg-slate-200 -z-0">
                <motion.div
                  className="h-full bg-gradient-to-r from-blue-500 to-indigo-600"
                  initial={{ width: "0%" }}
                  animate={{ width: `${(currentStep / (wizardSteps.length - 1)) * 100}%` }}
                  transition={{ duration: 0.5, ease: "easeInOut" }}
                />
              </div>
            </div>
          </div>

          {/* Wizard Content */}
          <div className="max-w-4xl mx-auto">
            <motion.div
              key={currentStep}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
              className="bg-white rounded-2xl shadow-xl border border-slate-200/50 overflow-hidden"
            >
              <div className="p-8">
                {renderStepContent()}
              </div>

              {/* Navigation Footer */}
              <div className="px-8 py-4 bg-slate-50 border-t border-slate-200">
                <div className="flex justify-between">
                  <Button
                    onClick={prevStep}
                    disabled={currentStep === 0}
                    variant="outline"
                    className="flex items-center space-x-2"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Previous</span>
                  </Button>

                  {currentStep < wizardSteps.length - 1 ? (
                    <Button
                      onClick={nextStep}
                      disabled={!wizardSteps[currentStep].completed}
                      className="flex items-center space-x-2 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  ) : (
                    <Button
                      onClick={handleSubmit}
                      disabled={loading}
                      className="flex items-center space-x-2 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700"
                    >
                      <CheckCircle className="w-4 h-4" />
                      <span>Create Quiz</span>
                    </Button>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </QuizPageWithLoading>
  );
}

export default function CreateQuizPage() {
  return <CreateQuizWizard />;
}

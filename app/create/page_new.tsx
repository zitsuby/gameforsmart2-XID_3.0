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
import { batchInsertQuiz, type QuizData } from "@/lib/quiz-batch-insert";
import { ArrowLeft, Slack, Globe, Lock, Info, Plus, Trash2, Brain, Image as ImageIcon } from "lucide-react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Slider } from "@/components/ui/slider";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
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
import {
  Dialog,
  DialogContent,
  DialogClose,
} from "@/components/ui/dialog";
import { QuizPageWithLoading } from "@/components/ui/page-with-loading";

/**
 * @author: @kokonutui
 * @description: AI Text Loading
 * @version: 1.0.0
 * @date: 2025-06-26
 * @license: MIT
 * @website: https://kokonutui.com
 * @github: https://github.com/kokonut-labs/kokonutui
 */
function AITextLoading({
    texts = [
        "Thinking...",
        "Processing...",
        "Analyzing...",
        "Computing...",
        "Almost...",
    ],
    className,
    interval = 1500,
}: {
    texts?: string[];
    className?: string;
    interval?: number;
}) {
    const [currentTextIndex, setCurrentTextIndex] = useState(0);

    useEffect(() => {
        const timer = setInterval(() => {
            setCurrentTextIndex((prevIndex) => (prevIndex + 1) % texts.length);
        }, interval);

        return () => clearInterval(timer);
    }, [interval, texts.length]);

    return (
        <div className="flex items-center justify-center">
            <motion.div
                className="relative px-4 py-2 w-full"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.4 }}
            >
                <AnimatePresence mode="wait">
                    <motion.div
                        key={currentTextIndex}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{
                            opacity: 1,
                            y: 0,
                            backgroundPosition: ["200% center", "-200% center"],
                        }}
                        exit={{ opacity: 0, y: -20 }}
                        transition={{
                            opacity: { duration: 0.3 },
                            y: { duration: 0.3 },
                            backgroundPosition: {
                                duration: 2.5,
                                ease: "linear",
                                repeat: Infinity,
                            },
                        }}
                        className={cn(
                            "flex justify-center text-base font-medium bg-gradient-to-r from-neutral-950 via-neutral-400 to-neutral-950 dark:from-white dark:via-neutral-600 dark:to-white bg-[length:200%_100%] bg-clip-text text-transparent whitespace-nowrap min-w-max",
                            className
                        )}
                    >
                        {texts[currentTextIndex]}
                    </motion.div>
                </AnimatePresence>
            </motion.div>
        </div>
    );
}

const categories = [
  { value: "general", label: "Umum" },
  { value: "science", label: "Sains" },
  { value: "math", label: "Matematika" },
  { value: "history", label: "Sejarah" },
  { value: "geography", label: "Geografi" },
  { value: "language", label: "Bahasa" },
  { value: "technology", label: "Teknologi" },
  { value: "sports", label: "Olahraga" },
  { value: "entertainment", label: "Hiburan" },
  { value: "business", label: "Bisnis" },
];

const languages = [
  { value: "en", label: "Inggris" },
  { value: "id", label: "Indonesia" },
];

type Question = {
  id: string;
  question_text: string;
  time_limit: number;
  points: number;
  image_url: string | null;
  answers: Answer[];
};

type Answer = {
  id: string;
  answer_text: string;
  is_correct: boolean;
  color: string;
  image_url: string | null;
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

const defaultColors = ["#e74c3c", "#3498db", "#2ecc71", "#f1c40f"];

function CreateQuizPageContent() {
  const { user } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [activeTab, setActiveTab] = useState("info");
  const [selectedQuestionIndex, setSelectedQuestionIndex] = useState(0);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [questionToDelete, setQuestionToDelete] = useState<string | null>(null);
  const [skipDeleteConfirmation, setSkipDeleteConfirmation] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    is_public: false,
    category: "general",
    language: "id",
  });
  const [questions, setQuestions] = useState<Question[]>([]);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiOptions, setAiOptions] = useState({
    generateMetadata: true,
    questionCount: 50,
    randomizeCorrectAnswer: true,
  });
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setLoading(true);
    try {
      // Prepare quiz data for batch insert
      const quizData: QuizData = {
        title: formData.title,
        description: formData.description || undefined,
        creator_id: user.id,
        is_public: formData.is_public,
        category: formData.category,
        language: formData.language,
        questions: questions.map(question => ({
          question_text: question.question_text,
          time_limit: question.time_limit,
          points: question.points,
          image_url: question.image_url,
          answers: question.answers.map(answer => ({
            answer_text: answer.answer_text,
            is_correct: answer.is_correct,
            color: answer.color,
            image_url: answer.image_url,
          })),
        })),
      };

      // Use batch insert for better performance
      const { quiz } = await batchInsertQuiz(quizData);
      
      router.push(`/dashboard`);
      toast({
        title: "Berhasil",
        description: "Quiz berhasil dibuat",
        variant: "default",
      });
    } catch (error) {
      console.error("Error creating quiz:", error);
      toast({
        title: "Gagal",
        description: "Gagal membuat quiz. Silakan coba lagi.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field: string, value: string | boolean) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const addQuestion = () => {
    setQuestions((prev) => [...prev, { ...defaultQuestion, id: crypto.randomUUID() }]);
  };

  const removeQuestion = (id: string) => {
    if (skipDeleteConfirmation) {
      setQuestions((prev) => prev.filter((q) => q.id !== id));
    } else {
      setQuestionToDelete(id);
      setShowDeleteConfirm(true);
    }
  };

  const confirmDeleteQuestion = () => {
    if (questionToDelete) {
      setQuestions((prev) => prev.filter((q) => q.id !== questionToDelete));
      setQuestionToDelete(null);
      setShowDeleteConfirm(false);
    }
  };

  const updateQuestion = (id: string, field: string, value: string | number | null) => {
    setQuestions((prev) =>
      prev.map((q) => (q.id === id ? { ...q, [field]: value } : q))
    );
  };

  const updateAnswer = (questionId: string, answerId: string, field: string, value: string | boolean | null) => {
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

  const addAnswer = (questionId: string) => {
    setQuestions((prev) =>
      prev.map((q) =>
        q.id === questionId
          ? {
              ...q,
              answers: [
                ...q.answers,
                {
                  id: crypto.randomUUID(),
                  answer_text: "",
                  is_correct: false,
                  color: defaultColors[q.answers.length % defaultColors.length],
                  image_url: null,
                },
              ],
            }
          : q
      )
    );
  };

  const removeAnswer = (questionId: string, answerId: string) => {
    setQuestions((prev) =>
      prev.map((q) =>
        q.id === questionId
          ? {
              ...q,
              answers: q.answers.filter((a) => a.id !== answerId),
            }
          : q
      )
    );
  };

  const generateQuestionsWithAI = async () => {
    if (!aiPrompt.trim()) return;
    
    setAiGenerating(true);
    try {
      // Panggil API untuk menghasilkan pertanyaan dengan Cohere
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
        }),
      });

      let data;
      try {
        // Ambil data JSON langsung
        data = await response.json();
        
        // Periksa status response
        if (!response.ok) {
          console.error("Response error:", data);
          throw new Error(data.error || "Gagal menghasilkan pertanyaan dari AI");
        }
        
        // Validasi struktur data
        if (!data.questions || !Array.isArray(data.questions) || data.questions.length === 0) {
          console.error("Invalid data structure:", data);
          throw new Error("Struktur data tidak valid dari server");
        }
      } catch (error) {
        // Tangani error parsing JSON
        console.error("Error processing response:", error);
        throw new Error("Gagal memproses respons dari server");
      }
      
      // Terapkan metadata jika dihasilkan
      if (data.metadata && aiOptions.generateMetadata) {
        setFormData(prev => ({
          ...prev,
          title: data.metadata.title || prev.title,
          description: data.metadata.description || prev.description,
          category: data.metadata.category || prev.category,
          language: data.metadata.language || prev.language,
        }));
      }
      
      // Transform hasil dari API ke format yang dibutuhkan
      const generatedQuestions = data.questions.map((q: any) => {
        // Shuffle answers if randomizeCorrectAnswer is true
        let answers = [...q.answers];
        if (aiOptions.randomizeCorrectAnswer) {
          // Mengacak urutan jawaban
          answers = answers.sort(() => Math.random() - 0.5);
        }
        
        return {
          id: crypto.randomUUID(),
          question_text: q.question_text,
          time_limit: 20,
          points: 1000,
          answers: answers.map((a: any, index: number) => ({
            id: crypto.randomUUID(),
            answer_text: a.answer_text,
            is_correct: a.is_correct,
            color: defaultColors[index % defaultColors.length],
          })),
        };
      });
      
      setQuestions((prev) => [...prev, ...generatedQuestions]);
      
      if (aiOptions.generateMetadata) {
        setActiveTab("questions");
      }
      
      setAiPrompt("");
      toast({
        title: "Berhasil",
        description: `${generatedQuestions.length} pertanyaan telah dihasilkan`,
        variant: "default",
      });
    } catch (error) {
      console.error("Error generating questions:", error);
      toast({
        title: "Gagal",
        description: error instanceof Error ? error.message : "Gagal menghasilkan pertanyaan. Silakan coba lagi.",
        variant: "destructive",
      });
    } finally {
      setAiGenerating(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50">
      {/* Modern Header */}
      <header className="bg-white/80 backdrop-blur-sm shadow-sm border-b border-slate-200/60 sticky top-0 z-40">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Link href="/dashboard">
                <Button variant="ghost" className="text-slate-600 hover:bg-slate-100 hover:text-slate-800 transition-all duration-200">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Kembali
                </Button>
              </Link>
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/20">
                  <Slack className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-slate-800">Buat Quiz Baru</h1>
                  <p className="text-sm text-slate-500">Rancang quiz interaktif dengan AI</p>
                </div>
              </div>
            </div>
            
            {/* Progress Indicator */}
            <div className="hidden md:flex items-center space-x-2 bg-white rounded-full px-4 py-2 shadow-sm border border-slate-200">
              <div className="flex items-center space-x-3">
                <div className={`w-2 h-2 rounded-full transition-colors duration-300 ${activeTab === 'info' ? 'bg-indigo-500' : 'bg-slate-300'}`} />
                <div className={`w-2 h-2 rounded-full transition-colors duration-300 ${activeTab === 'generate' ? 'bg-indigo-500' : 'bg-slate-300'}`} />
                <div className={`w-2 h-2 rounded-full transition-colors duration-300 ${activeTab === 'questions' ? 'bg-indigo-500' : 'bg-slate-300'}`} />
              </div>
              <span className="text-sm text-slate-600 ml-2">
                {activeTab === 'info' && 'Informasi'}
                {activeTab === 'generate' && 'Generate AI'}
                {activeTab === 'questions' && 'Pertanyaan'}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Image Preview Dialog */}
      <Dialog open={!!previewImage} onOpenChange={() => setPreviewImage(null)}>
        <DialogContent className="max-w-3xl p-0 overflow-hidden bg-black/80">
          <div className="relative w-full h-full flex items-center justify-center">
            {previewImage && (
              <img 
                src={previewImage} 
                alt="Preview" 
                className="max-h-[80vh] max-w-full object-contain"
              />
            )}
            <DialogClose className="absolute top-2 right-2 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-accent data-[state=open]:text-muted-foreground">
              <Button variant="outline" size="icon" className="h-8 w-8 bg-white/20 border-0">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-white">
                  <path d="M18 6 6 18"></path>
                  <path d="m6 6 12 12"></path>
                </svg>
              </Button>
            </DialogClose>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={showDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Pertanyaan</AlertDialogTitle>
            <AlertDialogDescription>
              Apakah Anda yakin ingin menghapus pertanyaan ini? Tindakan ini tidak dapat dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex items-center space-x-2 py-2">
            <Switch
              id="skip-confirmation"
              checked={skipDeleteConfirmation}
              onCheckedChange={setSkipDeleteConfirmation}
            />
            <Label htmlFor="skip-confirmation" className="text-sm text-gray-600">
              Jangan ingatkan lagi
            </Label>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setShowDeleteConfirm(false)}>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeleteQuestion} className="bg-red-600 hover:bg-red-700">
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Main Content */}
      <main className="container mx-auto px-6 py-6">
        <div className="max-w-7xl mx-auto">
          {/* Modern Tab Navigation */}
          <div className="flex flex-col lg:flex-row gap-6">
            {/* Tab Navigation - Vertical for large screens */}
            <div className="lg:w-64 lg:flex-shrink-0">
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-2">
                <nav className="space-y-1">
                  <button
                    onClick={() => setActiveTab('info')}
                    className={`w-full flex items-center px-4 py-3 text-left rounded-xl transition-all duration-200 ${
                      activeTab === 'info'
                        ? 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white shadow-lg shadow-indigo-500/20'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-800'
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center mr-3 ${
                      activeTab === 'info' ? 'bg-white/20' : 'bg-indigo-100'
                    }`}>
                      <Info className={`w-4 h-4 ${activeTab === 'info' ? 'text-white' : 'text-indigo-600'}`} />
                    </div>
                    <div>
                      <div className="font-medium">Informasi Quiz</div>
                      <div className={`text-xs ${activeTab === 'info' ? 'text-white/80' : 'text-slate-500'}`}>
                        Detail dasar quiz
                      </div>
                    </div>
                  </button>
                  
                  <button
                    onClick={() => setActiveTab('generate')}
                    className={`w-full flex items-center px-4 py-3 text-left rounded-xl transition-all duration-200 ${
                      activeTab === 'generate'
                        ? 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white shadow-lg shadow-indigo-500/20'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-800'
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center mr-3 ${
                      activeTab === 'generate' ? 'bg-white/20' : 'bg-purple-100'
                    }`}>
                      <Brain className={`w-4 h-4 ${activeTab === 'generate' ? 'text-white' : 'text-purple-600'}`} />
                    </div>
                    <div>
                      <div className="font-medium">Generate AI</div>
                      <div className={`text-xs ${activeTab === 'generate' ? 'text-white/80' : 'text-slate-500'}`}>
                        Buat dengan   
                      </div>
                    </div>
                  </button>
                  
                  <button
                    onClick={() => setActiveTab('questions')}
                    className={`w-full flex items-center px-4 py-3 text-left rounded-xl transition-all duration-200 ${
                      activeTab === 'questions'
                        ? 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white shadow-lg shadow-indigo-500/20'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-800'
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center mr-3 ${
                      activeTab === 'questions' ? 'bg-white/20' : 'bg-green-100'
                    }`}>
                      <Slack className={`w-4 h-4 ${activeTab === 'questions' ? 'text-white' : 'text-green-600'}`} />
                    </div>
                    <div>
                      <div className="font-medium">Pertanyaan</div>
                      <div className={`text-xs ${activeTab === 'questions' ? 'text-white/80' : 'text-slate-500'}`}>
                        {questions.length > 0 ? `${questions.length} soal` : 'Belum ada soal'}
                      </div>
                    </div>
                  </button>
                </nav>
              </div>
              
              {/* Quiz Preview Sidebar - hanya tampil di tab questions */}
              {activeTab === 'questions' && questions.length > 0 && (
                <div className="mt-6 bg-white rounded-2xl shadow-sm border border-slate-200 p-4">
                  <h3 className="font-semibold text-slate-800 mb-3">Preview Quiz</h3>
                  <div className="space-y-2">
                    <div className="text-sm text-slate-600">
                      <span className="font-medium">{formData.title || 'Judul Quiz'}</span>
                    </div>
                    <div className="text-xs text-slate-500">
                      {formData.category} • {questions.length} pertanyaan
                    </div>
                    <div className="text-xs text-slate-500">
                      {formData.is_public ? 'Public' : 'Private'}
                    </div>
                  </div>
                  
                  {/* Question Navigator */}
                  <div className="mt-4">
                    <div className="text-sm font-medium text-slate-700 mb-2">Navigasi Soal</div>
                    <div className="grid grid-cols-4 gap-1 max-h-32 overflow-y-auto">
                      {questions.map((_, index) => (
                        <button
                          key={index}
                          onClick={() => {
                            setSelectedQuestionIndex(index);
                            const element = document.getElementById(`question-${questions[index].id}`);
                            if (element) {
                              element.scrollIntoView({ behavior: 'smooth', block: 'start' });
                            }
                          }}
                          className={`w-8 h-8 rounded-lg text-xs font-medium transition-all duration-200 ${
                            selectedQuestionIndex === index
                              ? 'bg-indigo-500 text-white shadow-md'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {index + 1}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
            
            {/* Main Content Area */}
            <div className="flex-1 min-h-[calc(100vh-12rem)]">
              <div className="h-full">
                {/* Tab Content - Info */}
                {activeTab === 'info' && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
                    className="h-full"
                  >
                    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 h-full overflow-hidden">
                      <div className="p-6 border-b border-slate-100">
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-xl flex items-center justify-center">
                            <Info className="w-5 h-5 text-white" />
                          </div>
                          <div>
                            <h2 className="text-xl font-bold text-slate-800">Informasi Quiz</h2>
                            <p className="text-sm text-slate-500">Setup detail dasar untuk quiz Anda</p>
                          </div>
                        </div>
                      </div>
                      
                      <div className="p-6 overflow-y-auto" style={{ height: 'calc(100% - 88px)' }}>
                        <form className="space-y-6">
                          {/* Title */}
                          <div className="space-y-2">
                            <Label htmlFor="title" className="text-slate-700 font-medium flex items-center">
                              Judul Quiz <span className="text-red-500 ml-1">*</span>
                            </Label>
                            <Input
                              id="title"
                              placeholder="Masukkan judul quiz yang menarik..."
                              value={formData.title}
                              onChange={(e) => handleInputChange("title", e.target.value)}
                              required
                              className="border-slate-300 focus:border-indigo-500 focus:ring-indigo-500 rounded-xl h-12"
                            />
                          </div>

                          {/* Description */}
                          <div className="space-y-2">
                            <Label htmlFor="description" className="text-slate-700 font-medium">
                              Deskripsi (Opsional)
                            </Label>
                            <Textarea
                              id="description"
                              placeholder="Jelaskan tentang quiz ini untuk membantu pemain memahami topiknya..."
                              value={formData.description}
                              onChange={(e) => handleInputChange("description", e.target.value)}
                              rows={4}
                              className="border-slate-300 focus:border-indigo-500 focus:ring-indigo-500 rounded-xl resize-none"
                            />
                          </div>

                          {/* Category & Language in cards */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                              <Label htmlFor="category" className="text-slate-700 font-medium block mb-3">
                                Kategori
                              </Label>
                              <Select
                                value={formData.category}
                                onValueChange={(value) => handleInputChange("category", value)}
                              >
                                <SelectTrigger className="border-slate-300 focus:border-indigo-500 focus:ring-indigo-500 rounded-lg h-11">
                                  <SelectValue placeholder="Pilih kategori" />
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

                            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                              <Label htmlFor="language" className="text-slate-700 font-medium block mb-3">
                                Bahasa
                              </Label>
                              <Select
                                value={formData.language}
                                onValueChange={(value) => handleInputChange("language", value)}
                              >
                                <SelectTrigger className="border-slate-300 focus:border-indigo-500 focus:ring-indigo-500 rounded-lg h-11">
                                  <SelectValue placeholder="Pilih bahasa" />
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

                          {/* Public/Private Toggle */}
                          <div className="bg-gradient-to-r from-indigo-50 to-purple-50 rounded-xl p-6 border border-indigo-200">
                            <div className="flex items-start justify-between">
                              <div className="space-y-2">
                                <div className="flex items-center space-x-2">
                                  {formData.is_public ? (
                                    <Globe className="w-5 h-5 text-indigo-600" />
                                  ) : (
                                    <Lock className="w-5 h-5 text-slate-600" />
                                  )}
                                  <Label htmlFor="is_public" className="text-base font-semibold text-slate-800">
                                    {formData.is_public ? 'Quiz Public' : 'Quiz Private'}
                                  </Label>
                                </div>
                                <p className="text-sm text-slate-600 max-w-md">
                                  {formData.is_public 
                                    ? 'Quiz dapat dilihat dan dimainkan oleh semua pengguna'
                                    : 'Hanya Anda yang dapat melihat dan menghost quiz ini'
                                  }
                                </p>
                              </div>
                              <Switch
                                id="is_public"
                                checked={formData.is_public}
                                onCheckedChange={(checked) => handleInputChange("is_public", checked)}
                                className="data-[state=checked]:bg-indigo-500"
                              />
                            </div>
                          </div>

                          {/* Navigation Buttons */}
                          <div className="flex justify-between pt-4">
                            <Link href="/dashboard">
                              <Button
                                type="button"
                                variant="outline"
                                className="border-slate-300 text-slate-700 hover:bg-slate-50 rounded-xl h-12 px-6"
                              >
                                Batal
                              </Button>
                            </Link>
                            <Button
                              type="button"
                              disabled={!formData.title.trim()}
                              onClick={() => setActiveTab("generate")}
                              className="bg-gradient-to-r from-indigo-500 to-purple-500 text-white hover:from-indigo-600 hover:to-purple-600 shadow-lg shadow-indigo-500/20 rounded-xl h-12 px-8"
                            >
                              Lanjut ke Generate AI
                            </Button>
                          </div>
                        </form>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* Tab Content - Generate AI */}
                {activeTab === 'generate' && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
                    className="h-full"
                  >
                    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 h-full overflow-hidden">
                      <div className="p-6 border-b border-slate-100">
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 bg-gradient-to-r from-purple-500 to-pink-500 rounded-xl flex items-center justify-center">
                            <Brain className="w-5 h-5 text-white" />
                          </div>
                          <div>
                            <h2 className="text-xl font-bold text-slate-800">Generate dengan    AI</h2>
                            <p className="text-sm text-slate-500">Buat pertanyaan quiz menggunakan kecerdasan buatan</p>
                          </div>
                        </div>
                      </div>
                      
                      <div className="p-6 overflow-y-auto" style={{ height: 'calc(100% - 88px)' }}>
                        <div className="space-y-6">
                          {/* AI Prompt Input */}
                          <div className="space-y-3">
                            <Label htmlFor="ai-prompt" className="text-slate-700 font-medium">
                              Jelaskan Quiz yang Ingin Dibuat
                            </Label>
                            <Textarea
                              id="ai-prompt"
                              placeholder="Contoh: Buat quiz tentang sejarah Indonesia dengan 10 pertanyaan pilihan ganda, fokus pada peristiwa penting..."
                              value={aiPrompt}
                              onChange={(e) => setAiPrompt(e.target.value)}
                              rows={5}
                              className="border-slate-300 focus:border-purple-500 focus:ring-purple-500 rounded-xl resize-none"
                            />
                          </div>
                          
                          {/* AI Options */}
                          <div className="bg-gradient-to-r from-purple-50 to-pink-50 rounded-xl p-6 border border-purple-200 space-y-4">
                            <h3 className="font-semibold text-slate-800 flex items-center">
                              <Brain className="w-4 h-4 mr-2 text-purple-600" />
                              Pengaturan AI
                            </h3>
                            
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                              {/* Generate Metadata */}
                              <div className="bg-white rounded-lg p-4 shadow-sm border border-purple-100">
                                <div className="flex items-center justify-between mb-2">
                                  <Label htmlFor="generate-metadata" className="text-sm font-medium text-slate-800">
                                    Auto-isi Metadata
                                  </Label>
                                  <Switch
                                    id="generate-metadata"
                                    checked={aiOptions.generateMetadata}
                                    onCheckedChange={(checked) =>
                                      setAiOptions((prev) => ({ ...prev, generateMetadata: checked }))
                                    }
                                    className="data-[state=checked]:bg-purple-500"
                                  />
                                </div>
                                <p className="text-xs text-slate-500">
                                     akan membuat judul, deskripsi, dan memilih kategori
                                </p>
                              </div>

                              {/* Question Count */}
                              <div className="bg-white rounded-lg p-4 shadow-sm border border-purple-100">
                                <div className="flex items-center justify-between mb-2">
                                  <Label htmlFor="question-count" className="text-sm font-medium text-slate-800">
                                    Jumlah Pertanyaan
                                  </Label>
                                  <span className="text-sm font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
                                    {aiOptions.questionCount}
                                  </span>
                                </div>
                                <Slider
                                  id="question-count"
                                  min={5}
                                  max={50}
                                  step={5}
                                  value={[aiOptions.questionCount]}
                                  onValueChange={(value) =>
                                    setAiOptions((prev) => ({ ...prev, questionCount: value[0] }))
                                  }
                                  className="py-2"
                                />
                                <div className="flex justify-between text-xs text-slate-500 mt-1">
                                  <span>5</span>
                                  <span>50</span>
                                </div>
                              </div>

                              {/* Randomize Answers */}
                              <div className="bg-white rounded-lg p-4 shadow-sm border border-purple-100">
                                <div className="flex items-center justify-between mb-2">
                                  <Label htmlFor="randomize-answers" className="text-sm font-medium text-slate-800">
                                    Acak Jawaban
                                  </Label>
                                  <Switch
                                    id="randomize-answers"
                                    checked={aiOptions.randomizeCorrectAnswer}
                                    onCheckedChange={(checked) =>
                                      setAiOptions((prev) => ({ ...prev, randomizeCorrectAnswer: checked }))
                                    }
                                    className="data-[state=checked]:bg-purple-500"
                                  />
                                </div>
                                <p className="text-xs text-slate-500">
                                  Posisi jawaban benar akan diacak
                                </p>
                              </div>
                            </div>
                          </div>
                          
                          {/* Generate Button */}
                          <div className="text-center">
                            <Button
                              onClick={generateQuestionsWithAI}
                              disabled={aiGenerating || !aiPrompt.trim()}
                              className="bg-gradient-to-r from-purple-500 to-pink-500 text-white hover:from-purple-600 hover:to-pink-600 shadow-lg shadow-purple-500/20 rounded-xl h-14 px-8 text-base font-semibold"
                            >
                              {aiGenerating ? (
                                <AITextLoading 
                                  texts={["   berpikir...", "Menganalisis topik...", "Membuat pertanyaan...", "Hampir selesai..."]} 
                                  interval={2000}
                                />
                              ) : (
                                <span className="flex items-center">
                                  <Brain className="w-5 h-5 mr-2" />
                                  Generate Quiz dengan    AI
                                </span>
                              )}
                            </Button>
                          </div>

                          {/* Navigation */}
                          <div className="flex justify-between pt-4">
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => setActiveTab("info")}
                              className="border-slate-300 text-slate-700 hover:bg-slate-50 rounded-xl h-12 px-6"
                            >
                              Kembali
                            </Button>
                            <Button
                              type="button"
                              onClick={() => setActiveTab("questions")}
                              className="bg-gradient-to-r from-indigo-500 to-purple-500 text-white hover:from-indigo-600 hover:to-purple-600 shadow-lg shadow-indigo-500/20 rounded-xl h-12 px-8"
                            >
                              Lihat Pertanyaan ({questions.length})
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* Tab Content - Questions (sementara placeholder) */}
                {activeTab === 'questions' && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
                    className="h-full"
                  >
                    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 h-full overflow-hidden">
                      <div className="p-6 border-b border-slate-100">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-3">
                            <div className="w-10 h-10 bg-gradient-to-r from-green-500 to-teal-500 rounded-xl flex items-center justify-center">
                              <Slack className="w-5 h-5 text-white" />
                            </div>
                            <div>
                              <h2 className="text-xl font-bold text-slate-800">Pertanyaan Quiz</h2>
                              <p className="text-sm text-slate-500">
                                {questions.length > 0 ? `${questions.length} pertanyaan` : 'Belum ada pertanyaan'}
                              </p>
                            </div>
                          </div>
                          <Button
                            onClick={addQuestion}
                            className="bg-gradient-to-r from-green-500 to-teal-500 hover:from-green-600 hover:to-teal-600 text-white shadow-lg shadow-green-500/20 rounded-xl h-10 px-4"
                            size="sm"
                          >
                            <Plus className="w-4 h-4 mr-2" /> Tambah Soal
                          </Button>
                        </div>
                      </div>
                      
                      <div className="p-6">
                        <div className="text-center text-slate-500">
                          <p>Tab Questions akan kita design ulang di tahap berikutnya...</p>
                          <div className="mt-4 flex justify-center space-x-4">
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => setActiveTab("generate")}
                              className="border-slate-300 text-slate-700 hover:bg-slate-50 rounded-xl h-12 px-6"
                            >
                              Kembali ke Generate
                            </Button>
                            <Button
                              onClick={handleSubmit}
                              disabled={loading || !formData.title.trim()}
                              className="bg-gradient-to-r from-indigo-500 to-purple-500 text-white hover:from-indigo-600 hover:to-purple-600 shadow-lg shadow-indigo-500/20 rounded-xl h-12 px-8"
                            >
                              {loading ? (
                                <AITextLoading 
                                  texts={["Menyimpan...", "Memproses data...", "Hampir selesai..."]} 
                                  interval={1500}
                                />
                              ) : (
                                "Buat Quiz"
                              )}
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function CreateQuizPage() {
  return (
    <QuizPageWithLoading 
      animation="scaleRotate"
      customLoadingMessage="Memuat halaman buat quiz..."
    >
      <CreateQuizPageContent />
    </QuizPageWithLoading>
  );
}
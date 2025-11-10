"use client";

import type React from "react";

import { useState } from "react";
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
import { ArrowLeft, Globe, Lock, Plus, Trash2, Brain, Image as ImageIcon } from "lucide-react";
import Link from "next/link";
import ImageUpload from "@/components/ui/image-upload";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { QuizPageWithLoading } from "@/components/ui/page-with-loading";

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
  points: 1000,
  image_url: null,
  answers: [
    { id: crypto.randomUUID(), answer_text: "", is_correct: true, color: "#e74c3c", image_url: null },
    { id: crypto.randomUUID(), answer_text: "", is_correct: false, color: "#3498db", image_url: null },
    { id: crypto.randomUUID(), answer_text: "", is_correct: false, color: "#2ecc71", image_url: null },
    { id: crypto.randomUUID(), answer_text: "", is_correct: false, color: "#f1c40f", image_url: null },
  ],
};

const answerColors = ["#e74c3c", "#3498db", "#2ecc71", "#f1c40f"];

function CreateQuizPageContent() {
  const { user } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    is_public: false,
    category: "general",
    language: "id",
  });
  const [questions, setQuestions] = useState<Question[]>([]);
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setLoading(true);
    try {
      // Prepare quiz data for batch insert
      const quizData: QuizData = {
          title: formData.title,
          description: formData.description || null,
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

  const removeQuestion = (index: number) => {
    setQuestions((prev) => prev.filter((_, i) => i !== index));
  };

  const updateQuestion = (index: number, field: string, value: string | number | null) => {
    setQuestions((prev) =>
      prev.map((q, i) => (i === index ? { ...q, [field]: value } : q))
    );
  };

  const updateAnswer = (questionIndex: number, answerIndex: number, field: string, value: string | boolean | null) => {
    setQuestions((prev) =>
      prev.map((q, qi) => {
        if (qi === questionIndex) {
          const updatedAnswers = q.answers.map((a, ai) => {
            if (ai === answerIndex) {
              if (field === "is_correct" && value === true) {
                // Set all other answers to false first
                const resetAnswers = q.answers.map(answer => ({ ...answer, is_correct: false }));
                return { ...resetAnswers[ai], [field]: value };
              }
              return { ...a, [field]: value };
            }
            if (field === "is_correct" && value === true) {
              return { ...a, is_correct: false };
            }
            return a;
          });
          return { ...q, answers: updatedAnswers };
        }
        return q;
      })
    );
  };  


  const addAnswer = (questionIndex: number) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i === questionIndex && q.answers.length < 4) {
          const newAnswer: Answer = {
                  id: crypto.randomUUID(),
                  answer_text: "",
                  is_correct: false,
            color: answerColors[q.answers.length] || "#e74c3c",
                  image_url: null,
          };
          return { ...q, answers: [...q.answers, newAnswer] };
            }
        return q;
      })
    );
  };

  const removeAnswer = (questionIndex: number, answerIndex: number) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i === questionIndex && q.answers.length > 2) {
          return { ...q, answers: q.answers.filter((_, ai) => ai !== answerIndex) };
        }
        return q;
      })
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50">
      <main className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="flex items-center gap-4 mb-8">
              <Link href="/dashboard">
              <Button variant="outline" size="sm" className="gap-2">
                <ArrowLeft className="w-4 h-4" />
                  Kembali
                </Button>
              </Link>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              Buat Quiz Baru
            </h1>
            </div>
            
          <form onSubmit={handleSubmit} className="space-y-8">
            {/* Basic Info Card */}
            <Card className="bg-white/80 backdrop-blur-sm border-blue-200 shadow-lg">
              <CardHeader className="bg-gradient-to-r from-blue-500 to-purple-600 text-white rounded-t-lg">
                <CardTitle className="text-xl">Informasi Dasar</CardTitle>
              </CardHeader>
                <CardContent className="p-6">
                <div className="space-y-6">
                    {/* Title */}
                    <div className="space-y-2">
                      <Label htmlFor="title" className="text-gray-700 font-medium">
                        Judul Quiz *
                      </Label>
                      <Input
                        id="title"
                        placeholder="Masukkan judul quiz..."
                        value={formData.title}
                        onChange={(e) => handleInputChange("title", e.target.value)}
                        required
                        className="border-blue-300 focus:border-blue-500 focus:ring-blue-500"
                      />
                    </div>

                    {/* Description */}
                    <div className="space-y-2">
                      <Label htmlFor="description" className="text-gray-700 font-medium">
                        Deskripsi (Opsional)
                      </Label>
                      <Textarea
                        id="description"
                        placeholder="Jelaskan tentang quiz ini..."
                        value={formData.description}
                        onChange={(e) => handleInputChange("description", e.target.value)}
                        rows={3}
                        className="border-blue-300 focus:border-blue-500 focus:ring-blue-500"
                      />
                    </div>

                  {/* Category */}
                      <div className="space-y-2">
                    <Label className="text-gray-700 font-medium">
                      Kategori *
                        </Label>
                        <Select
                          value={formData.category}
                          onValueChange={(value) => handleInputChange("category", value)}
                      required
                        >
                          <SelectTrigger className="border-blue-300 focus:border-blue-500 focus:ring-blue-500">
                        <SelectValue placeholder="Pilih kategori quiz" />
                          </SelectTrigger>
                          <SelectContent>
                        <SelectItem value="science">Sains</SelectItem>
                        <SelectItem value="mathematics">Matematika</SelectItem>
                        <SelectItem value="history">Sejarah</SelectItem>
                        <SelectItem value="geography">Geografi</SelectItem>
                        <SelectItem value="literature">Sastra</SelectItem>
                        <SelectItem value="sports">Olahraga</SelectItem>
                        <SelectItem value="entertainment">Hiburan</SelectItem>
                        <SelectItem value="technology">Teknologi</SelectItem>
                        <SelectItem value="general">Pengetahuan Umum</SelectItem>
                        <SelectItem value="other">Lainnya</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                  {/* Language */}
                      <div className="space-y-2">
                    <Label className="text-gray-700 font-medium">
                      Bahasa *
                        </Label>
                        <Select
                          value={formData.language}
                          onValueChange={(value) => handleInputChange("language", value)}
                      required
                        >
                          <SelectTrigger className="border-blue-300 focus:border-blue-500 focus:ring-blue-500">
                        <SelectValue placeholder="Pilih bahasa quiz" />
                          </SelectTrigger>
                          <SelectContent>
                        <SelectItem value="id">Bahasa Indonesia</SelectItem>
                        <SelectItem value="en">English</SelectItem>
                          </SelectContent>
                        </Select>
                    </div>

                  {/* Visibility */}
                  <div className="flex items-center justify-between p-4 border border-blue-200 rounded-lg bg-blue-50">
                    <div className="flex items-center gap-3">
                              {formData.is_public ? (
                        <Globe className="w-5 h-5 text-blue-600" />
                              ) : (
                        <Lock className="w-5 h-5 text-gray-600" />
                              )}
                      <div>
                        <div className="font-medium text-gray-900">
                          {formData.is_public ? "Quiz Publik" : "Quiz Privat"}
                            </div>
                        <div className="text-sm text-gray-600">
                          {formData.is_public
                            ? "Semua orang bisa melihat dan bermain quiz ini"
                            : "Hanya Anda yang bisa melihat quiz ini"}
                          </div>
                    </div>
                    </div>
                    <Switch
                      checked={formData.is_public}
                      onCheckedChange={(checked) => handleInputChange("is_public", checked)}
                    />
                  </div>
                </div>
                </CardContent>
              </Card>

            {/* Questions Section */}
            <Card className="bg-white/80 backdrop-blur-sm border-blue-200 shadow-lg">
              <CardHeader className="bg-gradient-to-r from-purple-500 to-blue-600 text-white rounded-t-lg">
                <CardTitle className="flex items-center gap-2 text-xl">
                  <Brain className="w-6 h-6" />
                  Soal-soal Quiz
                </CardTitle>
                </CardHeader>
              <CardContent className="p-6">
                <div className="space-y-6">
                  {/* Add Question Button */}
                        <Button
                    type="button"
                    onClick={addQuestion}
                    className="w-full border-2 border-dashed border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100 hover:border-blue-400 transition-all duration-200"
                          variant="outline"
                  >
                    <Plus className="w-5 h-5 mr-2" />
                    Tambah Soal Baru
                        </Button>

                  {/* Questions List */}
                      {questions.length === 0 ? (
                    <div className="text-center py-12 text-gray-500">
                      <Brain className="w-16 h-16 mx-auto mb-4 opacity-50" />
                      <p className="text-lg">Belum ada soal yang ditambahkan</p>
                      <p className="text-sm">Klik tombol di atas untuk mulai menambah soal</p>
                        </div>
                      ) : (
                    <div className="space-y-6">
                      {questions.map((question, qIndex) => (
                          <div
                            key={question.id}
                          className="border border-gray-200 rounded-lg p-6 bg-gray-50 hover:bg-gray-100 transition-colors"
                        >
                          {/* Question Header */}
                          <div className="flex justify-between items-start mb-4">
                            <h3 className="text-lg font-semibold text-gray-800">
                              Soal {qIndex + 1}
                              </h3>
                              <Button
                              type="button"
                              variant="outline"
                                size="sm"
                              onClick={() => removeQuestion(qIndex)}
                              className="text-red-600 border-red-300 hover:bg-red-50"
                              >
                              <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>

                              {/* Question Text */}
                          <div className="space-y-2 mb-4">
                            <Label className="text-gray-700 font-medium">
                              Pertanyaan *
                                </Label>
                                <Textarea
                              placeholder="Masukkan pertanyaan..."
                                  value={question.question_text}
                                  onChange={(e) =>
                                updateQuestion(qIndex, "question_text", e.target.value)
                                  }
                              rows={3}
                              className="border-gray-300 focus:border-blue-500 focus:ring-blue-500"
                                />
                              </div>

                          {/* Question Settings */}
                          <div className="grid grid-cols-2 gap-4 mb-4">
                            <div className="space-y-2">
                              <Label className="text-gray-700 font-medium">
                                Waktu (detik)
                                  </Label>
                                  <Input
                                    type="number"
                                    min="5"
                                max="300"
                                    value={question.time_limit}
                                    onChange={(e) =>
                                      updateQuestion(
                                    qIndex,
                                        "time_limit",
                                    parseInt(e.target.value)
                                      )
                                    }
                                className="border-gray-300 focus:border-blue-500 focus:ring-blue-500"
                                  />
                                </div>
                            <div className="space-y-2">
                              <Label className="text-gray-700 font-medium">
                                Points
                                  </Label>
                                  <Input
                                    type="number"
                                min="100"
                                max="2000"
                                step="100"
                                    value={question.points}
                                    onChange={(e) =>
                                  updateQuestion(qIndex, "points", parseInt(e.target.value))
                                }
                                className="border-gray-300 focus:border-blue-500 focus:ring-blue-500"
                                  />
                                </div>
                              </div>

                          {/* Question Image Upload */}
                          <div className="mb-4">
                            <Label className="text-gray-700 font-medium mb-2 block">
                              <ImageIcon className="w-4 h-4 inline mr-1" />
                              Gambar Soal (Opsional)
                            </Label>
                            <ImageUpload
                              onImageChange={(imageUrl) => {
                                updateQuestion(qIndex, "image_url", imageUrl);
                              }}
                              imageUrl={question.image_url}
                              className="w-full"
                            />
                          </div>

                              {/* Answers */}
                              <div className="space-y-3">
                            <Label className="text-gray-700 font-medium">
                              Pilihan Jawaban *
                            </Label>
                                {question.answers.map((answer, aIndex) => (
                                  <div
                                    key={answer.id}
                                className={`p-4 border-2 rounded-lg transition-all ${
                                  answer.is_correct
                                    ? "border-green-400 bg-green-50"
                                    : "border-gray-300 bg-white"
                                }`}
                              >
                                <div className="flex items-start gap-3">
                                  <div className="flex items-center gap-2 mt-1">
                                    <input
                                      type="radio"
                                      name={`correct-${qIndex}`}
                                      checked={answer.is_correct}
                                      onChange={() =>
                                        updateAnswer(qIndex, aIndex, "is_correct", true)
                                      }
                                      className="w-4 h-4 text-green-600"
                                      aria-label={`Mark answer ${String.fromCharCode(65 + aIndex)} as correct`}
                                    />
                                    <div
                                      className="w-6 h-6 rounded border-2"
                                      style={{ backgroundColor: answer.color }}
                                    />
                                  </div>
                                  <div className="flex-1 space-y-3">
                                      <Input
                                      placeholder={`Jawaban ${String.fromCharCode(65 + aIndex)}`}
                                        value={answer.answer_text}
                                        onChange={(e) =>
                                        updateAnswer(qIndex, aIndex, "answer_text", e.target.value)
                                      }
                                      className="border-gray-300 focus:border-blue-500 focus:ring-blue-500"
                                    />
                                    
                                    {/* Answer Image Upload */}
                                    <div>
                                      <Label className="text-sm text-gray-600 mb-1 block">
                                        <ImageIcon className="w-3 h-3 inline mr-1" />
                                        Gambar Jawaban (Opsional)
                                      </Label>
                                      <ImageUpload
                                        onImageChange={(imageUrl) => {
                                          updateAnswer(qIndex, aIndex, "image_url", imageUrl);
                                        }}
                                        imageUrl={answer.image_url}
                                        className="w-full"
                                      />
                                    </div>
                                  </div>
                                        <Button
                                          type="button"
                                          variant="outline"
                                          size="sm"
                                    onClick={() => removeAnswer(qIndex, aIndex)}
                                    disabled={question.answers.length <= 2}
                                    className="text-red-600 border-red-300 hover:bg-red-50 mt-1"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                        </Button>
                                      </div>
                                      
                                {/* Color Options */}
                                <div className="flex gap-2 mt-3 ml-9">
                                  {answerColors.map((color) => (
                                    <button
                                      key={color}
                                      type="button"
                                      className={`w-6 h-6 rounded border-2 ${
                                        answer.color === color ? "border-gray-800" : "border-gray-300"
                                      }`}
                                      style={{ backgroundColor: color }}
                                      onClick={() => updateAnswer(qIndex, aIndex, "color", color)}
                                      aria-label={`Set answer color to ${color}`}
                                    />
                                  ))}
                                    </div>
                                  </div>
                                ))}
                            
                            {/* Add Answer Button */}
                                  <Button
                              type="button"
                                    variant="outline"
                              onClick={() => addAnswer(qIndex)}
                              disabled={question.answers.length >= 4}
                              className="w-full border-dashed border-gray-300 text-gray-600 hover:bg-gray-50"
                            >
                              <Plus className="w-4 h-4 mr-2" />
                              Tambah Pilihan Jawaban
                                  </Button>
                              </div>
                            </div>
                      ))}
                          </div>
                      )}
                    </div>
              </CardContent>
            </Card>

                  {/* Submit Button */}
            <div className="flex justify-end">
                    <Button
                type="submit"
                disabled={loading || !formData.title || questions.length === 0}
                className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white px-8"
              >
                {loading ? "Menyimpan..." : "Buat Quiz"}
                    </Button>
                  </div>
          </form>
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

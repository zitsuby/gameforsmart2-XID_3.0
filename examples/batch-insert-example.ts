// Contoh penggunaan Batch Insert untuk Quiz
import { batchInsertQuiz, batchInsertQuestions, batchInsertQuizWithChunking, type QuizData, type QuizQuestion } from '@/lib/quiz-batch-insert';

// Contoh 1: Membuat quiz sederhana dengan batch insert
export async function createSimpleQuiz(userId: string) {
  const quizData: QuizData = {
    title: "Quiz Matematika Dasar",
    description: "Quiz tentang operasi dasar matematika",
    creator_id: userId,
    is_public: true,
    category: "mathematics",
    language: "id",
    questions: [
      {
        question_text: "Berapa hasil dari 2 + 2?",
        time_limit: 20,
        points: 1000,
        image_url: null,
        answers: [
          {
            answer_text: "4",
            is_correct: true,
            color: "#e74c3c",
            image_url: null,
          },
          {
            answer_text: "3",
            is_correct: false,
            color: "#3498db",
            image_url: null,
          },
          {
            answer_text: "5",
            is_correct: false,
            color: "#2ecc71",
            image_url: null,
          },
          {
            answer_text: "6",
            is_correct: false,
            color: "#f1c40f",
            image_url: null,
          }
        ]
      },
      {
        question_text: "Berapa hasil dari 5 × 3?",
        time_limit: 25,
        points: 1200,
        image_url: null,
        answers: [
          {
            answer_text: "15",
            is_correct: true,
            color: "#e74c3c",
            image_url: null,
          },
          {
            answer_text: "8",
            is_correct: false,
            color: "#3498db",
            image_url: null,
          },
          {
            answer_text: "12",
            is_correct: false,
            color: "#2ecc71",
            image_url: null,
          },
          {
            answer_text: "18",
            is_correct: false,
            color: "#f1c40f",
            image_url: null,
          }
        ]
      }
    ]
  };

  try {
    const result = await batchInsertQuiz(quizData);
    console.log('Quiz berhasil dibuat:', result.quiz.id);
    return result;
  } catch (error) {
    console.error('Error membuat quiz:', error);
    throw error;
  }
}

// Contoh 2: Menambah questions baru ke quiz yang sudah ada
export async function addQuestionsToExistingQuiz(quizId: string) {
  const newQuestions: QuizQuestion[] = [
    {
      question_text: "Berapa hasil dari 10 ÷ 2?",
      time_limit: 20,
      points: 1000,
      image_url: null,
      answers: [
        {
          answer_text: "5",
          is_correct: true,
          color: "#e74c3c",
          image_url: null,
        },
        {
          answer_text: "4",
          is_correct: false,
          color: "#3498db",
          image_url: null,
        },
        {
          answer_text: "6",
          is_correct: false,
          color: "#2ecc71",
          image_url: null,
        },
        {
          answer_text: "8",
          is_correct: false,
          color: "#f1c40f",
          image_url: null,
        }
      ]
    }
  ];

  try {
    const result = await batchInsertQuestions(quizId, newQuestions, 2);
    console.log('Questions berhasil ditambahkan');
    return result;
  } catch (error) {
    console.error('Error menambah questions:', error);
    throw error;
  }
}

// Contoh 3: Membuat quiz besar dengan chunking
export async function createLargeQuiz(userId: string, questionCount: number = 200) {
  // Generate questions secara dinamis
  const questions: QuizQuestion[] = [];
  
  for (let i = 1; i <= questionCount; i++) {
    questions.push({
      question_text: `Soal Matematika ${i}: Berapa ${i} + ${i}?`,
      time_limit: 20,
      points: 1000,
      image_url: null,
      answers: [
        {
          answer_text: (i + i).toString(),
          is_correct: true,
          color: "#e74c3c",
          image_url: null,
        },
        {
          answer_text: (i + i - 1).toString(),
          is_correct: false,
          color: "#3498db",
          image_url: null,
        },
        {
          answer_text: (i + i + 1).toString(),
          is_correct: false,
          color: "#2ecc71",
          image_url: null,
        },
        {
          answer_text: (i * 3).toString(),
          is_correct: false,
          color: "#f1c40f",
          image_url: null,
        }
      ]
    });
  }

  const quizData: QuizData = {
    title: `Quiz Matematika Besar (${questionCount} Soal)`,
    description: `Quiz dengan ${questionCount} soal matematika`,
    creator_id: userId,
    is_public: false,
    category: "mathematics",
    language: "id",
    questions
  };

  try {
    console.log(`Membuat quiz dengan ${questionCount} soal menggunakan chunking...`);
    const result = await batchInsertQuizWithChunking(quizData, 50); // Chunk size 50
    console.log('Quiz besar berhasil dibuat:', result.quiz.id);
    return result;
  } catch (error) {
    console.error('Error membuat quiz besar:', error);
    throw error;
  }
}

// Contoh 4: Import dari Excel/JSON
export async function importQuizFromData(userId: string, importData: any) {
  const questions: QuizQuestion[] = importData.questions.map((q: any) => ({
    question_text: q.question,
    time_limit: q.timeLimit || 20,
    points: q.points || 1000,
    image_url: q.imageUrl || null,
    answers: q.answers.map((a: any) => ({
      answer_text: a.text,
      is_correct: a.correct,
      color: a.color || "#e74c3c",
      image_url: a.imageUrl || null,
    }))
  }));

  const quizData: QuizData = {
    title: importData.title,
    description: importData.description || null,
    creator_id: userId,
    is_public: importData.isPublic || false,
    category: importData.category || "general",
    language: importData.language || "id",
    questions
  };

  try {
    const result = await batchInsertQuiz(quizData);
    console.log('Quiz berhasil diimport:', result.quiz.id);
    return result;
  } catch (error) {
    console.error('Error mengimport quiz:', error);
    throw error;
  }
}

// Contoh 5: Performance comparison function
export async function performanceComparison(userId: string) {
  const testQuestions = Array.from({ length: 20 }, (_, i) => ({
    question_text: `Test Question ${i + 1}`,
    time_limit: 20,
    points: 1000,
    image_url: null,
    answers: Array.from({ length: 4 }, (_, j) => ({
      answer_text: `Answer ${j + 1}`,
      is_correct: j === 0,
      color: ["#e74c3c", "#3498db", "#2ecc71", "#f1c40f"][j],
      image_url: null,
    }))
  }));

  const quizData: QuizData = {
    title: "Performance Test Quiz",
    description: "Quiz untuk testing performa",
    creator_id: userId,
    is_public: false,
    category: "test",
    language: "id",
    questions: testQuestions
  };

  console.time('Batch Insert Performance');
  
  try {
    const result = await batchInsertQuiz(quizData);
    console.timeEnd('Batch Insert Performance');
    console.log(`Berhasil menyimpan ${testQuestions.length} soal dalam batch`);
    return result;
  } catch (error) {
    console.timeEnd('Batch Insert Performance');
    console.error('Error in performance test:', error);
    throw error;
  }
}

// Export semua contoh functions
export {
  createSimpleQuiz,
  addQuestionsToExistingQuiz,
  createLargeQuiz,
  importQuizFromData,
  performanceComparison
};

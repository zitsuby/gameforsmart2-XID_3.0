// Simple test untuk debugging batch insert
import { batchInsertQuiz, sequentialInsertQuiz, type QuizData } from './quiz-batch-insert';

// Test data sederhana
export const createTestQuizData = (userId: string): QuizData => ({
  title: "Test Quiz Batch Insert",
  description: "Quiz untuk testing batch insert functionality",
  creator_id: userId,
  is_public: false,
  category: "test",
  language: "id",
  image_url: null,
  questions: [
    {
      question_text: "Test Question 1: Berapa 1 + 1?",
      time_limit: 20,
      points: 1000,
      image_url: null,
      answers: [
        {
          answer_text: "2",
          is_correct: true,
          color: "#e74c3c",
          image_url: null
        },
        {
          answer_text: "1",
          is_correct: false,
          color: "#3498db",
          image_url: null
        },
        {
          answer_text: "3",
          is_correct: false,
          color: "#2ecc71",
          image_url: null
        },
        {
          answer_text: "0",
          is_correct: false,
          color: "#f1c40f",
          image_url: null
        }
      ]
    },
    {
      question_text: "Test Question 2: Berapa 2 + 2?",
      time_limit: 20,
      points: 1000,
      image_url: null,
      answers: [
        {
          answer_text: "4",
          is_correct: true,
          color: "#e74c3c",
          image_url: null
        },
        {
          answer_text: "3",
          is_correct: false,
          color: "#3498db",
          image_url: null
        },
        {
          answer_text: "5",
          is_correct: false,
          color: "#2ecc71",
          image_url: null
        },
        {
          answer_text: "6",
          is_correct: false,
          color: "#f1c40f",
          image_url: null
        }
      ]
    }
  ]
});

// Function untuk testing dengan logging detail
export async function testBatchInsert(userId: string) {
  console.log('=== Starting Batch Insert Test ===');
  console.log('User ID:', userId);
  
  const testData = createTestQuizData(userId);
  console.log('Test data created:', {
    title: testData.title,
    questionsCount: testData.questions.length,
    totalAnswers: testData.questions.reduce((sum, q) => sum + q.answers.length, 0)
  });
  
  try {
    console.time('Batch Insert Time');
    const result = await batchInsertQuiz(testData);
    console.timeEnd('Batch Insert Time');
    
    console.log('Batch insert successful!');
    console.log('Quiz ID:', result.quiz.id);
    console.log('Quiz created at:', result.quiz.created_at);
    
    return result;
  } catch (error) {
    console.error('Batch insert test failed:', error);
    console.error('Saya Dari Melengkun  XD', error);
    console.error('Saya Dari Melengkun  XD', error);
    console.error('Saya Dari Melengkun  XD', error);
    console.error('Saya Dari Melengkun  XD', error);
    console.error('Saya Dari Melengkun  XD', error);
    console.error('Saya Dari Melengkun  XD', error);
    console.error('Saya Dari Melengkun  XD', error);
    console.error('Saya Dari Melengkun  XD', error);
    console.error('Saya Dari Melengkun  XD', error);
    console.error('Saya Dari Melengkun  XD', error);
    console.error('Saya Dari Melengkun  XD', error);
    console.error('Saya Dari Melengkun  XD', error);
    throw error;
  }
}

// Function untuk testing sequential insert sebagai perbandingan
export async function testSequentialInsert(userId: string) {
  console.log('=== Starting Sequential Insert Test ===');
  console.log('User ID:', userId);
  
  const testData = createTestQuizData(userId);
  testData.title = "Test Quiz Sequential Insert"; // Change title to avoid conflict
  
  try {
    console.time('Sequential Insert Time');
    const result = await sequentialInsertQuiz(testData);
    console.timeEnd('Sequential Insert Time');
    
    console.log('Sequential insert successful!');
    console.log('Quiz ID:', result.quiz.id);
    console.log('Quiz created at:', result.quiz.created_at);
    
    return result;
  } catch (error) {
    console.error('Sequential insert test failed:', error);
    throw error;
  }
}

// Function untuk testing dengan data kosong (untuk validation testing)
export async function testValidation(userId: string) {
  console.log('=== Starting Validation Test ===');
  
  // Test 1: Empty title
  try {
    const invalidData1: QuizData = {
      title: "",
      description: null,
      creator_id: userId,
      is_public: false,
      category: null,
      language: null,
      image_url: null,
      questions: []
    };
    
    await batchInsertQuiz(invalidData1);
    console.error('ERROR: Should have failed for empty title');
  } catch (error) {
    console.log('✓ Correctly caught empty title error:', (error as Error).message);
  }
  
  // Test 2: No questions
  try {
    const invalidData2: QuizData = {
      title: "Valid Title",
      description: null,
      creator_id: userId,
      is_public: false,
      category: null,
      language: null,
      image_url: null,
      questions: []
    };
    
    await batchInsertQuiz(invalidData2);
    console.error('ERROR: Should have failed for no questions');
  } catch (error) {
    console.log('✓ Correctly caught no questions error:', (error as Error).message);
  }
  
  // Test 3: Question without correct answer
  try {
    const invalidData3: QuizData = {
      title: "Valid Title",
      description: null,
      creator_id: userId,
      is_public: false,
      category: null,
      language: null,
      image_url: null,
      questions: [
        {
          question_text: "Question without correct answer",
          time_limit: 20,
          points: 1000,
          image_url: null,
          answers: [
            {
              answer_text: "Answer 1",
              is_correct: false,
              color: "#e74c3c",
              image_url: null
            },
            {
              answer_text: "Answer 2",
              is_correct: false,
              color: "#3498db",
              image_url: null
            }
          ]
        }
      ]
    };
    
    await batchInsertQuiz(invalidData3);
    console.error('ERROR: Should have failed for no correct answer');
  } catch (error) {
    console.log('✓ Correctly caught no correct answer error:', (error as Error).message);
  }
  
  console.log('=== Validation Tests Completed ===');
}

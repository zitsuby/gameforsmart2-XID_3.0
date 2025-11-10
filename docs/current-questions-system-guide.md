# Current Questions System Guide

## Overview

Sistem baru `current_questions` dirancang untuk meningkatkan keamanan dan mencegah kecurangan dalam quiz dengan:

1. **Penyimpanan soal di session**: Soal disimpan di kolom `current_questions` (JSONB) di tabel `game_sessions`
2. **Pemilihan soal konsisten**: Semua player mendapat set soal yang sama
3. **Shuffling per player**: Setiap player mendapat urutan soal dan jawaban yang berbeda
4. **Anti-cheat protection**: Player tidak bisa mengakses soal yang tidak dipilih untuk session

## Database Schema Changes

### Migration 89: Update current_question to JSON

```sql
-- Add new JSONB column
ALTER TABLE game_sessions ADD COLUMN current_questions JSONB DEFAULT '[]'::jsonb;

-- Helper functions
- select_questions_for_session(): Memilih soal untuk session berdasarkan question_limit
- shuffle_questions_for_player(): Mengacak urutan soal per player
- shuffle_answers_for_player(): Mengacak urutan jawaban per player

-- Drop old column (setelah testing)
-- ALTER TABLE game_sessions DROP COLUMN current_question;
```

## How It Works

### 1. Host Creates Session (host/settings)

```typescript
// 1. Create session without questions
const sessionData = {
  // ... other data
  current_questions: [], // Empty initially
};

// 2. Create session in database
const newSession = await supabase.from("game_sessions").insert(sessionData);

// 3. Select questions for this session
const selectedQuestions = await supabase.rpc("select_questions_for_session", {
  p_quiz_id: quiz.id,
  p_session_id: newSession.id,
  p_question_limit: questionLimit, // 'all', '5', '10', etc.
});

// 4. Update session with selected questions
await supabase
  .from("game_sessions")
  .update({ current_questions: selectedQuestions })
  .eq("id", newSession.id);
```

### 2. Player Joins Game (play-active)

```typescript
// 1. Load session with current_questions
const session = await supabase
  .from("game_sessions")
  .select("*, current_questions")
  .eq("id", sessionId)
  .single();

// 2. Shuffle questions for this player
const shuffledQuestions = await supabase.rpc("shuffle_questions_for_player", {
  p_questions: session.current_questions,
  p_participant_id: participantId,
});

// 3. Shuffle answers within each question
const finalQuestions = await supabase.rpc("shuffle_answers_for_player", {
  p_questions: shuffledQuestions,
  p_participant_id: participantId,
});
```

## Database Functions

### select_questions_for_session()

**Purpose**: Memilih subset soal dari quiz berdasarkan `question_limit`

**Parameters**:

- `p_quiz_id`: ID quiz
- `p_session_id`: ID session (untuk seeding)
- `p_question_limit`: Jumlah soal ('all' atau angka)

**Logic**:

- Menggunakan session ID sebagai seed untuk konsistensi
- Semua player dalam session yang sama mendapat soal yang sama
- Hasil deterministik berdasarkan session seed

### shuffle_questions_for_player()

**Purpose**: Mengacak urutan soal untuk player tertentu

**Parameters**:

- `p_questions`: Array soal dari current_questions
- `p_participant_id`: ID participant

**Logic**:

- Menggunakan participant ID sebagai seed
- Setiap player mendapat urutan soal yang berbeda
- Konsisten untuk player yang sama

### shuffle_answers_for_player()

**Purpose**: Mengacak urutan jawaban dalam setiap soal untuk player tertentu

**Parameters**:

- `p_questions`: Array soal
- `p_participant_id`: ID participant

**Logic**:

- Menggunakan participant ID + question index sebagai seed
- Setiap player mendapat urutan jawaban yang berbeda
- Mencegah hafalan pola jawaban

## Benefits

### 1. Security

- ✅ Player tidak bisa mengakses semua soal dari quiz
- ✅ Player hanya mendapat soal yang dipilih untuk session
- ✅ Tidak ada pattern yang bisa dihafalkan

### 2. Performance

- ✅ Soal di-cache di session level
- ✅ Tidak perlu fetch dari tabel quizzes setiap kali
- ✅ Shuffling dilakukan di database (lebih cepat)

### 3. Consistency

- ✅ Semua player mendapat set soal yang sama
- ✅ Urutan berbeda tapi soal sama
- ✅ Host bisa melihat jumlah soal yang tepat

### 4. Flexibility

- ✅ Question limit tetap berfungsi
- ✅ Compatible dengan existing features
- ✅ Easy to extend untuk fitur baru

## Migration Steps

1. **Run Migration**: Execute `89-update-current-question-to-json.sql`
2. **Test Functions**: Verify database functions work correctly
3. **Update Code**: Deploy updated host and play-active pages
4. **Test End-to-End**: Create session → select questions → play game
5. **Drop Old Column**: After confirming everything works

## Testing Checklist

- [ ] Host dapat membuat session dengan question limit
- [ ] current_questions terisi dengan soal yang tepat
- [ ] Player mendapat soal yang di-shuffle
- [ ] Player mendapat jawaban yang di-shuffle
- [ ] Semua player dalam session mendapat soal yang sama
- [ ] Player tidak bisa akses soal di luar current_questions
- [ ] Performance tetap baik

## Troubleshooting

### Common Issues

1. **current_questions empty**:

   - Check if `select_questions_for_session()` ran successfully
   - Verify quiz has questions
   - Check question_limit value

2. **Player gets different questions**:

   - Verify all players use same session current_questions
   - Check if session was recreated

3. **Shuffling not working**:
   - Check database function permissions
   - Verify participant_id is consistent

### Debug Queries

```sql
-- Check current_questions in session
SELECT id, current_questions FROM game_sessions WHERE id = 'session_id';

-- Test question selection
SELECT select_questions_for_session('quiz_id', 'session_id', '5');

-- Test shuffling
SELECT shuffle_questions_for_player(current_questions, 'participant_id')
FROM game_sessions WHERE id = 'session_id';
```

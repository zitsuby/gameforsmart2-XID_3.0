# Struktur Database Gameforsmart

## Overview
Database Gameforsmart menggunakan PostgreSQL dengan Supabase sebagai backend. Struktur database dirancang untuk mendukung fitur quiz interaktif real-time dengan sistem multiplayer.

## Tabel Utama

### 1. **profiles** - Profil Pengguna
Extends dari `auth.users` Supabase untuk informasi tambahan pengguna.

```sql
CREATE TABLE public.profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  email TEXT NOT NULL,
  avatar_url TEXT,
  fullname TEXT,
  location TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  PRIMARY KEY (id)
);
```

**Fitur:**
- Username unik untuk identifikasi
- Support lokasi geografis (latitude/longitude)
- Avatar dan nama lengkap
- Terintegrasi dengan Supabase Auth

### 2. **quizzes** - Quiz/Kuis
Tabel utama untuk menyimpan informasi quiz.

```sql
CREATE TABLE public.quizzes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  cover_image TEXT,
  creator_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  is_public BOOLEAN DEFAULT true,
  category TEXT DEFAULT 'general',
  language TEXT DEFAULT 'id',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

**Fitur:**
- Kategori quiz (general, science, math, history, dll.)
- Dukungan multi-bahasa (id, en)
- Quiz public/private
- Cover image support

**Kategori yang tersedia:**
- `general` - Umum
- `science` - Sains  
- `math` - Matematika
- `history` - Sejarah
- `geography` - Geografi
- `language` - Bahasa
- `technology` - Teknologi
- `sports` - Olahraga
- `entertainment` - Hiburan
- `business` - Bisnis

### 3. **questions** - Pertanyaan Quiz
Menyimpan pertanyaan-pertanyaan dalam quiz.

```sql
CREATE TABLE public.questions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  quiz_id UUID REFERENCES public.quizzes(id) ON DELETE CASCADE,
  question_text TEXT NOT NULL,
  question_type TEXT DEFAULT 'multiple_choice',
  time_limit INTEGER DEFAULT 20,
  points INTEGER DEFAULT 1000,
  order_index INTEGER NOT NULL,
  image_url TEXT DEFAULT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

**Fitur:**
- Support gambar untuk pertanyaan
- Waktu limit per pertanyaan (detik)
- Sistem poin per pertanyaan
- Urutan pertanyaan (order_index)

### 4. **answers** - Jawaban Pertanyaan
Menyimpan pilihan jawaban untuk setiap pertanyaan.

```sql
CREATE TABLE public.answers (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  question_id UUID REFERENCES public.questions(id) ON DELETE CASCADE,
  answer_text TEXT NOT NULL,
  is_correct BOOLEAN DEFAULT false,
  color TEXT DEFAULT '#e74c3c',
  order_index INTEGER NOT NULL,
  image_url TEXT DEFAULT NULL
);
```

**Fitur:**
- Support gambar untuk jawaban
- Warna untuk setiap pilihan jawaban
- Penanda jawaban benar (is_correct)
- Urutan jawaban

## Tabel Game Session

### 5. **game_sessions** - Sesi Permainan
Mengelola sesi game real-time.

```sql
CREATE TABLE public.game_sessions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  quiz_id UUID REFERENCES public.quizzes(id) ON DELETE CASCADE,
  host_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  game_pin TEXT UNIQUE NOT NULL,
  status TEXT DEFAULT 'waiting',
  current_question INTEGER DEFAULT 0,
  total_time_minutes INTEGER,
  game_end_mode TEXT DEFAULT 'wait_timer',
  countdown_started_at TIMESTAMP WITH TIME ZONE,
  allow_join_after_start BOOLEAN,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  started_at TIMESTAMP WITH TIME ZONE,
  ended_at TIMESTAMP WITH TIME ZONE
);
```

**Status Game:**
- `waiting` - Menunggu pemain
- `active` - Game berlangsung
- `finished` - Game selesai

**Game End Mode:**
- `wait_timer` - Game berakhir saat timer habis (default)
- `first_finish` - Game berakhir saat pemain pertama selesai

### 6. **game_participants** - Peserta Game
Menyimpan data peserta dalam sesi game.

```sql
CREATE TABLE public.game_participants (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID REFERENCES public.game_sessions(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  nickname TEXT NOT NULL,
  score INTEGER DEFAULT 0,
  joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

### 7. **game_responses** - Jawaban Peserta
Menyimpan jawaban peserta untuk setiap pertanyaan.

```sql
CREATE TABLE public.game_responses (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID REFERENCES public.game_sessions(id) ON DELETE CASCADE,
  participant_id UUID REFERENCES public.game_participants(id) ON DELETE CASCADE,
  question_id UUID REFERENCES public.questions(id) ON DELETE CASCADE,
  answer_id UUID REFERENCES public.answers(id) ON DELETE CASCADE,
  response_time INTEGER,
  points_earned INTEGER DEFAULT 0,
  answered_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

**Fitur:**
- Tracking waktu respons (milliseconds)
- Perhitungan poin berdasarkan kecepatan dan ketepatan
- Timestamp jawaban

## Tabel Chat System

### 8. **game_chat_messages** - Pesan Chat
Sistem chat real-time dalam game.

```sql
CREATE TABLE game_chat_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID NOT NULL REFERENCES game_sessions(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    nickname TEXT NOT NULL,
    message TEXT NOT NULL,
    avatar_url TEXT,
    is_important BOOLEAN DEFAULT FALSE,
    read_by JSONB DEFAULT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

### 9. **game_chat_read_receipts** - Status Baca Pesan
Tracking siapa saja yang sudah membaca pesan.

```sql
CREATE TABLE game_chat_read_receipts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    message_id UUID NOT NULL REFERENCES game_chat_messages(id) ON DELETE CASCADE,
    session_id UUID NOT NULL REFERENCES game_sessions(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    nickname TEXT NOT NULL,
    avatar_url TEXT,
    read_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(message_id, user_id)
);
```

## Storage System

### 10. **Storage Buckets & Objects**
Sistem penyimpanan gambar menggunakan Supabase Storage.

**Bucket:** `quiz_images`
- **Public:** true
- **File Size Limit:** 5MB
- **Allowed MIME Types:** image/png, image/jpeg, image/jpg, image/gif, image/webp

**Policies:**
- Authenticated users dapat upload
- Public dapat melihat gambar
- Users dapat update/delete gambar mereka sendiri

## Fungsi Database

### 1. **search_quizzes()** - Pencarian Quiz
```sql
CREATE OR REPLACE FUNCTION public.search_quizzes(
  search_term TEXT DEFAULT '',
  category_filter TEXT DEFAULT NULL,
  language_filter TEXT DEFAULT NULL,
  is_public_only BOOLEAN DEFAULT TRUE
)
```

### 2. **generate_game_pin()** - Generate PIN Game
Menghasilkan PIN unik untuk sesi game.

### 3. **increment_participant_score()** - Update Skor
```sql
CREATE OR REPLACE FUNCTION increment_participant_score(
  participant_id UUID,
  points_to_add INTEGER
)
```

## Row Level Security (RLS)

Semua tabel menggunakan RLS untuk keamanan:

### Profiles
- Users dapat melihat profil public
- Users hanya dapat edit profil mereka sendiri

### Quizzes
- Semua dapat melihat quiz public
- Creator dapat edit/delete quiz mereka
- Authenticated users dapat membuat quiz

### Questions & Answers
- Mengikuti permissions quiz parent
- Creator quiz dapat CRUD

### Game Sessions
- Semua dapat join game dengan PIN
- Host dapat mengontrol sesi
- Peserta dapat melihat data sesi mereka

### Chat Messages
- Peserta dapat melihat chat dalam sesi mereka
- Users dapat edit/delete pesan mereka sendiri

## Realtime Features

Menggunakan Supabase Realtime untuk:
- **Game Sessions** - Status game, current question
- **Game Participants** - Join/leave, skor update
- **Game Responses** - Jawaban real-time
- **Chat Messages** - Chat real-time
- **Chat Read Receipts** - Status baca pesan

## Migrasi Database

File migrasi diurutkan berdasarkan nomor:

1. `01-create-tables.sql` - Tabel dasar
2. `02-enable-rls.sql` - Enable RLS
3. `03-create-functions.sql` - Fungsi dasar
4. `04-additional-functions.sql` - Fungsi tambahan
5. `05-update-game-sessions-timer.sql` - Timer game
6. `06-add-category-language.sql` - Kategori & bahasa
7. `07-add-image-support.sql` - Support gambar
8. `08-add-chat-feature.sql` - Sistem chat
9. `09-add-question-timing.sql` - Timing pertanyaan
10. `10-add-country-to-profiles.sql` - Country profil
11. `11-add-location-to-profiles.sql` - Lokasi profil
12. `12-add-fullname-to-profiles.sql` - Nama lengkap
13. `13-add-game-end-mode.sql` - Mode akhir game

## Indeks Database

Indeks untuk performa optimal:
- `idx_quizzes_category` - Pencarian kategori
- `idx_quizzes_language` - Pencarian bahasa
- `idx_profiles_location` - Pencarian lokasi
- `idx_profiles_fullname` - Pencarian nama
- `idx_game_sessions_game_end_mode` - Mode game
- `idx_game_chat_messages_session_id` - Chat per sesi
- `idx_game_chat_messages_created_at` - Chat berdasarkan waktu

## Setup Database

Untuk setup database baru:

1. **Jalankan migrasi berurutan:**
   ```bash
   # Di Supabase SQL Editor, jalankan file-file ini berurutan:
   01-create-tables.sql
   02-enable-rls.sql
   03-create-functions.sql
   # ... dst
   ```

2. **Setup Storage:**
   ```bash
   node scripts/create-storage-bucket.js
   # atau jalankan scripts/setup-storage.sql
   ```

3. **Verifikasi:**
   - Cek semua tabel terbuat
   - Cek RLS policies aktif
   - Test upload gambar
   - Test realtime subscriptions
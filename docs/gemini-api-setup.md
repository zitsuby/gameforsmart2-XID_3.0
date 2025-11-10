# Setup API Gemini untuk Generate Quiz

## Langkah-langkah Setup

### 1. Dapatkan API Key Gemini

1. Buka [Google AI Studio](https://aistudio.google.com/app/apikey)
2. Login dengan akun Google Anda
3. Klik "Create API Key"
4. Pilih project atau buat project baru
5. Copy API key yang dihasilkan

### 2. Konfigurasi Environment Variable

1. Buat file `.env.local` di root project (jika belum ada)
2. Tambahkan API key ke file tersebut:

```bash
# Gemini AI API Configuration
GEMINI_API_KEY=your_actual_api_key_here
```

### 3. Restart Development Server

Setelah menambahkan API key, restart server development:

```bash
npm run dev
# atau
yarn dev
# atau
pnpm dev
```

## Troubleshooting

### Error: "API key Gemini tidak ditemukan"

- Pastikan file `.env.local` ada di root project
- Pastikan nama variable adalah `GEMINI_API_KEY`
- Pastikan tidak ada spasi sebelum atau sesudah API key
- Restart development server setelah menambahkan API key

### Error: "Kuota API telah habis"

- Gemini API memiliki limit gratis per hari
- Tunggu hingga kuota reset (biasanya 24 jam)
- Atau upgrade ke plan berbayar di Google Cloud Console

### Error: "Format respons tidak valid"

- API Gemini kadang menghasilkan respons yang tidak konsisten
- Coba dengan prompt yang lebih sederhana
- Kurangi jumlah pertanyaan yang diminta

## Tips Penggunaan

1. **Prompt yang Efektif:**
   - Gunakan bahasa yang jelas dan spesifik
   - Sebutkan topik dengan detail
   - Contoh: "Buat quiz tentang sejarah kemerdekaan Indonesia dengan fokus pada tokoh pahlawan"

2. **Jumlah Pertanyaan:**
   - Mulai dengan jumlah kecil (5-10 pertanyaan) untuk testing
   - Jumlah besar (>20) mungkin memakan waktu lebih lama

3. **Bahasa:**
   - Pilih bahasa yang sesuai dengan konten quiz
   - Indonesia untuk konten lokal
   - Inggris untuk konten internasional

## Contoh File .env.local

```bash
# Gemini AI API Configuration
GEMINI_API_KEY=AIzaSyD1234567890abcdefghijklmnopqrstuvwxyz

# Supabase Configuration (jika ada)
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key

# App Configuration
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## Keamanan

⚠️ **PENTING**: Jangan commit file `.env.local` ke repository Git. File ini sudah otomatis di-ignore oleh `.gitignore`.

- API key adalah rahasia dan tidak boleh dibagikan
- Jangan hardcode API key di dalam kode
- Gunakan environment variable untuk semua konfigurasi sensitif
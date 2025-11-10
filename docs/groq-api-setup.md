# Setup Groq API untuk Generate Penjelasan Jawaban

## Tentang Groq

Groq adalah platform AI inference yang sangat cepat dan menyediakan akses gratis ke model-model LLM terbaik seperti Llama 3.1 70B. Kami menggunakan Groq untuk generate penjelasan jawaban agar tidak menghabiskan token Gemini yang digunakan untuk generate quiz.

## Mengapa Groq?

- ✅ **Gratis**: 30 requests/minute, 6,000 requests/day
- ✅ **Super Cepat**: Response time < 1 detik  
- ✅ **Model Bagus**: Llama 3.1 70B excellent untuk bahasa Indonesia
- ✅ **API Simple**: Compatible dengan OpenAI format
- ✅ **Terpisah dari Gemini**: Tidak akan menghabiskan token Gemini

## Cara Setup

### 1. Daftar Akun Groq

1. Buka [https://console.groq.com](https://console.groq.com)
2. Klik "Sign Up" atau "Get Started"
3. Daftar dengan email atau GitHub account
4. Verifikasi email jika diperlukan

### 2. Dapatkan API Key

1. Setelah login, masuk ke [API Keys page](https://console.groq.com/keys)
2. Klik "Create API Key"
3. Beri nama key (misal: "GameForSmart-Quiz")
4. Copy API key yang dihasilkan

⚠️ **Penting**: Simpan API key dengan aman, tidak akan ditampilkan lagi!

### 3. Setup Environment Variable

Tambahkan API key ke file `.env.local`:

```env
# Groq API untuk generate penjelasan jawaban
GROQ_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

**Jangan commit API key ke Git!** Pastikan `.env.local` ada di `.gitignore`.

### 4. Test API Key

Restart development server dan test fitur generate penjelasan:

```bash
npm run dev
# atau
yarn dev
```

### 5. Verify Installation

1. Buka quiz creator atau edit quiz
2. Tambah pertanyaan dan jawaban
3. Klik tombol **AI** di samping field "Penjelasan"
4. Jika berhasil, penjelasan akan otomatis di-generate

## Model yang Digunakan

- **Primary Model**: `deepseek-r1-distill-llama-70b` (Model terbaru, sangat pintar!)
- **Fallback Models**: `llama-3.1-70b-versatile`, `llama-3.1-8b-instant`, `mixtral-8x7b-32768`
- **Provider**: Groq
- **Bahasa**: Mendukung Indonesia dan Inggris
- **Max tokens**: 300 (optimal untuk penjelasan yang lebih detail)
- **Temperature**: 0.6 (balanced creativity dan consistency)

## Rate Limits

- **Per minute**: 30 requests
- **Per day**: 6,000 requests  
- **Per month**: 14,400 requests (gratis)

Untuk aplikasi dengan traffic tinggi, pertimbangkan:
- Implement caching untuk penjelasan yang sudah pernah di-generate
- Batch processing untuk multiple requests
- Upgrade ke plan berbayar jika diperlukan

## Error Handling

API endpoint menangani berbagai error:
- API key tidak valid
- Rate limit exceeded  
- Network timeout
- Invalid request format

## Contoh Response

```json
{
  "response": "Response generated successfully using Groq API",
  "provider": "groq", 
  "model": "llama-3.1-70b-versatile"
}
```

## Monitoring Usage

1. Login ke [Groq Console](https://console.groq.com)
2. Masuk ke "Usage" tab
3. Monitor requests per hari dan rate limits

## Alternative Models

Jika ingin ganti model, edit konfigurasi di API routes:

```typescript
// Model options di Groq (prioritas otomatis):
"deepseek-r1-distill-llama-70b"  // PRIMARY: Model terbaru DeepSeek R1 (sangat pintar!)
"llama-3.1-70b-versatile"       // FALLBACK 1: Llama 3.1 70B (reliable)
"llama-3.1-8b-instant"          // FALLBACK 2: Lebih cepat, masih bagus
"mixtral-8x7b-32768"            // FALLBACK 3: Alternative yang solid
```

⚡ **Auto-Fallback**: Jika DeepSeek R1 tidak tersedia, sistem otomatis menggunakan model terbaik yang available.

## Troubleshooting

### Error: "Groq API key not configured"
- Pastikan `GROQ_API_KEY` ada di `.env.local`  
- Restart development server
- Check spelling environment variable

### Error: "Rate limit reached"
- Tunggu 1 menit untuk reset
- Atau upgrade ke plan berbayar
- Implement request queuing jika perlu

### Error: "Invalid response from AI"
- Check network connection
- Verify API key masih valid
- Check Groq service status

### Penjelasan tidak bagus
- Coba model yang berbeda
- Adjust temperature di API endpoint
- Perbaiki prompt template

## Security Notes

- Jangan expose API key di frontend
- Jangan commit ke version control
- Rotate API key secara berkala
- Monitor usage untuk detect abuse

## Perbandingan dengan AI Lain

| Provider | Free Limit | Speed | Quality | Indonesian |
|----------|------------|-------|---------|------------|
| **Groq** | 6K/day | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ |
| Cohere | 1K/month | ⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐ |
| HuggingFace | Rate limited | ⭐⭐ | ⭐⭐⭐ | ⭐⭐⭐ |
| OpenRouter | $1 credit | ⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐⭐ |

Groq adalah pilihan terbaik untuk use case ini! 🚀

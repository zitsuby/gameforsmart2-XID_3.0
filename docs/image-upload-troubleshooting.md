# Troubleshooting Upload Gambar

## Error: "Error uploading image: {}"

Error ini biasanya terjadi karena storage bucket Supabase belum dikonfigurasi dengan benar.

## Langkah-langkah Perbaikan

### 1. Periksa Konfigurasi Supabase

Pastikan file `.env.local` sudah berisi:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_KEY=your-service-key (opsional, untuk setup bucket)
```

### 2. Setup Storage Bucket

#### Opsi A: Menggunakan Script Node.js
```bash
node scripts/create-storage-bucket.js
```

#### Opsi B: Menggunakan SQL Script
**Pilihan 1 - Script Sederhana:**
1. Buka Supabase Dashboard > SQL Editor
2. Copy-paste isi file `scripts/setup-storage-simple.sql`
3. Jalankan script

**Pilihan 2 - Script Lengkap:**
1. Buka Supabase Dashboard > SQL Editor  
2. Copy-paste isi file `scripts/setup-storage.sql`
3. Jalankan script

**⚠️ Jika SQL Script Error:**
- Gunakan setup manual (Opsi C)
- Cek apakah bucket sudah ada sebelumnya
- Pastikan tidak ada typo dalam script

#### Opsi C: Manual di Dashboard (DIREKOMENDASIKAN)
1. Buka Supabase Dashboard > Storage
2. Klik "Create Bucket"
3. Nama: `quiz_images`
4. Public: ✅ Aktif
5. File size limit: 5MB
6. Allowed MIME types: `image/png, image/jpeg, image/jpg, image/gif, image/webp`

### 3. Setup Policies

Di Supabase Dashboard > Storage > Policies, buat policies berikut:

#### Policy 1: Upload untuk authenticated users
- Name: `Authenticated users can upload images`
- Type: INSERT
- Target roles: authenticated
- USING expression: `bucket_id = 'quiz_images'`

#### Policy 2: Public read access
- Name: `Images are publicly accessible`  
- Type: SELECT
- Target roles: public
- USING expression: `bucket_id = 'quiz_images'`

#### Policy 3: Update own images
- Name: `Users can update their own images`
- Type: UPDATE
- Target roles: authenticated
- USING expression: `bucket_id = 'quiz_images' AND (auth.uid() = owner)`

#### Policy 4: Delete own images
- Name: `Users can delete their own images`
- Type: DELETE
- Target roles: authenticated
- USING expression: `bucket_id = 'quiz_images' AND (auth.uid() = owner)`

### 4. Verifikasi Setup

Setelah setup, coba upload gambar lagi. Console akan menampilkan log yang lebih detail:

```
Starting upload for file: example.jpg Size: 123456
Uploading to path: quiz_images/uuid-123.jpg
Upload successful: {...}
Public URL: https://...
```

## Error Messages dan Solusi

### "Bucket not found"
- Bucket `quiz_images` belum dibuat
- Jalankan script setup atau buat manual di dashboard

### "Insufficient permissions"
- Policies belum dikonfigurasi
- User belum login
- Setup policies seperti langkah 3 di atas

### "File too large"
- File lebih dari 5MB
- Kompres gambar atau pilih file yang lebih kecil

### "Invalid file type"
- File bukan gambar
- Hanya support: PNG, JPG, JPEG, GIF, WebP

### "Supabase not configured properly"
- Environment variables belum diset
- Periksa file `.env.local`

## Testing

Untuk test apakah upload sudah berfungsi:

1. Login ke aplikasi
2. Buka halaman Create Quiz
3. Coba upload gambar di pertanyaan atau jawaban
4. Periksa console browser untuk log detail
5. Jika berhasil, gambar akan muncul sebagai preview

## Kesalahan Umum SQL Script

### Error: "relation storage.buckets does not exist"
- Storage belum diaktifkan di project Supabase
- Aktifkan Storage di Dashboard terlebih dahulu

### Error: "column file_size_limit does not exist"  
- Versi Supabase lama tidak support kolom ini
- Gunakan script sederhana atau setup manual

### Error: "policy already exists"
- Policy sudah dibuat sebelumnya
- Hapus policy lama atau gunakan `DROP POLICY IF EXISTS`

### Error: "permission denied"
- Tidak punya akses untuk membuat policies
- Pastikan menggunakan service role key
- Atau gunakan setup manual di Dashboard

## Support

Jika masih bermasalah:
1. **GUNAKAN SETUP MANUAL** - Paling aman dan reliable
2. Periksa console browser untuk error detail
3. Periksa Supabase Dashboard > Logs untuk error server
4. Pastikan user sudah login (authenticated)
5. Coba dengan file gambar yang lebih kecil (< 1MB)
6. Baca dokumentasi: `docs/storage-setup-manual.md`
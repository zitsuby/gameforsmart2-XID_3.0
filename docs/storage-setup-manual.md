# Setup Storage Manual - Supabase Dashboard

Jika script SQL tidak berfungsi, ikuti langkah manual ini di Supabase Dashboard.

## Langkah 1: Buat Storage Bucket

1. **Buka Supabase Dashboard** → Project Anda
2. **Klik "Storage"** di sidebar kiri
3. **Klik "Create Bucket"**
4. **Isi form:**
   - **Name:** `quiz_images`
   - **Bucket ID:** `quiz_images`
   - **Public bucket:** ✅ **CENTANG** (penting!)
   - **File size limit:** `5242880` (5MB dalam bytes)
   - **Allowed MIME types:** 
     ```
     image/png
     image/jpeg  
     image/jpg
     image/gif
     image/webp
     ```
5. **Klik "Create Bucket"**

## Langkah 2: Setup Policies

1. **Masih di Storage** → Klik bucket `quiz_images`
2. **Klik tab "Policies"**
3. **Klik "New Policy"**

### Policy 1: Upload untuk Authenticated Users
- **Policy Name:** `Authenticated users can upload images`
- **Allowed operation:** `INSERT`
- **Target roles:** `authenticated`
- **USING expression:** (kosongkan)
- **WITH CHECK expression:** 
  ```sql
  bucket_id = 'quiz_images'
  ```

### Policy 2: Public Read Access  
- **Policy Name:** `Images are publicly accessible`
- **Allowed operation:** `SELECT`
- **Target roles:** `public`
- **USING expression:** 
  ```sql
  bucket_id = 'quiz_images'
  ```
- **WITH CHECK expression:** (kosongkan)

### Policy 3: Update Own Images
- **Policy Name:** `Users can update their own images`
- **Allowed operation:** `UPDATE`
- **Target roles:** `authenticated`
- **USING expression:** 
  ```sql
  bucket_id = 'quiz_images' AND auth.uid() = owner
  ```
- **WITH CHECK expression:** 
  ```sql
  bucket_id = 'quiz_images' AND auth.uid() = owner
  ```

### Policy 4: Delete Own Images
- **Policy Name:** `Users can delete their own images`
- **Allowed operation:** `DELETE`
- **Target roles:** `authenticated`
- **USING expression:** 
  ```sql
  bucket_id = 'quiz_images' AND auth.uid() = owner
  ```
- **WITH CHECK expression:** (kosongkan)

## Langkah 3: Verifikasi

1. **Test Upload:**
   - Login ke aplikasi
   - Coba upload gambar di Create Quiz
   - Periksa console browser untuk error

2. **Cek Bucket di Dashboard:**
   - Storage → quiz_images
   - Pastikan ada file yang terupload
   - Cek URL public bisa diakses

## Troubleshooting

### Error: "Bucket not found"
- Pastikan bucket `quiz_images` sudah dibuat
- Pastikan nama bucket tepat (case-sensitive)

### Error: "Insufficient permissions"  
- Pastikan user sudah login (authenticated)
- Cek policies sudah dibuat dengan benar
- Pastikan RLS enabled di storage.objects

### Error: "File too large"
- Cek file size limit di bucket settings
- Kompres gambar jika terlalu besar

### Error: "Invalid file type"
- Pastikan MIME types sudah diset di bucket
- Hanya upload file gambar yang didukung

## Verifikasi Lewat SQL

Jika ingin verifikasi lewat SQL Editor:

```sql
-- Cek bucket exists
SELECT * FROM storage.buckets WHERE id = 'quiz_images';

-- Cek policies
SELECT * FROM pg_policies 
WHERE tablename = 'objects' 
AND schemaname = 'storage';

-- Test upload (ganti dengan file path yang valid)
SELECT storage.foldername('quiz_images/test.jpg');
```

## Environment Variables

Pastikan `.env.local` berisi:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

Jangan gunakan placeholder values!
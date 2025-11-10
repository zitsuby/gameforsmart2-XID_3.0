# XID Migration Scripts

## Urutan Eksekusi Script

Jalankan script-script berikut **sesuai urutan nomor** untuk melakukan migrasi dari UUID ke XID:

### 📋 **Script Utama (WAJIB DIJALANKAN):**

#### `01_uuid_to_xid_migration_fixed.sql`

**🎯 Tujuan:** Migrasi utama UUID ke XID dengan dual ID system  
**📝 Fungsi:**

- Menambahkan kolom `auth_user_id` (UUID) ke tabel `profiles`
- Mengkonversi `profiles.id` dari UUID ke TEXT (XID)
- Mengkonversi semua ID di tabel lain ke TEXT (XID)
- Membuat XID generation functions dan triggers
- Membuat validation functions untuk referential integrity
- Meng-update RLS policies untuk menggunakan dual ID system

#### `02_fix_functions_and_triggers_xid.sql`

**🎯 Tujuan:** Update semua PL/pgSQL functions untuk mendukung XID  
**📝 Fungsi:**

- Update function parameters dari UUID ke TEXT (XID)
- Update function returns untuk menggunakan XID
- Menggunakan `generate_xid()` untuk ID generation
- Update functions untuk menggunakan `auth_user_id` untuk profile lookups
- Menambahkan validasi XID format

#### `03_fix_profiles_trigger_logic.sql`

**🎯 Tujuan:** Perbaiki logic trigger profiles agar selalu generate XID  
**📝 Fungsi:**

- Update function `set_profile_ids()` untuk **SELALU** generate XID
- Mencegah masalah dimana frontend mengirim UUID eksplisit
- Memastikan `profiles.id` selalu dalam format XID yang benar

#### `04_fix_quizzes_constraints_and_policies.sql`

**🎯 Tujuan:** Perbaiki constraints dan policies untuk tabel quizzes  
**📝 Fungsi:**

- Menambahkan foreign key constraint `quizzes.creator_id` → `profiles.id`
- Update RLS policies untuk menggunakan subquery lookup
- Menghilangkan UUID casting yang bermasalah dari policies

#### `05_fix_validation_functions.sql`

**🎯 Tujuan:** Perbaiki validation functions untuk XID system  
**📝 Fungsi:**

- Update `validate_user_reference()` untuk mendukung XID lookup
- Perbaiki `check_user_references_and_xid()` trigger function
- Update `ensure_creator_as_owner()` untuk menggunakan XID → UUID mapping
- Menyelesaikan masalah "Invalid creator_id: user does not exist"

#### `06_recreate_validation_and_trigger_functions.sql`

**🎯 Tujuan:** Recreate validation dan trigger functions dengan CASCADE  
**📝 Fungsi:**

- Drop dan recreate `validate_user_reference()` dengan CASCADE
- Drop dan recreate `check_user_references_and_xid()` dengan CASCADE
- Menambahkan debug logging untuk troubleshooting
- Refresh cached references dalam triggers
- Recreate triggers yang ter-drop oleh CASCADE
- **Gabungan dari script 06 + 07 lama**

#### `07_fix_game_sessions_rls_policies_complete.sql`

**🎯 Tujuan:** Perbaiki semua RLS policies untuk game_sessions  
**📝 Fungsi:**

- Drop RLS policies lama yang masih menggunakan UUID casting
- Recreate policies dengan XID system menggunakan subquery lookup
- Fix UPDATE policy untuk mengizinkan participant join game
- Create separate policies untuk host (full access) dan participant (join only)
- Maintain security dengan membatasi hanya game dengan status 'waiting'
- **Gabungan dari script 08 + 09 lama**

#### `08_fix_validate_user_reference_rls.sql`

**🎯 Tujuan:** Fix RLS issue dalam validate_user_reference function  
**📝 Fungsi:**

- Menambahkan SECURITY DEFINER ke validate_user_reference function
- Bypass RLS restrictions saat validasi user references dalam trigger
- Fix masalah "Invalid host_id: user does not exist" saat join game
- Memastikan trigger bisa mengakses profiles table tanpa RLS restrictions
- **Sebelumnya script 10**

---

### 🗂️ **File Obsolete (TIDAK PERLU DIJALANKAN):**

Prefix `OBSOLETE_` menandakan file-file yang sudah tidak digunakan:

- `OBSOLETE_uuid_to_text_migration.sql` - Versi awal migrasi (diganti dengan script 01)
- `OBSOLETE_fix_functions_and_triggers.sql` - Versi tanpa XID support (diganti dengan script 02)
- `OBSOLETE_add_auth_user_id_column.sql` - Sudah terintegrasi dalam script 01
- `OBSOLETE_fix_profiles_trigger.sql` - Versi awal trigger fix (diganti dengan script 03)

---

## 🚀 **Cara Menjalankan:**

1. **Backup database** terlebih dahulu
2. Jalankan script **berurutan dari 01 sampai 08** di SQL Editor Supabase
3. Verify setiap script berhasil sebelum lanjut ke script berikutnya
4. Test aplikasi setelah semua script selesai

## ⚠️ **Penting:**

- **JANGAN** skip atau ubah urutan script
- **PASTIKAN** setiap script berhasil sebelum lanjut
- **BACKUP** database sebelum menjalankan
- Script 01 dan 02 adalah **INTI** dari migrasi
- Script 03, 04, 05, 06, 07, dan 08 adalah **PERBAIKAN** untuk masalah spesifik

## 🎯 **Hasil Akhir:**

Setelah menjalankan semua script:

- ✅ Semua ID menggunakan format XID (20 karakter, sortable)
- ✅ `profiles` memiliki dual ID system (`id` = XID, `auth_user_id` = UUID)
- ✅ Foreign key constraints berfungsi dengan benar
- ✅ RLS policies mendukung XID system
- ✅ All functions dan triggers terupdate untuk XID
- ✅ Frontend dan backend konsisten menggunakan XID

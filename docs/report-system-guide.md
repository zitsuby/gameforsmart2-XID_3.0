# Sistem Laporan dan Admin - Panduan Setup

## Overview

Sistem laporan memungkinkan pengguna untuk melaporkan pelanggaran dan admin untuk mengelola laporan tersebut. Sistem ini mencakup:

- **User Reports**: Pengguna dapat melaporkan konten atau pengguna yang melanggar
- **Admin Dashboard**: Admin dapat melihat dan mengelola laporan
- **Violation Management**: Sistem untuk memberikan sanksi kepada pengguna
- **Activity Logging**: Mencatat semua tindakan admin

## Setup Database

1. **Jalankan script database untuk sistem laporan:**
   ```bash
   # Jalankan di Supabase SQL Editor atau psql
   # File: scripts/16-add-reports-and-admin-system.sql
   ```

2. **Buat admin user pertama:**
   ```bash
   # File: scripts/17-create-admin-user.sql
   # Ikuti instruksi dalam file tersebut
   ```

## Fitur Utama

### Untuk Pengguna (User)

1. **Membuat Laporan**
   - Akses melalui tombol "Laporkan" di berbagai tempat dalam aplikasi
   - Atau melalui halaman "Laporan Saya" di dashboard
   - Pilih jenis pelanggaran dan berikan deskripsi detail

2. **Melihat Status Laporan**
   - Akses halaman `/dashboard/reports`
   - Lihat status: Menunggu, Sedang Ditinjau, Selesai, Ditolak
   - Baca tanggapan dari tim admin

### Untuk Admin

1. **Dashboard Admin**
   - Akses halaman `/admin`
   - Lihat statistik laporan dan pengguna
   - Monitor aktivitas platform

2. **Kelola Laporan**
   - Akses halaman `/admin/reports`
   - Review dan proses laporan dari pengguna
   - Ubah status laporan
   - Berikan catatan untuk pengguna
   - Buat pelanggaran untuk pengguna yang melanggar

3. **Kelola Pelanggaran**
   - Berikan peringatan kepada pengguna
   - Banned sementara atau permanen
   - Hapus konten yang melanggar

## Jenis Laporan

1. **Pelecehan (Harassment)** - Intimidasi atau pelecehan terhadap pengguna lain
2. **Konten Tidak Pantas (Inappropriate Content)** - Konten yang melanggar aturan
3. **Kecurangan (Cheating)** - Kecurangan dalam permainan atau quiz
4. **Spam** - Konten berulang yang mengganggu
5. **Ujaran Kebencian (Hate Speech)** - Ujaran kebencian atau diskriminasi
6. **Penyamaran (Impersonation)** - Menyamar sebagai orang lain
7. **Hak Cipta (Copyright)** - Pelanggaran hak cipta
8. **Lainnya (Other)** - Pelanggaran lain yang tidak masuk kategori di atas

## Jenis Pelanggaran

1. **Peringatan (Warning)** - Peringatan kepada pengguna
2. **Banned Sementara (Temporary Ban)** - Banned dengan batas waktu
3. **Banned Permanen (Permanent Ban)** - Banned tanpa batas waktu
4. **Hapus Konten (Content Removal)** - Hapus konten yang melanggar

## Tingkat Keparahan

- **Rendah (Low)** - Pelanggaran ringan
- **Sedang (Medium)** - Pelanggaran sedang
- **Tinggi (High)** - Pelanggaran serius
- **Kritis (Critical)** - Pelanggaran sangat serius

## API Endpoints

### User Endpoints
- `POST /api/reports/create` - Membuat laporan baru
- `GET /api/reports/list` - Daftar laporan pengguna
- `GET /api/reports/[id]` - Detail laporan

### Admin Endpoints
- `GET /api/admin/dashboard` - Data dashboard admin
- `PATCH /api/reports/[id]` - Update status laporan
- `GET /api/admin/users/[id]/violations` - Riwayat pelanggaran pengguna
- `POST /api/admin/users/[id]/violations` - Buat pelanggaran baru
- `GET /api/admin/reports/categories` - Kategori laporan

## Cara Menggunakan Komponen

### ReportForm Component

```tsx
import ReportForm from '@/components/user/report-form'

// Untuk melaporkan pengguna
<ReportForm
  reportedUserId="user-id"
  reportedContentType="user"
  onReportSubmitted={() => console.log('Report submitted')}
/>

// Untuk melaporkan quiz
<ReportForm
  reportedContentType="quiz"
  reportedContentId="quiz-id"
  onReportSubmitted={handleReportSubmitted}
/>
```

## Security Features

1. **Row Level Security (RLS)** - Pengguna hanya bisa melihat laporan mereka sendiri
2. **Admin Role Check** - Verifikasi admin di setiap endpoint admin
3. **Input Validation** - Validasi semua input dari user
4. **Activity Logging** - Semua tindakan admin dicatat

## Monitoring dan Analytics

Dashboard admin menyediakan:
- Jumlah laporan pending
- Total laporan dan pengguna
- Grafik laporan berdasarkan jenis dan status
- Riwayat laporan terbaru
- Statistik pelanggaran aktif

## Best Practices

1. **Response Time** - Usahakan memproses laporan dalam 1-3 hari kerja
2. **Documentation** - Selalu berikan catatan yang jelas saat memproses laporan
3. **Escalation** - Laporan serius harus segera ditindaklanjuti
4. **Transparency** - Berikan feedback yang jelas kepada pelapor
5. **Consistency** - Terapkan aturan secara konsisten

## Troubleshooting

### User tidak bisa membuat laporan
- Pastikan user sudah login
- Check apakah API endpoint berfungsi
- Periksa validasi form

### Admin tidak bisa akses halaman admin
- Pastikan user memiliki `is_admin = true` atau `role = 'admin'/'moderator'`
- Check session token
- Periksa RLS policies

### Laporan tidak muncul di dashboard admin
- Periksa RLS policies untuk tabel reports
- Pastikan query admin menggunakan `adminView = true`
- Check database connection

## Future Enhancements

1. **Email Notifications** - Notifikasi email untuk laporan baru
2. **Automated Moderation** - AI untuk deteksi konten otomatis
3. **Appeal System** - Sistem banding untuk pengguna yang di-ban
4. **Bulk Actions** - Tindakan massal untuk admin
5. **Advanced Analytics** - Analytics lebih detail untuk admin

## Support

Jika ada pertanyaan atau masalah dengan sistem laporan, silakan hubungi tim development atau buat issue di repository ini.

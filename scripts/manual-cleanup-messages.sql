-- Manual cleanup script untuk menghapus semua pesan group yang lebih dari 24 jam
-- Jalankan script ini jika ingin melakukan cleanup manual

-- 1. Backup data sebelum menghapus (optional)
-- CREATE TABLE group_messages_backup AS 
-- SELECT * FROM public.group_messages 
-- WHERE created_at < NOW() - INTERVAL '24 hours';

-- 2. Hapus pesan yang lebih dari 24 jam
DELETE FROM public.group_messages 
WHERE created_at < NOW() - INTERVAL '24 hours';

-- 3. Lihat hasil cleanup
SELECT 
  'Cleanup completed at ' || NOW() as status,
  COUNT(*) as remaining_messages
FROM public.group_messages;

-- 4. Cleanup berdasarkan group tertentu (jika diperlukan)
-- Ganti 'GROUP_ID_HERE' dengan ID group yang ingin di-cleanup
-- DELETE FROM public.group_messages 
-- WHERE group_id = 'GROUP_ID_HERE' 
-- AND created_at < NOW() - INTERVAL '24 hours';

-- 5. Cleanup dengan waktu kustomisasi (contoh: 12 jam)
-- DELETE FROM public.group_messages 
-- WHERE created_at < NOW() - INTERVAL '12 hours';

-- 6. Melihat statistik pesan per group
SELECT 
  g.name as group_name,
  COUNT(gm.id) as message_count,
  MIN(gm.created_at) as oldest_message,
  MAX(gm.created_at) as newest_message
FROM public.groups g
LEFT JOIN public.group_messages gm ON g.id = gm.group_id
GROUP BY g.id, g.name
ORDER BY message_count DESC;

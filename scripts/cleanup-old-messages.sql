-- Script untuk menghapus pesan group yang lebih dari 24 jam
-- Script ini dapat dijadwalkan untuk dijalankan secara otomatis di Supabase

-- Function untuk cleanup pesan lama
CREATE OR REPLACE FUNCTION cleanup_old_group_messages()
RETURNS void AS $$
BEGIN
  -- Hapus pesan yang lebih dari 24 jam
  DELETE FROM public.group_messages 
  WHERE created_at < NOW() - INTERVAL '24 hours';
  
  -- Log jumlah pesan yang dihapus
  RAISE NOTICE 'Old group messages cleaned up at %', NOW();
END;
$$ LANGUAGE plpgsql;

-- Grant permission ke authenticated users
GRANT EXECUTE ON FUNCTION cleanup_old_group_messages() TO authenticated;

-- Manual cleanup (jalankan sekali untuk menghapus pesan lama yang ada)
SELECT cleanup_old_group_messages();

-- Untuk membuat cron job (jika menggunakan pg_cron extension)
-- SELECT cron.schedule('cleanup-messages', '0 */6 * * *', 'SELECT cleanup_old_group_messages();');

-- Alternative: Trigger yang berjalan sebelum insert pesan baru
CREATE OR REPLACE FUNCTION trigger_cleanup_before_insert()
RETURNS TRIGGER AS $$
BEGIN
  -- Cleanup pesan lama sebelum insert pesan baru
  DELETE FROM public.group_messages 
  WHERE group_id = NEW.group_id 
  AND created_at < NOW() - INTERVAL '24 hours';
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger
DROP TRIGGER IF EXISTS cleanup_before_message_insert ON public.group_messages;
CREATE TRIGGER cleanup_before_message_insert
  BEFORE INSERT ON public.group_messages
  FOR EACH ROW
  EXECUTE FUNCTION trigger_cleanup_before_insert();

-- RLS Policy untuk memastikan cleanup hanya dilakukan oleh user yang berhak
CREATE POLICY "Users can cleanup their group messages" ON public.group_messages
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.group_members 
      WHERE group_id = group_messages.group_id 
      AND user_id = auth.uid()
    )
  );

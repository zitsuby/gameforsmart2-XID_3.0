# Game Invite Notification Cleanup System

## Overview

Sistem otomatis untuk menghapus notifikasi undangan game (game invite) ketika sesi game berakhir. Ini memastikan bahwa notifikasi tidak menumpuk dan user tidak menerima undangan untuk game yang sudah selesai.

## Fitur Utama

### 1. **Auto-Cleanup di Backend (Database Trigger)**
- ✅ Otomatis menghapus notifikasi ketika game session berakhir
- ✅ Menggunakan PostgreSQL trigger untuk performa optimal
- ✅ Berjalan di database level untuk konsistensi data

### 2. **Real-time Cleanup di Frontend**
- ✅ Mendengarkan perubahan session via Supabase Realtime
- ✅ Langsung membersihkan notifikasi di client side
- ✅ Tidak perlu refresh halaman

### 3. **Initial Cleanup**
- ✅ Membersihkan notifikasi lama saat aplikasi pertama kali dimuat
- ✅ Menghapus notifikasi untuk session yang sudah berakhir sebelumnya

## Cara Kerja

### Backend (Database)

```sql
-- Trigger otomatis berjalan ketika game_sessions.status berubah menjadi 'ended' atau 'completed'
CREATE TRIGGER trigger_cleanup_game_invite_on_session_end
    AFTER UPDATE ON game_sessions
    FOR EACH ROW
    WHEN (NEW.status IN ('ended', 'completed'))
    EXECUTE FUNCTION cleanup_game_invite_notifications_on_session_end();
```

**Alur:**
1. Host mengakhiri game session → status berubah ke `ended` atau `completed`
2. Database trigger terdeteksi
3. Function `cleanup_game_invite_notifications_on_session_end()` berjalan
4. Mencari semua notifikasi tipe `game_invite` dengan `session_id` yang sama
5. Menghapus notifikasi tersebut dari kolom `profiles.notifications` (JSONB)

### Frontend (React Hooks)

#### 1. **useGameInviteCleanup()**
Hook untuk mendengarkan perubahan session secara real-time.

```tsx
import { useGameInviteCleanup } from '@/hooks/use-game-invite-cleanup';

function MyComponent() {
  // Otomatis subscribe ke perubahan game sessions
  useGameInviteCleanup();
  
  // Atau gunakan manual cleanup
  const { manualCleanup } = useGameInviteCleanup();
  
  const handleEndGame = async (sessionId: string) => {
    // ... end game logic
    await manualCleanup(sessionId);
  };
}
```

#### 2. **useCleanupEndedSessionNotifications()**
Hook untuk cleanup initial saat aplikasi dimuat.

```tsx
import { useCleanupEndedSessionNotifications } from '@/hooks/use-game-invite-cleanup';

function App() {
  // Otomatis cleanup notifikasi lama saat mount
  useCleanupEndedSessionNotifications();
}
```

### Integration di NotificationProvider

Sudah terintegrasi otomatis di `components/notification-provider.tsx`:

```tsx
export function NotificationProvider({ children }: NotificationProviderProps) {
  useGroupNotifications()
  useGameInviteCleanup()  // ✅ Auto cleanup saat session berakhir
  useCleanupEndedSessionNotifications()  // ✅ Cleanup notifikasi lama
  
  return <>{children}</>
}
```

## Manual Cleanup Functions

Tersedia beberapa utility function di `lib/notification-cleanup.ts`:

### 1. Cleanup untuk Session Tertentu

```typescript
import { cleanupGameInviteNotificationsForSession } from '@/lib/notification-cleanup';

// Cleanup notifikasi untuk session tertentu
const result = await cleanupGameInviteNotificationsForSession(sessionId);
console.log(`Cleaned up ${result.cleanedCount} notifications`);
```

### 2. Cleanup untuk User Tertentu

```typescript
import { cleanupGameInviteNotificationsForUser } from '@/lib/notification-cleanup';

// Cleanup notifikasi game invite untuk user tertentu
await cleanupGameInviteNotificationsForUser(userId, sessionId);
```

### 3. Cleanup Semua Session yang Berakhir

```typescript
import { cleanupAllEndedSessionNotifications } from '@/lib/notification-cleanup';

// Cleanup semua notifikasi untuk session yang sudah ended
const result = await cleanupAllEndedSessionNotifications();
console.log(`Cleaned up ${result.cleanedCount} notifications`);
```

### 4. Cleanup Expired Notifications

```typescript
import { cleanupExpiredNotifications } from '@/lib/notification-cleanup';

// Cleanup notifikasi yang sudah kadaluarsa (berdasarkan expires_at)
const result = await cleanupExpiredNotifications();
```

## Implementasi di Host Page

Ketika host mengakhiri game, notifikasi akan otomatis dibersihkan oleh trigger. Namun untuk memastikan, bisa juga dipanggil manual:

```typescript
// app/host/[id]/page.tsx
import { cleanupGameInviteNotificationsForSession } from '@/lib/notification-cleanup';

const handleEndGame = async () => {
  try {
    // Update game session status
    await supabase
      .from('game_sessions')
      .update({ status: 'ended', ended_at: new Date().toISOString() })
      .eq('id', sessionId);
    
    // Trigger otomatis akan cleanup notifikasi
    // Tapi bisa juga manual cleanup untuk memastikan
    await cleanupGameInviteNotificationsForSession(sessionId);
    
    toast({
      title: "Game Ended",
      description: "All invite notifications have been cleared"
    });
  } catch (error) {
    console.error("Error ending game:", error);
  }
};
```

## Database Functions (RPC)

### cleanup_game_invite_for_session(session_id)

Cleanup notifikasi untuk session tertentu.

```sql
SELECT cleanup_game_invite_for_session('uuid-session-id');
-- Returns: Integer (jumlah profile yang diupdate)
```

### cleanup_all_ended_session_notifications()

Cleanup semua notifikasi untuk session yang sudah berakhir.

```sql
SELECT cleanup_all_ended_session_notifications();
-- Returns: Integer (jumlah profile yang diupdate)
```

## Struktur Notifikasi Game Invite

```typescript
interface GameInviteNotification {
  id: string;
  type: 'game_invite';
  title: string;
  message: string;
  data: {
    session_id: string;  // ID session yang digunakan untuk cleanup
    quiz_id: string;
    quiz_title: string;
    host_id: string;
    host_username: string;
    // ... other data
  };
  is_read: boolean;
  read_at: string | null;
  created_at: string;
  expires_at: string | null;
}
```

## Migration Script

Untuk install sistem cleanup, jalankan migration:

```bash
# Run SQL migration
psql -d your_database -f scripts/migrations/cleanup_game_invite_notifications.sql
```

Atau via Supabase SQL Editor:
1. Buka Supabase Dashboard → SQL Editor
2. Copy isi file `scripts/migrations/cleanup_game_invite_notifications.sql`
3. Run script

## Testing

### Test Auto-Cleanup

1. Buat game session
2. Invite beberapa player (mereka akan dapat notifikasi)
3. End game session
4. Cek bahwa notifikasi invite sudah hilang dari profiles.notifications

```typescript
// Check notifications before ending game
const { data: beforeEnd } = await supabase
  .from('profiles')
  .select('notifications')
  .eq('id', userId)
  .single();

console.log('Before:', beforeEnd.notifications.filter(n => n.type === 'game_invite'));

// End game
await supabase
  .from('game_sessions')
  .update({ status: 'ended' })
  .eq('id', sessionId);

// Wait a bit for trigger to execute
await new Promise(resolve => setTimeout(resolve, 1000));

// Check notifications after
const { data: afterEnd } = await supabase
  .from('profiles')
  .select('notifications')
  .eq('id', userId)
  .single();

console.log('After:', afterEnd.notifications.filter(n => n.type === 'game_invite'));
// Should be empty or not contain notifications for this session
```

### Test Manual Cleanup

```typescript
const result = await cleanupGameInviteNotificationsForSession(sessionId);
console.log('Cleanup result:', result);
// { success: true, cleanedCount: 5 }
```

## Performance Considerations

1. **Database Index**: Index GIN pada `profiles.notifications` untuk query cepat
2. **Trigger Efficiency**: Hanya berjalan ketika status berubah ke 'ended'/'completed'
3. **Batch Operations**: Function cleanup menggunakan batch update untuk performa
4. **Client-side Caching**: React Query untuk cache data notifikasi

## Troubleshooting

### Notifikasi tidak terhapus otomatis

1. Cek apakah trigger sudah installed:
```sql
SELECT * FROM pg_trigger WHERE tgname = 'trigger_cleanup_game_invite_on_session_end';
```

2. Cek log error:
```sql
-- Enable logging untuk melihat NOTICE
SET client_min_messages TO NOTICE;
```

3. Manual cleanup:
```typescript
await cleanupGameInviteNotificationsForSession(sessionId);
```

### Function RPC not found

Jika error "function cleanup_game_invite_for_session does not exist":
1. Pastikan migration sudah dijalankan
2. Cek permissions: `GRANT EXECUTE ON FUNCTION ... TO authenticated;`
3. Gunakan fallback manual cleanup

## Best Practices

1. **Selalu set session status ke 'ended'** ketika game selesai
2. **Gunakan hooks di NotificationProvider** untuk auto-cleanup global
3. **Set expires_at** saat membuat notifikasi untuk cleanup otomatis
4. **Run cleanup_all_ended_session_notifications()** secara periodik (cron job)

## Scheduled Cleanup (Optional)

Untuk cleanup periodik, bisa gunakan Supabase Edge Function dengan cron:

```typescript
// edge-functions/cleanup-notifications/index.ts
Deno.serve(async (req) => {
  const result = await supabase.rpc('cleanup_all_ended_session_notifications');
  return new Response(JSON.stringify(result), {
    headers: { 'Content-Type': 'application/json' }
  });
});
```

Schedule via `supabase.yml`:
```yaml
functions:
  cleanup-notifications:
    schedule: '0 0 * * *'  # Run daily at midnight
```

## Changelog

### v1.0.0 (Initial Release)
- ✅ Database trigger untuk auto-cleanup
- ✅ React hooks untuk real-time cleanup
- ✅ Manual cleanup functions
- ✅ Initial cleanup on mount
- ✅ Integration dengan NotificationProvider
- ✅ Documentation dan testing guide


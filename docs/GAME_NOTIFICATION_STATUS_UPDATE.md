# Game Invitation Notification Status Update & Delayed Deletion

## Overview

Sistem notifikasi game invitation telah diupdate dengan fitur:
1. **Status Badge Visual** - Badge indicator untuk status game (pending, started, ended)
2. **Delayed Deletion** - Notifikasi dihapus 1 jam setelah game selesai (bukan instant delete)
3. **Kombinasi Cleanup** - Frontend periodic cleanup + scheduled Edge Function untuk reliability

## Fitur Baru

### 1. Status Badge Indicator

Notifikasi game invitation sekarang menampilkan badge visual berdasarkan status game:

- **Pending** (default): Tampilan normal, hijau
- **🎮 Started** (kuning/orange): Game sudah dimulai, masih bisa join
- **✅ Ended** (abu-abu): Game sudah selesai, button disabled

### 2. Delayed Deletion (1 Jam)

Sebelumnya notifikasi langsung dihapus saat game ended. Sekarang:
- Saat game ended: notifikasi tetap muncul dengan badge "✅ Ended"
- Button "Join" disabled dengan text "Game Ended"
- Setelah 1 jam dari `ended_at`: notifikasi hard delete otomatis

### 3. Real-time Status Update

Status badge update secara real-time tanpa refresh:
- Host start game → Badge berubah "🎮 Started"
- Host end game → Badge berubah "✅ Ended" + button disabled
- 1 jam setelah ended → Notification hilang dari dashboard

## Cara Kerja Sistem

### Database Level (Trigger)

```sql
-- Trigger untuk update status saat game started/ended
CREATE TRIGGER trigger_update_game_invite_on_status_change
    AFTER UPDATE ON game_sessions
    FOR EACH ROW
    WHEN (
        (NEW.status = 'active' AND OLD.status = 'waiting') OR
        (NEW.status IN ('ended', 'completed') AND OLD.status NOT IN ('ended', 'completed'))
    )
    EXECUTE FUNCTION update_game_invite_on_status_change();
```

**Alur:**
1. Game status berubah → Trigger terdeteksi
2. Update `game_status` di notification data:
   - `waiting` → `active`: Set `game_status = 'started'`
   - `active` → `ended/completed`: Set `game_status = 'ended'` + `scheduled_deletion_at = NOW() + 1 hour`
3. Notifikasi tetap ada di database dengan status update

### Frontend Level (Real-time Hook)

```typescript
// hooks/use-game-invite-cleanup.tsx
export function useGameInviteCleanup() {
  // Subscribe ke game started
  supabase
    .channel("game-session-started")
    .on("postgres_changes", { filter: `status=eq.active` }, async (payload) => {
      await updateGameInviteStatus(payload.new.id, "started");
    });

  // Subscribe ke game ended
  supabase
    .channel("game-session-ended")
    .on("postgres_changes", { filter: `status=in.(ended,completed)` }, async (payload) => {
      await updateGameInviteStatus(payload.new.id, "ended");
    });
}
```

**Alur:**
1. Supabase Realtime detect perubahan `game_sessions.status`
2. Hook update notification di profile user
3. Dashboard re-render dengan badge baru

### Cleanup System (Kombinasi Frontend + Backend)

#### Frontend Periodic Cleanup

```typescript
// Runs every 5 minutes in user session
export function useCleanupEndedSessionNotifications() {
  useEffect(() => {
    // Filter expired notifications
    const filteredNotifications = notifications.filter((notif) => {
      if (notif.scheduled_deletion_at) {
        return new Date(notif.scheduled_deletion_at) > new Date();
      }
      return true;
    });
    
    // Periodic cleanup every 5 minutes
    const intervalId = setInterval(cleanup, 5 * 60 * 1000);
  }, [user]);
}
```

**Keuntungan:**
- Instant cleanup saat user aktif
- Tidak butuh server resources
- Real-time feedback

#### Backend Scheduled Cleanup (Edge Function)

```typescript
// supabase/functions/cleanup-expired-notifications/index.ts
// Runs every 15 minutes via cron
Deno.serve(async (req) => {
  const { data } = await supabase.rpc("cleanup_expired_game_notifications");
  return { cleanedCount: data };
});
```

**Keuntungan:**
- Cleanup tetap berjalan meski user tidak aktif
- Reliable, tidak tergantung client
- Cleanup batch untuk efisiensi

## Setup & Installation

### 1. Database Migration

Jalankan migration untuk update trigger dan function:

```bash
# Via psql
psql -d your_database -f scripts/migrations/update_game_notification_lifecycle.sql

# Atau via Supabase SQL Editor
# Copy isi file dan run di SQL Editor
```

### 2. Deploy Edge Function (Optional tapi Recommended)

```bash
# Deploy Edge Function
supabase functions deploy cleanup-expired-notifications

# Set environment variables
supabase secrets set SUPABASE_URL=your_url
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=your_key
```

### 3. Setup Cron Schedule

**Via Supabase Dashboard:**
1. Go to Edge Functions → `cleanup-expired-notifications`
2. Enable "Cron" schedule
3. Set schedule: `*/15 * * * *` (every 15 minutes)

**Via External Cron (Alternative):**
```bash
# Add to crontab
*/15 * * * * curl -X POST https://[project-ref].supabase.co/functions/v1/cleanup-expired-notifications \
  -H "Authorization: Bearer [anon-key]"
```

### 4. Verify Installation

**Check Trigger:**
```sql
SELECT * FROM pg_trigger 
WHERE tgname = 'trigger_update_game_invite_on_status_change';
```

**Check Function:**
```sql
SELECT proname FROM pg_proc 
WHERE proname = 'cleanup_expired_game_notifications';
```

**Test Manual Cleanup:**
```typescript
import { cleanupExpiredGameNotifications } from '@/lib/notification-cleanup';

const result = await cleanupExpiredGameNotifications();
console.log(`Cleaned ${result.cleanedCount} notifications`);
```

## Files Modified/Created

### New Files

1. **`scripts/migrations/update_game_notification_lifecycle.sql`**
   - Database trigger dan function untuk status tracking
   - Delayed deletion logic (1 hour)

2. **`supabase/functions/cleanup-expired-notifications/index.ts`**
   - Edge Function untuk scheduled cleanup
   - Runs every 15 minutes

3. **`supabase/functions/cleanup-expired-notifications/deno.json`**
   - Deno configuration untuk Edge Function

4. **`docs/GAME_NOTIFICATION_STATUS_UPDATE.md`**
   - Documentation lengkap

### Modified Files

1. **`hooks/use-game-invite-cleanup.tsx`**
   - Added subscription untuk game started status
   - Update logic dari delete ke status update
   - Periodic cleanup every 5 minutes

2. **`components/dashboard-layout.tsx`**
   - Added badge UI indicators (🎮 Started, ✅ Ended)
   - Filter expired notifications
   - Disable Join button for ended games

3. **`lib/notification-cleanup.ts`**
   - Added `updateGameNotificationStatus()` function
   - Added `cleanupExpiredGameNotifications()` function
   - Added `getGameSessionStatus()` helper

## Usage Examples

### For Host (End Game)

Game akan otomatis update notifikasi via trigger:

```typescript
// Cukup update status, trigger akan handle notification update
await supabase
  .from("game_sessions")
  .update({ 
    status: "ended",
    ended_at: new Date().toISOString() 
  })
  .eq("id", sessionId);

// ✅ Notifikasi otomatis update dengan status "ended"
// ✅ Scheduled untuk delete 1 jam kemudian
```

### Manual Status Update (If Needed)

```typescript
import { updateGameNotificationStatus } from '@/lib/notification-cleanup';

// Update status to started
await updateGameNotificationStatus(sessionId, "started");

// Update status to ended
await updateGameNotificationStatus(sessionId, "ended");
```

### Manual Cleanup Expired Notifications

```typescript
import { cleanupExpiredGameNotifications } from '@/lib/notification-cleanup';

const result = await cleanupExpiredGameNotifications();
console.log(`Cleaned up ${result.cleanedCount} expired notifications`);
```

## Testing Workflow

### Test Complete Flow

1. **Create Game & Invite Players**
   ```
   ✅ Notifikasi muncul dengan badge normal (hijau)
   ✅ game_status: null atau "pending"
   ```

2. **Host Start Game**
   ```
   ✅ Badge berubah "🎮 Started" (kuning)
   ✅ game_status: "started"
   ✅ Button masih enabled
   ```

3. **Host End Game**
   ```
   ✅ Badge berubah "✅ Ended" (abu-abu)
   ✅ game_status: "ended"
   ✅ Button disabled dengan text "Game Ended"
   ✅ scheduled_deletion_at: ended_at + 1 hour
   ```

4. **Wait 1 Hour**
   ```
   ✅ Notifikasi hilang dari dashboard
   ✅ Hard delete dari database
   ```

### Test Checklist

- [ ] Badge muncul saat game started
- [ ] Badge berubah saat game ended
- [ ] Button disabled untuk ended games
- [ ] Notifikasi hilang setelah 1 jam
- [ ] Real-time update working tanpa refresh
- [ ] Periodic cleanup berjalan (5 min interval)
- [ ] Edge Function cleanup working (15 min interval)

## Troubleshooting

### Notifikasi tidak update status

**Check trigger:**
```sql
SELECT * FROM pg_trigger WHERE tgname LIKE '%game_invite%';
```

**Check notification data:**
```sql
SELECT 
  id, 
  username,
  jsonb_pretty(notifications) 
FROM profiles 
WHERE notifications @> '[{"type":"game_invitation"}]'::jsonb
LIMIT 5;
```

### Badge tidak muncul di UI

**Check notification structure:**
```typescript
console.log("Game status:", notification.data.game_status);
console.log("Scheduled deletion:", notification.scheduled_deletion_at);
```

**Verify hook is running:**
```typescript
// Should see in console:
// "Game session started: ..."
// "Updated game invite notification status to 'started' for session ..."
```

### Cleanup tidak berjalan

**Check Edge Function logs:**
```bash
supabase functions logs cleanup-expired-notifications
```

**Manual trigger:**
```bash
curl -X POST https://[project-ref].supabase.co/functions/v1/cleanup-expired-notifications \
  -H "Authorization: Bearer [anon-key]"
```

## Performance Considerations

### Database
- Trigger hanya berjalan saat status change (optimal)
- Index pada `game_sessions.status` untuk fast lookup
- GIN index pada `profiles.notifications` untuk JSONB query

### Frontend
- Periodic cleanup every 5 minutes (not too frequent)
- Filter expired saat fetch (no additional queries)
- Real-time update via Supabase channels (instant)

### Backend
- Edge Function runs every 15 minutes (reasonable frequency)
- Batch update profiles for efficiency
- Service role key untuk bypass RLS

## Best Practices

1. **Always set game status properly**
   ```typescript
   // ✅ Good
   await updateGameSession(id, { 
     status: "ended", 
     ended_at: new Date().toISOString() 
   });
   
   // ❌ Bad
   await updateGameSession(id, { status: "ended" }); // Missing ended_at
   ```

2. **Use scheduled cleanup as backup**
   - Frontend cleanup: instant feedback
   - Edge Function: reliability guarantee

3. **Monitor cleanup frequency**
   - Frontend: 5 minutes (adjust if needed)
   - Edge Function: 15 minutes (adjust if needed)

4. **Set proper expired time**
   - Default: 1 hour after ended
   - Adjust if needed in trigger

## Future Enhancements

Possible improvements:
- [ ] Configurable deletion delay (1 hour, 2 hours, etc.)
- [ ] Admin panel untuk monitor cleanup statistics
- [ ] Push notification saat game started/ended
- [ ] Email notification untuk missed invitations
- [ ] Analytics untuk invitation conversion rate

## Changelog

### v2.0.0 (Current)
- ✅ Added status badge indicators (pending, started, ended)
- ✅ Implemented delayed deletion (1 hour after ended)
- ✅ Added real-time status update via Supabase channels
- ✅ Created Edge Function for scheduled cleanup
- ✅ Frontend periodic cleanup every 5 minutes
- ✅ Disable Join button for ended games

### v1.0.0 (Previous)
- ❌ Instant deletion saat game ended
- ❌ No status indicators
- ❌ No delayed deletion

## References

- [Original Cleanup Implementation](../README_CLEANUP_IMPLEMENTATION.md)
- [Game Invite Cleanup Docs](./GAME_INVITE_CLEANUP.md)
- [Notification System](../NOTIFICATION-JSONB-IMPLEMENTATION-COMPLETE.md)
- [Edge Functions Guide](https://supabase.com/docs/guides/functions)

---

**Status:** ✅ Production Ready

**Last Updated:** {{ current_date }}

**Maintainer:** Development Team



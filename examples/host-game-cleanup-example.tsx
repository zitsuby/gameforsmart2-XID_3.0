/**
 * EXAMPLE: Implementasi cleanup notifikasi game invite di Host Page
 * 
 * File ini menunjukkan cara mengintegrasikan cleanup notifikasi
 * ketika host mengakhiri game session.
 */

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { cleanupGameInviteNotificationsForSession } from "@/lib/notification-cleanup";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface HostPageExampleProps {
  sessionId: string;
  quizId: string;
}

export default function HostPageExample({ sessionId, quizId }: HostPageExampleProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [isEnding, setIsEnding] = useState(false);

  /**
   * Method 1: Mengakhiri game dengan auto-cleanup (via trigger)
   * Trigger database akan otomatis menghapus notifikasi
   */
  const handleEndGameAutoCleanup = async () => {
    try {
      setIsEnding(true);

      // Update session status ke 'ended'
      // Trigger database akan otomatis cleanup notifikasi
      const { error } = await supabase
        .from("game_sessions")
        .update({
          status: "ended",
          ended_at: new Date().toISOString(),
        })
        .eq("id", sessionId);

      if (error) throw error;

      toast({
        title: "✅ Game Ended",
        description: "Session ended and invite notifications have been cleared automatically",
      });

      // Redirect ke results atau dashboard
      router.push(`/host/${sessionId}/results`);
    } catch (error: any) {
      console.error("Error ending game:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to end game",
        variant: "destructive",
      });
    } finally {
      setIsEnding(false);
    }
  };

  /**
   * Method 2: Mengakhiri game dengan manual cleanup
   * Untuk memastikan notifikasi terhapus, bisa panggil manual cleanup
   */
  const handleEndGameManualCleanup = async () => {
    try {
      setIsEnding(true);

      // 1. Update session status
      const { error: updateError } = await supabase
        .from("game_sessions")
        .update({
          status: "ended",
          ended_at: new Date().toISOString(),
        })
        .eq("id", sessionId);

      if (updateError) throw updateError;

      // 2. Manual cleanup notifikasi (untuk memastikan)
      const cleanupResult = await cleanupGameInviteNotificationsForSession(sessionId);

      if (cleanupResult.success) {
        console.log(`✅ Cleaned up ${cleanupResult.cleanedCount || 0} notifications`);
      } else {
        console.warn("Cleanup warning:", cleanupResult.error);
        // Tidak perlu throw error, karena auto-cleanup dari trigger masih berjalan
      }

      toast({
        title: "✅ Game Ended",
        description: `Session ended successfully. ${cleanupResult.cleanedCount || 0} invite notification(s) cleared.`,
      });

      router.push(`/host/${sessionId}/results`);
    } catch (error: any) {
      console.error("Error ending game:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to end game",
        variant: "destructive",
      });
    } finally {
      setIsEnding(false);
    }
  };

  /**
   * Method 3: Mengakhiri game dengan RPC function
   * Menggunakan database function untuk cleanup
   */
  const handleEndGameWithRPC = async () => {
    try {
      setIsEnding(true);

      // 1. Update session status (trigger akan berjalan otomatis)
      const { error: updateError } = await supabase
        .from("game_sessions")
        .update({
          status: "ended",
          ended_at: new Date().toISOString(),
        })
        .eq("id", sessionId);

      if (updateError) throw updateError;

      // 2. Optional: Call RPC function untuk cleanup
      // (Ini redundant karena trigger sudah cleanup, tapi bisa untuk logging)
      const { data: cleanedCount, error: rpcError } = await supabase.rpc(
        "cleanup_game_invite_for_session",
        {
          p_session_id: sessionId,
        }
      );

      if (rpcError) {
        console.warn("RPC cleanup warning:", rpcError);
        // Tidak throw error karena trigger sudah cleanup
      } else {
        console.log(`✅ RPC cleaned up ${cleanedCount || 0} profile(s)`);
      }

      toast({
        title: "✅ Game Ended",
        description: "Session ended and all notifications cleared",
      });

      router.push(`/host/${sessionId}/results`);
    } catch (error: any) {
      console.error("Error ending game:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to end game",
        variant: "destructive",
      });
    } finally {
      setIsEnding(false);
    }
  };

  /**
   * Recommended: Method 1 (Auto-cleanup via trigger)
   * Paling simple dan reliable
   */
  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold">Host Controls</h2>

      {/* End Game Button dengan Confirmation Dialog */}
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button
            variant="destructive"
            size="lg"
            disabled={isEnding}
            className="w-full"
          >
            {isEnding ? "Ending Game..." : "End Game"}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>End This Game?</AlertDialogTitle>
            <AlertDialogDescription>
              This will end the game session and clear all pending invite
              notifications. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleEndGameAutoCleanup}
              className="bg-red-600 hover:bg-red-700"
            >
              End Game
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Info: Notification Cleanup */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <p className="text-sm text-blue-800">
          <strong>ℹ️ Auto-Cleanup:</strong> When you end this game, all pending
          invite notifications will be automatically removed from players'
          notification lists.
        </p>
      </div>
    </div>
  );
}

/**
 * USAGE EXAMPLES IN DIFFERENT SCENARIOS
 */

// Example 1: Simple end game
async function simpleEndGame(sessionId: string) {
  await supabase
    .from("game_sessions")
    .update({ status: "ended", ended_at: new Date().toISOString() })
    .eq("id", sessionId);
  // ✅ Notifikasi otomatis terhapus via trigger
}

// Example 2: End game dengan cleanup verification
async function endGameWithVerification(sessionId: string) {
  // Update status
  await supabase
    .from("game_sessions")
    .update({ status: "ended", ended_at: new Date().toISOString() })
    .eq("id", sessionId);

  // Verify cleanup
  const result = await cleanupGameInviteNotificationsForSession(sessionId);
  console.log("Cleanup result:", result);
}

// Example 3: Cleanup saat timeout/expired
async function handleSessionTimeout(sessionId: string) {
  // Set status to ended
  await supabase
    .from("game_sessions")
    .update({
      status: "ended",
      ended_at: new Date().toISOString(),
      end_reason: "timeout",
    })
    .eq("id", sessionId);
  // ✅ Auto-cleanup via trigger
}

// Example 4: Force cleanup (emergency)
async function forceCleanupAllEndedSessions() {
  const { data: sessions } = await supabase
    .from("game_sessions")
    .select("id")
    .in("status", ["ended", "completed"]);

  if (sessions) {
    for (const session of sessions) {
      await cleanupGameInviteNotificationsForSession(session.id);
    }
  }
}

/**
 * INTEGRATION WITH REALTIME UPDATES
 */
function useRealtimeCleanup(sessionId: string) {
  useEffect(() => {
    const channel = supabase
      .channel(`session-${sessionId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "game_sessions",
          filter: `id=eq.${sessionId}`,
        },
        async (payload) => {
          if (payload.new.status === "ended") {
            // Notifikasi sudah dibersihkan oleh trigger
            // Tapi bisa refresh UI atau redirect
            console.log("Session ended, notifications cleaned up");
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [sessionId]);
}


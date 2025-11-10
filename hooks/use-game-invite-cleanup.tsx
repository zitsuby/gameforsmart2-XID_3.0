"use client";

import { useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/auth-context";
import { useToast } from "@/hooks/use-toast";

/**
 * Hook untuk update status dan cleanup notifikasi game invite
 * Mendengarkan perubahan pada tabel game_sessions untuk status started dan ended
 */
export function useGameInviteCleanup() {
  const { user } = useAuth();
  const { toast } = useToast();
  const channelRef = useRef<any>(null);

  useEffect(() => {
    if (!user) return;

    console.log("🔔 Setting up game status update subscription for user:", user.id);

    // Single channel to listen to all game_sessions updates
    const channel = supabase
      .channel("game-session-status-updates")
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "game_sessions",
        },
        async (payload) => {
          const sessionId = payload.new.id;
          const oldStatus = payload.old?.status;
          const newStatus = payload.new.status;
          const oldCountdown = payload.old?.countdown_started_at;
          const newCountdown = payload.new?.countdown_started_at;

          console.log("🎮 Game session updated:", {
            sessionId,
            oldStatus,
            newStatus,
            countdownStarted: newCountdown ? "Yes" : "No",
          });

          // Update status to STARTED when countdown begins (not when active)
          if (!oldCountdown && newCountdown) {
            console.log("⏰ COUNTDOWN STARTED - Updating notifications to STARTED for session:", sessionId);
            await updateGameInviteStatus(sessionId, "started");
          }

          // Update status to FINISHED when game ends (status becomes ended/completed/finished)
          if (
            (newStatus === "ended" || newStatus === "completed" || newStatus === "finished") &&
            oldStatus !== "ended" &&
            oldStatus !== "completed" &&
            oldStatus !== "finished"
          ) {
            console.log("✅ Game FINISHED - Updating notifications to FINISHED for session:", sessionId);
            await updateGameInviteStatus(sessionId, "finished");
          }
        }
      )
      .subscribe((status) => {
        console.log("📡 Game status subscription status:", status);
        if (status === "SUBSCRIBED") {
          console.log("✅ Successfully subscribed to game_sessions updates");
        }
      });

    channelRef.current = channel;

    // Cleanup subscription on unmount
    return () => {
      if (channelRef.current) {
        console.log("🔌 Unsubscribing from game_sessions updates");
        supabase.removeChannel(channelRef.current);
      }
    };
  }, [user]);

  /**
   * Update status notifikasi game invite untuk session tertentu
   */
  const updateGameInviteStatus = async (
    sessionId: string,
    status: "started" | "ended" | "finished"
  ) => {
    if (!user) return;

    try {
      // Get user profile ID
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("id, notifications")
        .eq("auth_user_id", user.id)
        .single();

      if (profileError || !profileData) {
        console.error("Error fetching profile:", profileError);
        return;
      }

      const notifications = profileData.notifications || [];

      // Update game invite notifications for this session
      const updatedNotifications = notifications.map((notif: any) => {
        if (
          (notif.type === "game_invitation" ||
            notif.type === "game_invite" ||
            notif.type === "group_quiz_invitation") &&
          notif.data?.session_id === sessionId
        ) {
          return {
            ...notif,
            data: {
              ...notif.data,
              game_status: status,
            },
            ...((status === "ended" || status === "finished") && {
              scheduled_deletion_at: new Date(
                Date.now() + 60 * 60 * 1000
              ).toISOString(),
            }),
          };
        }
        return notif;
      });

      // Update jika ada perubahan
      if (
        JSON.stringify(updatedNotifications) !== JSON.stringify(notifications)
      ) {
        const { error: updateError } = await supabase
          .from("profiles")
          .update({
            notifications: updatedNotifications,
            updated_at: new Date().toISOString(),
          })
          .eq("id", profileData.id);

        if (updateError) {
          console.error("Error updating notifications:", updateError);
        } else {
          console.log(
            `✅ Updated game invite notification status to "${status}" for session ${sessionId}`
          );
        }
      }
    } catch (error) {
      console.error("Error updating game invite notification status:", error);
    }
  };

  /**
   * Manual update untuk session tertentu (dapat dipanggil dari komponen)
   */
  const manualUpdateStatus = async (
    sessionId: string,
    status: "started" | "ended" | "finished"
  ) => {
    await updateGameInviteStatus(sessionId, status);
  };

  return {
    manualUpdateStatus,
  };
}

/**
 * Hook untuk cleanup notifikasi game invite yang sudah expired
 * Berguna untuk cleanup saat pertama kali load aplikasi dan periodic cleanup
 */
export function useCleanupEndedSessionNotifications() {
  const { user } = useAuth();

  useEffect(() => {
    if (!user) return;

    const cleanupExpiredNotifications = async () => {
      try {
        // Get user profile
        const { data: profileData, error: profileError } = await supabase
          .from("profiles")
          .select("id, notifications")
          .eq("auth_user_id", user.id)
          .single();

        if (profileError || !profileData) return;

        const notifications = profileData.notifications || [];
        const now = new Date();

        // Filter out expired notifications (scheduled_deletion_at sudah lewat)
        const filteredNotifications = notifications.filter((notif: any) => {
          // Check if notification is expired
          if (
            (notif.type === "game_invitation" ||
              notif.type === "game_invite" ||
              notif.type === "group_quiz_invitation") &&
            notif.scheduled_deletion_at
          ) {
            const deletionTime = new Date(notif.scheduled_deletion_at);
            if (deletionTime <= now) {
              return false; // Filter out (delete)
            }
          }
          return true; // Keep
        });

        // Update profile if any notifications were removed
        if (filteredNotifications.length < notifications.length) {
          const { error: updateError } = await supabase
            .from("profiles")
            .update({
              notifications: filteredNotifications,
              updated_at: new Date().toISOString(),
            })
            .eq("id", profileData.id);

          if (!updateError) {
            console.log(
              `✅ Cleaned up ${notifications.length - filteredNotifications.length} expired game notifications`
            );
          }
        }
      } catch (error) {
        console.error("Error in cleanup expired notifications:", error);
      }
    };

    // Run cleanup after a short delay to avoid blocking initial render
    const timeoutId = setTimeout(cleanupExpiredNotifications, 2000);

    // Run periodic cleanup every 5 minutes
    const intervalId = setInterval(cleanupExpiredNotifications, 5 * 60 * 1000);

    return () => {
      clearTimeout(timeoutId);
      clearInterval(intervalId);
    };
  }, [user]);
}


"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

interface AccountStatus {
  is_blocked: boolean;
  blocked_at?: string | null;
}

export function useAccountProtection() {
  const { user } = useAuth();
  const router = useRouter();
  const [accountStatus, setAccountStatus] = useState<AccountStatus | null>(
    null
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      checkAccountStatus();

      // Listen untuk perubahan real-time pada profile
      const channel = supabase
        .channel("account_status")
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "profiles",
            filter: `auth_user_id=eq.${user.id}`,
          },
          (payload) => {
            const newProfile = payload.new;
            setAccountStatus({
              is_blocked: newProfile.is_blocked,
              blocked_at: newProfile.blocked_at,
            });
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [user]);

  const checkAccountStatus = async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    try {
      const { data: profile, error } = await supabase
        .from("profiles")
        .select("is_blocked, blocked_at")
        .eq("auth_user_id", user.id)
        .maybeSingle();

      if (error) {
        console.error("Error checking account status:", error);
        setLoading(false);
        return;
      }

      if (!profile) {
        // Profile doesn't exist yet, set default safe values
        setAccountStatus({
          is_blocked: false,
          blocked_at: null,
        });
        setLoading(false);
        return;
      }

      setAccountStatus(profile);
      setLoading(false);
    } catch (error) {
      console.error("Error in checkAccountStatus:", error);
      setLoading(false);
    }
  };

  // Fungsi untuk memeriksa apakah user bisa mengakses fitur tertentu
  const canAccessFeature = (
    featureName: string
  ): { allowed: boolean; reason?: string } => {
    if (!accountStatus) {
      return { allowed: true };
    }

    if (accountStatus.is_blocked) {
      const blockedDate = accountStatus.blocked_at
        ? new Date(accountStatus.blocked_at).toLocaleDateString("id-ID", {
            year: "numeric",
            month: "long",
            day: "numeric",
          })
        : "";
      return {
        allowed: false,
        reason: `Akun Anda telah diblokir oleh admin${
          blockedDate ? ` pada ${blockedDate}` : ""
        }. Silakan hubungi admin untuk informasi lebih lanjut.`,
      };
    }

    return { allowed: true };
  };

  // Fungsi untuk redirect dengan pesan error
  const redirectWithError = (reason: string) => {
    toast.error(reason, {
      duration: 8000,
      action: {
        label: "Kembali ke Dashboard",
        onClick: () => router.push("/dashboard"),
      },
    });
    router.push("/dashboard");
  };

  // Hook untuk melakukan proteksi pada halaman tertentu
  const protectRoute = (featureName: string) => {
    const access = canAccessFeature(featureName);
    if (!access.allowed && access.reason) {
      redirectWithError(access.reason);
      return false;
    }
    return true;
  };

  return {
    accountStatus,
    loading,
    canAccessFeature,
    protectRoute,
    redirectWithError,
    isBlocked: accountStatus?.is_blocked || false,
    blockedAt: accountStatus?.blocked_at || null,
  };
}

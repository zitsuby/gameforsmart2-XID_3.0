import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export function useBannedCheck() {
  const router = useRouter();

  useEffect(() => {
    const checkBannedStatus = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("is_blocked")
          .eq("auth_user_id", user.id)
          .single();

        if (profile?.is_blocked) {
          router.push("/banned");
        }
      }
    };

    checkBannedStatus();

    // Subscribe to auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        checkBannedStatus();
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [router]);
}



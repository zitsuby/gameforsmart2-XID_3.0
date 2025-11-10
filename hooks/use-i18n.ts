import { useState, useEffect, useCallback } from "react";
import {
  Language,
  t,
  setLanguage,
  getCurrentLanguage,
  initializeI18n,
  supportedLanguages,
} from "@/lib/i18n";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/auth-context";

export const useI18n = () => {
  const [currentLanguage, setCurrentLanguage] = useState<Language>("en");
  const [isLoading, setIsLoading] = useState(true);
  const { user } = useAuth();

  // Initialize i18n
  useEffect(() => {
    const initialize = async () => {
      setIsLoading(true);
      try {
        // If user is logged in, try to get language from profile
        if (user) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("language")
            .eq("auth_user_id", user.id)
            .single();

          const userLanguage = profile?.language as Language;
          await initializeI18n(userLanguage);
          setCurrentLanguage(getCurrentLanguage());
        } else {
          // For non-logged in users, use localStorage or default
          await initializeI18n();
          setCurrentLanguage(getCurrentLanguage());
        }
      } catch (error) {
        console.error("Failed to initialize i18n:", error);
        await initializeI18n();
        setCurrentLanguage(getCurrentLanguage());
      } finally {
        setIsLoading(false);
      }
    };

    initialize();
  }, [user]);

  // Change language function
  const changeLanguage = useCallback(
    async (language: Language) => {
      setIsLoading(true);
      try {
        await setLanguage(language);
        setCurrentLanguage(language);

        // Update user profile if logged in
        if (user) {
          const { error } = await supabase
            .from("profiles")
            .update({ language })
            .eq("auth_user_id", user.id);

          if (error) {
            console.error("Failed to update language in profile:", error);
          }
        }

        // Save to localStorage
        if (typeof window !== "undefined") {
          localStorage.setItem("language", language);
        }
      } catch (error) {
        console.error("Failed to change language:", error);
      } finally {
        setIsLoading(false);
      }
    },
    [user]
  );

  return {
    currentLanguage,
    changeLanguage,
    t,
    isLoading,
    supportedLanguages,
  };
};

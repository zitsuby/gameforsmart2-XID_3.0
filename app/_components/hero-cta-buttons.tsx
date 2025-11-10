"use client";

import { Button } from "@/components/ui/button";
import { Play, ArrowRight } from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { useLandingI18n } from "@/hooks/use-landing-i18n";

export function HeroCTAButtons() {
  const { user, loading: authLoading } = useAuth();
  const { t } = useLandingI18n();

  const handleStartNow = () => {
    if (authLoading) return;

    if (user) {
      window.location.href = "/dashboard";
    } else {
      window.location.href = "/auth/login";
    }
  };

  const getButtonText = (key: string) => {
    if (authLoading) return "Loading...";
    if (user) return "Masuk";
    return t(key);
  };

  return (
    <>
      <Button
        size="lg"
        onClick={handleStartNow}
        disabled={authLoading}
        aria-label="Start creating quizzes now"
        className={`bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 text-white px-8 py-3 text-lg shadow-lg hover:shadow-2xl hover:shadow-blue-500/50 transition-all duration-300 ${
          authLoading ? "opacity-50 cursor-not-allowed" : ""
        }`}
      >
        <Play className="mr-2 h-5 w-5 inline" aria-hidden="true" />
        {getButtonText("hero.buttons.startNow")}
        <ArrowRight className="ml-2 h-5 w-5 inline" aria-hidden="true" />
      </Button>

      <Button
        size="lg"
        variant="outline"
        aria-label="Learn more about features"
        className="px-8 py-3 text-lg bg-transparent hover:bg-gray-50 dark:hover:bg-gray-800 border-2 hover:border-blue-500 dark:hover:border-blue-400 transition-all duration-300 hover:shadow-lg hover:shadow-blue-500/25"
        onClick={() => {
          window.location.hash = "#features";
        }}
      >
        {t("hero.buttons.viewFeatures")}
      </Button>
    </>
  );
}


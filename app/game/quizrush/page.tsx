"use client";

import { useEffect } from "react";

export default function QuizRushPage() {
  useEffect(() => {
    // Redirect langsung ke subdomain
    window.location.href = "https://quizrush.gameforsmart.com";
  }, []);

  return (
    <div className="fixed inset-0 z-[9999] bg-gray-900 flex items-center justify-center">
      <div className="text-center space-y-4">
        <div className="w-12 h-12 border-4 border-red-500 border-t-transparent rounded-full mx-auto animate-spin" />
        <p className="text-white text-lg font-medium">
          Redirecting to Quiz Rush...
        </p>
      </div>
    </div>
  );
}

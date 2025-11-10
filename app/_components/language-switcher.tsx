"use client";

import { Globe } from "lucide-react";
import { useLandingI18n } from "@/hooks/use-landing-i18n";

export function LanguageSwitcher() {
  const { locale, changeLocale } = useLandingI18n();

  return (
    <div className="flex items-center gap-3">
      <div className="flex items-center gap-1 text-gray-400 text-xs">
        <Globe className="w-3 h-3" aria-hidden="true" />
        <span>Language</span>
      </div>
      <div className="flex items-center bg-gray-800/50 backdrop-blur-sm rounded-full p-1 border border-gray-700/50 shadow-lg">
        <button
          onClick={() => changeLocale("en")}
          className={`relative px-3 py-1.5 rounded-full transition-all duration-300 ease-in-out flex items-center gap-2 ${
            locale === "en"
              ? "bg-white shadow-md transform scale-105"
              : "hover:bg-gray-700/50 hover:scale-102"
          }`}
          title="English"
          aria-label="Switch to English"
        >
          {/* UK Flag with border */}
          <div className="relative">
            <svg
              className="w-4 h-3 rounded-sm border border-gray-300/20"
              viewBox="0 0 60 30"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              {/* Blue background */}
              <rect width="60" height="30" fill="#012169" />
              {/* White diagonals */}
              <g fill="#FFF">
                <polygon points="0,0 0,6 54,30 60,30 60,24 6,0" />
                <polygon points="0,30 0,24 54,0 60,0 60,6 6,30" />
              </g>
              {/* Red diagonals */}
              <g fill="#C8102E">
                <polygon points="0,0 0,3 57,30 60,30 60,27 3,0" />
                <polygon points="0,30 0,27 57,0 60,0 60,3 3,30" />
              </g>
              {/* White cross */}
              <polygon
                fill="#FFF"
                points="0,12 0,18 24,18 24,30 36,30 36,18 60,18 60,12 36,12 36,0 24,0 24,12"
              />
              {/* Red cross */}
              <polygon
                fill="#C8102E"
                points="0,13 0,17 26,17 26,30 34,30 34,17 60,17 60,13 34,13 34,0 26,0 26,13"
              />
            </svg>
          </div>
          <span
            className={`text-xs font-medium transition-colors ${
              locale === "en" ? "text-gray-800" : "text-gray-300"
            }`}
          >
            EN
          </span>
        </button>

        <button
          onClick={() => changeLocale("id")}
          className={`relative px-3 py-1.5 rounded-full transition-all duration-300 ease-in-out flex items-center gap-2 ${
            locale === "id"
              ? "bg-white shadow-md transform scale-105"
              : "hover:bg-gray-700/50 hover:scale-102"
          }`}
          title="Bahasa Indonesia"
          aria-label="Switch to Indonesian"
        >
          {/* Indonesia Flag with border */}
          <div className="relative">
            <svg
              className="w-4 h-3 rounded-sm border border-gray-300/20"
              viewBox="0 0 60 30"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              {/* Red top half */}
              <rect width="60" height="15" fill="#FF0000" />
              {/* White bottom half */}
              <rect y="15" width="60" height="15" fill="#FFFFFF" />
            </svg>
          </div>
          <span
            className={`text-xs font-medium transition-colors ${
              locale === "id" ? "text-gray-800" : "text-gray-300"
            }`}
          >
            ID
          </span>
        </button>
      </div>
    </div>
  );
}


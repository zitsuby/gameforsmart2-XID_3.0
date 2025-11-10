// Server Component - Static Hero Section for SSR/SEO
import { Star } from "lucide-react";
import { heroStats } from "@/lib/homepage-data";

interface HeroSectionProps {
  locale?: string;
}

// Translation helper for server component
function getTranslation(key: string, locale: string = "en"): string {
  const translations: Record<string, Record<string, string>> = {
    en: {
      "hero.badge": "🚀 Tambah Nge-Game, Tambah Cerdas",
      "hero.title.part1": "Create Amazing",
      "hero.title.highlight": "Quiz Games",
      "hero.title.part2": "in Minutes",
      "hero.description":
        "Transform your teaching with AI-powered quiz creation, real-time multiplayer games, and comprehensive analytics. Start creating engaging educational experiences today.",
      "hero.stats.activeUsers": "Active Users",
      "hero.stats.quizzesCreated": "Quizzes Created",
      "hero.stats.gamesPlayed": "Games Played",
    },
    id: {
      "hero.badge": "🚀 Tambah Nge-Game, Tambah Cerdas",
      "hero.title.part1": "Buat",
      "hero.title.highlight": "Game Quiz",
      "hero.title.part2": "Luar Biasa dalam Hitungan Menit",
      "hero.description":
        "Transformasikan cara mengajar Anda dengan pembuatan quiz berbasis AI, game multiplayer real-time, dan analitik komprehensif. Mulai buat pengalaman edukasi yang menarik hari ini.",
      "hero.stats.activeUsers": "Pengguna Aktif",
      "hero.stats.quizzesCreated": "Quiz Dibuat",
      "hero.stats.gamesPlayed": "Game Dimainkan",
    },
  };

  return translations[locale]?.[key] || translations.en[key] || key;
}

export function HeroSection({ locale = "id" }: HeroSectionProps) {
  const t = (key: string) => getTranslation(key, locale);

  return (
    <div className="space-y-8 max-w-2xl lg:justify-self-start justify-self-center text-center lg:text-left">
      <div className="space-y-4">
        {/* Static badge - no animation for faster LCP */}
        <div className="inline-flex items-center px-4 py-2 bg-gradient-to-r from-blue-100 to-purple-100 dark:from-blue-900/30 dark:to-purple-900/30 rounded-full text-sm font-medium text-blue-700 dark:text-blue-300 mb-4">
          <Star className="w-4 h-4 mr-2" aria-hidden="true" />
          {t("hero.badge")}
        </div>
        
        {/* Static h1 - critical for LCP, no animation */}
        <h1 id="hero-heading" className="text-4xl md:text-6xl font-bold leading-tight">
          {t("hero.title.part1")}{" "}
          <span className="bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
            {t("hero.title.highlight")}
          </span>{" "}
          {t("hero.title.part2")}
        </h1>
        
        {/* Static paragraph - no animation for faster paint */}
        <p className="text-xl text-gray-600 dark:text-gray-300 leading-relaxed">
          {t("hero.description")}
        </p>
      </div>

      {/* Placeholder for CTA buttons - will be client component */}
      <div id="hero-cta-placeholder" className="flex flex-col sm:flex-row gap-4">
        {/* Client component will be inserted here */}
      </div>

      {/* Static stats - no animation for LCP */}
      <div className="flex items-center space-x-8 pt-4">
        {heroStats && heroStats.length > 0 && heroStats.map((stat, index) => (
          <div key={index} className="text-center">
            <div
              className={`text-2xl font-bold text-${stat.color}-600`}
              style={{
                color:
                  stat.color === "blue"
                    ? "#2563eb"
                    : stat.color === "purple"
                    ? "#9333ea"
                    : "#16a34a",
              }}
            >
              {stat.value}
            </div>
            <div className="text-sm text-gray-600 dark:text-gray-300">
              {t(stat.labelKey)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}


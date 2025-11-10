import { useState, useEffect } from "react";

type Locale = "en" | "id";

interface LandingTranslations {
  [key: string]: any;
}

const translations: Record<Locale, LandingTranslations> = {
  en: {
    hero: {
      badge: "Playing Games Makes You Smarter",
      title: {
        part1: "Create and Play",
        highlight: "Interactive Quiz",
        part2: "With Friends",
      },
      description:
        "GameforSmart provides an interactive quiz platform with real-time multiplayer, dynamic leaderboards, and friend system for a fun learning experience.",
      buttons: {
        startNow: "Start Now",
        viewFeatures: "Features",
      },
      stats: {
        activeUsers: "Active Users",
        quizzesCreated: "Quizzes Created",
        gamesPlayed: "Games Played",
      },
    },
    features: {
      title: "Features",
      highlight: "Featured",
      subtitle: "Enjoy interactive quiz experience with real-time technology",
      items: {
        multiplayer: {
          title: "Multiplayer Realtime",
          description:
            "Host quiz sessions with real-time synchronization for multiple players",
        },
        aiGeneration: {
          title: "AI-Powered Questions",
          description:
            "Generate quiz questions automatically using OpenAI technology",
        },
        leaderboard: {
          title: "Dynamic Leaderboard",
          description:
            "Real-time scoring and ranking system with detailed statistics",
        },
        customization: {
          title: "Full Customization",
          description:
            "Create quizzes with multiple categories, languages, and custom settings",
        },
      },
    },
    gameMode: {
      title: "Game Mode",
      subtitle: "Choose the game mode that suits your needs and preferences",
      learn: {
        title: "Learn Mode",
        description: "Personal learning experience with detailed feedback",
        features: {
          noTimeLimit: "No time pressure",
          detailedFeedback: "Instant feedback for each answer",
          progressTracking: "Track your learning progress",
        },
        button: "Start Learning",
      },
      multiplayer: {
        title: "Multiplayer Host",
        description: "Host live quiz sessions for multiple players",
        badge: "Most Popular",
        features: {
          hostControl: "Full control over quiz flow",
          realTimeLeaderboard: "Live scoring and rankings",
          gameSettings: "Customizable game settings",
        },
        button: "Host a Game",
      },
      create: {
        title: "Quiz Creator",
        description: "Create your own quizzes with AI assistance",
        features: {
          aiGeneration: "AI-powered question generation",
          multipleCategories: "Various quiz categories",
          customization: "Full quiz customization",
        },
        button: "Create Quiz",
      },
    },
    quiz: {
      title: "Explore",
      highlight: "Quiz Categories",
      subtitle:
        "Discover quizzes from various categories or create your own with AI assistance",
      categories: {
        science: {
          title: "Science & Technology",
          description:
            "Test your knowledge in science, technology, and innovation topics.",
          button: "Explore Science Quizzes",
        },
        education: {
          title: "Education & Learning",
          description:
            "Academic subjects including math, history, geography, and languages.",
          button: "Explore Educational Quizzes",
        },
        general: {
          title: "General Knowledge",
          description:
            "Mixed topics covering current events, culture, and everyday knowledge.",
          button: "Explore General Quizzes",
        },
      },
      viewAll: "Browse All Categories",
    },
    testimonials: {
      title: "What Users Say",
      subtitle: "Users love the interactive learning experience",
      items: {
        student: {
          text: "GameforSmart makes learning engaging! The AI-generated questions and real-time feedback help me understand topics better.",
          name: "Andi Pratama",
          role: "University Student",
        },
        teacher: {
          text: "As an educator, I love how easy it is to create quizzes with AI assistance. My students are more engaged during lessons.",
          name: "Sari Dewi",
          role: "High School Teacher",
        },
        developer: {
          text: "The interface is clean and the real-time multiplayer works flawlessly. Great for team building activities!",
          name: "Rizki Hakim",
          role: "Software Developer",
        },
      },
    },
    cta: {
      title: "Ready to Start Your Quiz Adventure?",
      subtitle:
        "Join thousands of users who have enjoyed the fun learning experience",
      buttons: {
        startFree: "Start for Free Now",
        viewDemo: "View Demo",
      },
      note: "Free forever • No credit card required",
    },
    footer: {
      description:
        "The best interactive quiz platform for a fun learning experience.",
      products: {
        title: "Products",
        features: "Features",
        gameMode: "Game Mode",
        quiz: "Quiz",
        pricing: "Pricing",
        api: "API",
      },
      support: {
        title: "Support",
        helpCenter: "Help Center",
        contact: "Contact",
        faq: "FAQ",
        status: "Status",
      },
      company: {
        title: "Company",
        about: "About Us",
        blog: "Blog",
        careers: "Careers",
        press: "Press",
      },
      legal: {
        copyright: "© 2025 GameforSmart. All rights reserved.",
        privacy: "Privacy Policy",
        terms: "Terms of Service",
        cookies: "Cookie Policy",
      },
    },
  },
  id: {
    hero: {
      badge: "Tambah Nge-Game, Tambah Cerdas",
      title: {
        part1: "Buat dan Mainkan",
        highlight: "Quiz Interaktif",
        part2: "Bersama Teman",
      },
      description:
        "GameforSmart menyediakan platform quiz interaktif dengan multiplayer real-time, leaderboard dinamis, dan sistem pertemanan untuk pengalaman belajar yang menyenangkan.",
      buttons: {
        startNow: "Mulai Sekarang",
        viewFeatures: "Fitur",
      },
      stats: {
        activeUsers: "Pengguna Aktif",
        quizzesCreated: "Quiz Dibuat",
        gamesPlayed: "Game Dimainkan",
      },
    },
    features: {
      title: "Fitur",
      highlight: "Unggulan",
      subtitle: "Nikmati pengalaman quiz interaktif dengan teknologi real-time",
      items: {
        multiplayer: {
          title: "Multiplayer Realtime",
          description:
            "Host sesi quiz dengan sinkronisasi real-time untuk banyak pemain",
        },
        aiGeneration: {
          title: "Soal Bertenaga AI",
          description:
            "Buat soal quiz secara otomatis menggunakan teknologi OpenAI",
        },
        leaderboard: {
          title: "Leaderboard Dinamis",
          description:
            "Sistem penilaian dan peringkat real-time dengan statistik detail",
        },
        customization: {
          title: "Kustomisasi Lengkap",
          description:
            "Buat quiz dengan berbagai kategori, bahasa, dan pengaturan khusus",
        },
      },
    },
    gameMode: {
      title: "Mode Permainan",
      subtitle:
        "Pilih mode permainan yang sesuai dengan kebutuhan dan preferensi Anda",
      learn: {
        title: "Mode Belajar",
        description: "Pengalaman belajar pribadi dengan feedback detail",
        features: {
          noTimeLimit: "Tanpa tekanan waktu",
          detailedFeedback: "Feedback instan untuk setiap jawaban",
          progressTracking: "Lacak progress belajar Anda",
        },
        button: "Mulai Belajar",
      },
      multiplayer: {
        title: "Host Multiplayer",
        description: "Host sesi quiz langsung untuk banyak pemain",
        badge: "Paling Populer",
        features: {
          hostControl: "Kontrol penuh atas alur quiz",
          realTimeLeaderboard: "Penilaian dan peringkat langsung",
          gameSettings: "Pengaturan game yang dapat disesuaikan",
        },
        button: "Host Game",
      },
      create: {
        title: "Pembuat Quiz",
        description: "Buat quiz Anda sendiri dengan bantuan AI",
        features: {
          aiGeneration: "Generasi soal bertenaga AI",
          multipleCategories: "Berbagai kategori quiz",
          customization: "Kustomisasi quiz lengkap",
        },
        button: "Buat Quiz",
      },
    },
    quiz: {
      title: "Jelajahi",
      highlight: "Kategori Quiz",
      subtitle:
        "Temukan quiz dari berbagai kategori atau buat sendiri dengan bantuan AI",
      categories: {
        science: {
          title: "Sains & Teknologi",
          description:
            "Uji pengetahuan Anda dalam sains, teknologi, dan topik inovasi.",
          button: "Jelajahi Quiz Sains",
        },
        education: {
          title: "Pendidikan & Pembelajaran",
          description:
            "Mata pelajaran akademik termasuk matematika, sejarah, geografi, dan bahasa.",
          button: "Jelajahi Quiz Pendidikan",
        },
        general: {
          title: "Pengetahuan Umum",
          description:
            "Topik campuran meliputi peristiwa terkini, budaya, dan pengetahuan sehari-hari.",
          button: "Jelajahi Quiz Umum",
        },
      },
      viewAll: "Telusuri Semua Kategori",
    },
    testimonials: {
      title: "Kata Pengguna",
      subtitle: "Pengguna menyukai pengalaman belajar yang interaktif",
      items: {
        student: {
          text: "GameforSmart membuat belajar jadi menarik! Soal-soal yang dibuat AI dan feedback real-time membantu saya memahami materi lebih baik.",
          name: "Andi Pratama",
          role: "Mahasiswa Universitas",
        },
        teacher: {
          text: "Sebagai pendidik, saya suka betapa mudahnya membuat quiz dengan bantuan AI. Siswa jadi lebih terlibat saat pembelajaran.",
          name: "Sari Dewi",
          role: "Guru SMA",
        },
        developer: {
          text: "Interface-nya bersih dan fitur multiplayer real-time bekerja dengan sempurna. Bagus untuk kegiatan team building!",
          name: "Rizki Hakim",
          role: "Software Developer",
        },
      },
    },
    cta: {
      title: "Siap Memulai Petualangan Quiz Anda?",
      subtitle:
        "Bergabunglah dengan ribuan pengguna yang telah menikmati pengalaman belajar yang menyenangkan",
      buttons: {
        startFree: "Mulai Gratis Sekarang",
        viewDemo: "Lihat Demo",
      },
      note: "Gratis selamanya • Tidak perlu kartu kredit",
    },
    footer: {
      description:
        "Platform quiz interaktif terbaik untuk pengalaman belajar yang menyenangkan.",
      products: {
        title: "Produk",
        features: "Fitur",
        gameMode: "Mode Game",
        quiz: "Quiz",
        pricing: "Harga",
        api: "API",
      },
      support: {
        title: "Dukungan",
        helpCenter: "Pusat Bantuan",
        contact: "Kontak",
        faq: "FAQ",
        status: "Status",
      },
      company: {
        title: "Perusahaan",
        about: "Tentang Kami",
        blog: "Blog",
        careers: "Karir",
        press: "Pers",
      },
      legal: {
        copyright: "© 2025 GameforSmart. Seluruh hak cipta dilindungi.",
        privacy: "Kebijakan Privasi",
        terms: "Syarat Layanan",
        cookies: "Kebijakan Cookie",
      },
    },
  },
};

export const useLandingI18n = () => {
  const [locale, setLocale] = useState<Locale>("en");

  useEffect(() => {
    // Get locale from localStorage or browser language
    const savedLocale = localStorage.getItem("landing-locale") as Locale;
    if (savedLocale && (savedLocale === "en" || savedLocale === "id")) {
      setLocale(savedLocale);
    } else {
      // Auto-detect based on browser language
      const browserLang = navigator.language.toLowerCase();
      if (browserLang.startsWith("id") || browserLang.includes("indonesia")) {
        setLocale("id");
      } else {
        setLocale("en");
      }
    }
  }, []);

  const changeLocale = (newLocale: Locale) => {
    setLocale(newLocale);
    localStorage.setItem("landing-locale", newLocale);
  };

  const t = (key: string): any => {
    const keys = key.split(".");
    let value: any = translations[locale];

    for (const k of keys) {
      if (value && typeof value === "object" && k in value) {
        value = value[k];
      } else {
        // Fallback to English if key not found
        value = translations["en"];
        for (const fallbackKey of keys) {
          if (value && typeof value === "object" && fallbackKey in value) {
            value = value[fallbackKey];
          } else {
            return key; // Return key if not found in fallback
          }
        }
        break;
      }
    }

    return value || key;
  };

  return {
    locale,
    changeLocale,
    t,
    isIndonesian: locale === "id",
    isEnglish: locale === "en",
  };
};

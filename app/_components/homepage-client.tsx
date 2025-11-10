"use client";

import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  Users,
  Brain,
  Trophy,
  BarChart3,
  Play,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { motion } from "framer-motion";
import { useLandingI18n } from "@/hooks/use-landing-i18n";
import { useIsMobile } from "@/hooks/use-mobile";
import { useAuth } from "@/contexts/auth-context";
import { featuredCarouselData } from "@/lib/homepage-data";
import { AnimatedElement } from "@/components/ui/animated-element";

// Lazy load heavy components
const CardSwap = dynamic(() => import("@/components/ui/card-swap"), {
  ssr: false,
  loading: () => null,
});
const Card = dynamic(
  () => import("@/components/ui/card-swap").then((mod) => ({ default: mod.Card })),
  {
    ssr: false,
    loading: () => null,
  }
);
const InteractiveTutorial = dynamic(
  () => import("@/components/ui/interactive-tutorial"),
  {
    ssr: false,
    loading: () => null,
  }
);
const TestimonialsScroll = dynamic(
  () => import("@/components/ui/testimonials-scroll"),
  {
    ssr: false,
    loading: () => null,
  }
);
const ThreeDCardDemo = dynamic(() => import("@/components/ui/3d-card-demo"), {
  ssr: false,
  loading: () => null,
});

// Featured Carousel Component
function FeaturedCarouselComponent() {
  const [currentFeature, setCurrentFeature] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);

  const features = featuredCarouselData || []; // Add null check

  const nextFeature = () => {
    if (features.length > 0) {
      setCurrentFeature((prev) => (prev + 1) % features.length);
      setIsAutoPlaying(false);
      setTimeout(() => setIsAutoPlaying(true), 5000);
    }
  };

  const prevFeature = () => {
    if (features.length > 0) {
      setCurrentFeature((prev) => (prev - 1 + features.length) % features.length);
      setIsAutoPlaying(false);
      setTimeout(() => setIsAutoPlaying(true), 5000);
    }
  };

  useEffect(() => {
    if (!isAutoPlaying || features.length === 0) return;

    const interval = setInterval(() => {
      setCurrentFeature((prev) => (prev + 1) % features.length);
    }, 4000);

    return () => clearInterval(interval);
  }, [isAutoPlaying, features.length]);

  const currentFeatureData = features[currentFeature];

  return (
    <div
      className="relative max-w-7xl mx-auto"
      onMouseEnter={() => setIsAutoPlaying(false)}
      onMouseLeave={() => setIsAutoPlaying(true)}
    >
      <div className="grid lg:grid-cols-2 gap-12 items-center min-h-[600px]">
        <div
          key={currentFeature}
          className="space-y-8 transition-opacity duration-300"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-3 mb-4">
              <span className="text-4xl">{currentFeatureData.icon}</span>
              <span className="text-sm font-medium text-dark dark:text-white uppercase tracking-wider">
                {currentFeatureData.subtitle}
              </span>
            </div>

            <h3 className="text-4xl md:text-5xl font-bold text-black dark:text-white leading-tight">
              {currentFeatureData.title}
            </h3>

            <p className="text-xl text-black dark:text-white leading-relaxed">
              {currentFeatureData.description}
            </p>
          </div>

          <div className="flex items-center gap-4">
            <Button
              className={`bg-gradient-to-r ${currentFeatureData.bgGradient} text-white hover:shadow-2xl hover:shadow-blue-500/25 px-8 py-3 text-lg font-semibold transition-all duration-300`}
              aria-label={`Try ${currentFeatureData.title} feature now`}
            >
              Try it Now
              <ArrowRight className="ml-2 h-5 w-5" />
            </Button>

            <Button
              variant="outline"
              className="px-8 py-3 text-lg font-semibold"
              aria-label={`Learn more about ${currentFeatureData.title}`}
            >
              Learn More
            </Button>
          </div>

          <div className="flex items-center gap-4">
            <button
              onClick={() => setIsAutoPlaying(!isAutoPlaying)}
              aria-label={
                isAutoPlaying ? "Pause auto-play" : "Resume auto-play"
              }
              className="w-8 h-8 bg-white/20 backdrop-blur-sm rounded-full flex items-center justify-center hover:bg-white/30 transition-colors"
            >
              {isAutoPlaying ? (
                <>
                  <div className="w-1 h-3 bg-current mx-0.5" />
                  <div className="w-1 h-3 bg-current mx-0.5" />
                </>
              ) : (
                <div className="w-0 h-0 border-l-[6px] border-l-current border-y-[4px] border-y-transparent ml-0.5" />
              )}
            </button>
          </div>
        </div>

        <div
          key={`media-${currentFeature}`}
          className="relative transition-all duration-300"
        >
          <div
            className={`relative bg-gradient-to-br ${currentFeatureData.bgGradient} rounded-3xl p-8 shadow-2xl`}
          >
            <div className="absolute inset-0 bg-white/10 rounded-3xl backdrop-blur-sm">
              <div className="absolute inset-0 bg-gradient-to-br from-white/20 to-transparent rounded-3xl" />
            </div>

            <div className="relative z-10 aspect-[9/16] max-w-xs mx-auto bg-black rounded-2xl overflow-hidden shadow-2xl">
              <div className="absolute inset-0 bg-gray-900 rounded-2xl p-2">
                <div className="w-full h-full bg-white rounded-xl overflow-hidden relative">
                  <div className="w-full h-full bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center">
                    <div className="text-center space-y-4">
                      <div className="w-16 h-16 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full mx-auto flex items-center justify-center">
                        <Play className="w-8 h-8 text-white" />
                      </div>
                      <div className="space-y-2">
                        <div className="h-4 bg-gray-300 rounded w-3/4 mx-auto" />
                        <div className="h-3 bg-gray-200 rounded w-1/2 mx-auto" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="absolute top-0 left-1/2 transform -translate-x-1/2 w-20 h-6 bg-black rounded-b-xl" />
            </div>
          </div>
        </div>
      </div>

      <div className="hidden xl:flex absolute top-1/2 -translate-y-1/2 -right-16 flex-col gap-4">
        <button
          onClick={prevFeature}
          aria-label="View previous feature"
          className="w-12 h-12 bg-white dark:bg-gray-800 rounded-full shadow-lg border border-gray-200 dark:border-gray-700 flex items-center justify-center hover:bg-gray-50 dark:hover:bg-gray-700 hover:scale-110 active:scale-90 transition-all"
        >
          <ChevronLeft
            className="w-6 h-6 text-gray-600 dark:text-gray-300"
            aria-hidden="true"
          />
        </button>

        <button
          onClick={nextFeature}
          aria-label="View next feature"
          className="w-12 h-12 bg-white dark:bg-gray-800 rounded-full shadow-lg border border-gray-200 dark:border-gray-700 flex items-center justify-center hover:bg-gray-50 dark:hover:bg-gray-700 hover:scale-110 active:scale-90 transition-all"
        >
          <ChevronRight
            className="w-6 h-6 text-gray-600 dark:text-gray-300"
            aria-hidden="true"
          />
        </button>
      </div>

      <div className="xl:hidden flex justify-center gap-4 mt-8">
        <button
          onClick={prevFeature}
          aria-label="View previous feature"
          className="px-6 py-2 bg-white dark:bg-gray-800 rounded-full shadow-md border border-gray-200 dark:border-gray-700 flex items-center gap-2 hover:bg-gray-50 dark:hover:bg-gray-700 hover:scale-105 active:scale-95 transition-all"
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          <span className="text-sm font-medium">Previous</span>
        </button>

        <button
          onClick={nextFeature}
          aria-label="View next feature"
          className="px-6 py-2 bg-white dark:bg-gray-800 rounded-full shadow-md border border-gray-200 dark:border-gray-700 flex items-center gap-2 hover:bg-gray-50 dark:hover:bg-gray-700 hover:scale-105 active:scale-95 transition-all"
        >
          <span className="text-sm font-medium">Next</span>
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

const FeaturedCarousel = dynamic(
  () => Promise.resolve(FeaturedCarouselComponent),
  {
    ssr: false,
    loading: () => <div className="h-96 w-full" />,
  }
);

// Hero Cards Component
export function HeroCards() {
  return (
    <AnimatedElement
      preset="fadeInRight"
      className="relative w-full max-w-lg h-96 items-center justify-center z-10 hidden lg:flex"
    >
      <CardSwap
        width={400}
        height={400}
        cardDistance={40}
        verticalDistance={50}
        delay={4000}
        pauseOnHover={false}
        skewAmount={3}
        easing="elastic"
        onCardClick={(idx) => {
          console.log("Card clicked:", idx);
        }}
      >
        {/* Card 1 - Multiplayer Quiz */}
        <Card customClass="bg-gradient-to-br from-blue-50 to-blue-100 border border-blue-200 shadow-lg">
          <div className="p-6 h-full flex flex-col">
            <div className="text-center mb-4">
              <Users className="w-12 h-12 text-blue-600 mx-auto mb-2" />
              <div className="font-bold text-xl text-black">
                Multiplayer Quiz
              </div>
              <div className="text-sm text-black">Real-time Competition</div>
            </div>

            <div className="flex-1 flex flex-col justify-center space-y-3">
              <div className="flex items-center justify-between bg-white p-3 rounded-lg shadow-sm">
                <div className="flex items-center space-x-2">
                  <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
                  <span className="text-sm font-medium">Live Session</span>
                </div>
                <span className="text-sm bg-blue-500 text-white px-2 py-1 rounded-full">
                  12 Players
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {["Ahmad", "Budi", "Citra", "Dina"].map((name, i) => (
                  <div
                    key={name}
                    className="bg-white p-2 rounded-lg text-sm font-medium flex items-center space-x-2 shadow-sm"
                  >
                    <div className="w-6 h-6 bg-gradient-to-r from-blue-400 to-purple-400 rounded-full flex items-center justify-center text-white text-xs font-bold">
                      {name[0]}
                    </div>
                    <span className="text-black">{name}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Card>

        {/* Card 2 - AI Generator */}
        <Card customClass="bg-gradient-to-br from-purple-50 to-purple-100 border border-purple-200 shadow-lg">
          <div className="p-6 h-full flex flex-col">
            <div className="text-center mb-4">
              <Brain className="w-12 h-12 text-purple-600 mx-auto mb-2" />
              <div className="font-bold text-xl text-black">AI Generator</div>
              <div className="text-sm text-black">Smart Questions</div>
            </div>

            <div className="flex-1 flex flex-col justify-center space-y-3">
              <div className="flex items-center space-x-3 bg-white p-3 rounded-lg shadow-sm">
                <div className="w-10 h-10 bg-gradient-to-r from-purple-500 to-pink-500 rounded-xl flex items-center justify-center">
                  <Brain className="w-5 h-5 text-white" />
                </div>
                <div>
                  <div className="font-semibold text-black">AI Generator</div>
                  <div className="text-sm text-black">
                    Generating questions...
                  </div>
                </div>
              </div>

              <div className="h-2 bg-gradient-to-r from-purple-400 to-pink-400 rounded-full"></div>

              <div className="bg-white p-3 rounded-lg shadow-sm text-center">
                <div className="text-lg font-bold text-purple-600">
                  ✨ 10 Pertanyaan
                </div>
                <div className="text-sm text-black">Berhasil dibuat!</div>
              </div>
            </div>
          </div>
        </Card>

        {/* Card 3 - Real-time */}
        <Card customClass="bg-gradient-to-br from-yellow-50 to-orange-100 border border-yellow-200 shadow-lg">
          <div className="p-6 h-full flex flex-col">
            <div className="text-center mb-4">
              <Trophy className="w-12 h-12 text-yellow-600 mx-auto mb-2" />
              <div className="font-bold text-xl text-black">Real-time</div>
              <div className="text-sm text-black">Live Rankings</div>
            </div>

            <div className="flex-1 flex flex-col justify-center space-y-3">
              {[
                { name: "Ahmad", score: 950, rank: 1 },
                { name: "Budi", score: 890, rank: 2 },
                { name: "Citra", score: 850, rank: 3 },
              ].map((player, i) => (
                <div
                  key={player.name}
                  className={`flex items-center justify-between p-3 rounded-lg shadow-sm ${
                    i === 0
                      ? "bg-gradient-to-r from-yellow-200 to-yellow-300"
                      : "bg-white"
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-white font-bold ${
                        i === 0
                          ? "bg-yellow-500"
                          : i === 1
                          ? "bg-gray-400"
                          : "bg-orange-400"
                      }`}
                    >
                      {player.rank}
                    </div>
                    <span className="font-medium">{player.name}</span>
                  </div>
                  <span className="font-bold text-lg">{player.score}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>

        {/* Card 4 - Analytics */}
        <Card customClass="bg-gradient-to-br from-green-50 to-emerald-100 border border-green-200 shadow-lg">
          <div className="p-6 h-full flex flex-col">
            <div className="text-center mb-4">
              <BarChart3 className="w-12 h-12 text-green-600 mx-auto mb-2" />
              <div className="font-bold text-xl text-black">Analytics</div>
              <div className="text-sm text-black">Performance Tracking</div>
            </div>

            <div className="flex-1 flex flex-col justify-center space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-white p-3 rounded-lg text-center shadow-sm">
                  <div className="text-2xl font-bold text-green-600">85%</div>
                  <div className="text-sm text-black">Accuracy</div>
                </div>
                <div className="bg-white p-3 rounded-lg text-center shadow-sm">
                  <div className="text-2xl font-bold text-blue-600">127</div>
                  <div className="text-sm text-black">Quizzes</div>
                </div>
              </div>

              <div className="h-12 bg-white rounded-lg p-2 flex items-end space-x-1 shadow-sm">
                {[40, 65, 45, 80, 60, 90, 75].map((height, i) => (
                  <div
                    key={i}
                    style={{ height: `${height}%` }}
                    className="bg-gradient-to-t from-green-400 to-emerald-400 rounded-sm flex-1"
                  />
                ))}
              </div>
            </div>
          </div>
        </Card>
      </CardSwap>
    </AnimatedElement>
  );
}

// Game Mode Section
export function GameModeSection() {
  return (
    <section
      id="game"
      className="py-20 bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 scroll-mt-6 scroll-section overflow-visible relative z-30"
      aria-labelledby="game-mode-heading"
    >
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <motion.div
          className="absolute top-20 left-10 w-20 h-20 bg-blue-500/10 rounded-2xl blur-xl"
          animate={{
            y: [0, -20, 0],
            scale: [1, 1.1, 1],
          }}
          transition={{
            duration: 4,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        />
        <motion.div
          className="absolute top-40 right-20 w-32 h-32 bg-purple-500/10 rounded-2xl blur-xl"
          animate={{
            y: [0, 20, 0],
            x: [0, -10, 0],
            scale: [1, 0.9, 1],
          }}
          transition={{
            duration: 6,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        />
        <motion.div
          className="absolute bottom-20 left-1/3 w-24 h-24 bg-green-500/10 rounded-2xl blur-xl"
          animate={{
            y: [0, -15, 0],
            x: [0, 15, 0],
          }}
          transition={{
            duration: 5,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        />
      </div>

      <div className="container mx-auto px-4 overflow-visible relative z-10">
        <div className="flex items-center justify-center mb-16">
          <AnimatedElement preset="fadeInUp">
            <div className="text-center">
              <h2
                id="game-mode-heading"
                className="text-3xl md:text-4xl font-bold mb-4 text-black dark:text-white"
              >
                Game Mode{" "}
                <span className="bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                  Experience
                </span>
              </h2>
              <p className="text-xl text-black dark:text-white max-w-3xl mx-auto">
                Choose the game mode that suits your needs and preferences
              </p>
            </div>
          </AnimatedElement>
        </div>

        <AnimatedElement preset="fadeInUp" delay={0.2}>
          <ThreeDCardDemo />
        </AnimatedElement>
      </div>
    </section>
  );
}

// Featured Carousel Section
export function FeaturedCarouselSection() {
  const { t } = useLandingI18n();

  return (
    <section
      id="quiz"
      className="py-20 bg-gradient-to-br from-gray-50 to-white dark:from-gray-900 dark:to-gray-800 scroll-section relative z-30 overflow-hidden"
      aria-labelledby="features-heading"
    >
      <div className="container mx-auto px-4">
        <div className="text-center mb-16">
          <AnimatedElement preset="fadeInUp">
            <h2
              id="features-heading"
              className="text-4xl md:text-5xl font-bold mb-4 text-black dark:text-white"
            >
              Platform{" "}
              <span className="bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                Features
              </span>
            </h2>
            <p className="text-xl text-black dark:text-white max-w-3xl mx-auto">
              Enjoy interactive quiz experience with real-time technology
            </p>
          </AnimatedElement>
        </div>

        <div className="relative">
          <FeaturedCarousel />
        </div>
      </div>
    </section>
  );
}

// Tutorial Section
export function TutorialSection() {
  const isMobile = useIsMobile();

  if (isMobile) return null;

  return (
    <section
      id="features"
      className="pb-20 bg-white dark:bg-gray-800 scroll-mt-20 scroll-section relative z-30"
      aria-label="Features section"
    >
      <div className="container mx-auto px-4">
        <div className="mt-20 border-gray-200 dark:border-gray-700">
          <AnimatedElement preset="fadeInUp" className="text-center mb-12">
            <h3 className="text-3xl md:text-4xl font-bold mb-4">
              Tutorial{" "}
              <span className="bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                Fitur Interaktif
              </span>
            </h3>
            <p className="text-xl text-black dark:text-white max-w-3xl mx-auto">
              Pelajari cara menggunakan semua fitur canggih GameforSmart dengan
              tutorial interaktif yang mudah diikuti
            </p>
          </AnimatedElement>

          <AnimatedElement preset="fadeInUp" delay={0.2}>
            <InteractiveTutorial />
          </AnimatedElement>
        </div>
      </div>
    </section>
  );
}

// Testimonials Section
export function TestimonialsSection() {
  return (
    <section className="py-20 bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 scroll-section relative z-30">
      <div className="container mx-auto px-4">
        <AnimatedElement preset="fadeInUp" className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            What Users Say
          </h2>
          <p className="text-xl text-black dark:text-white max-w-2xl mx-auto">
            Users love the interactive learning experience and powerful features
            of GameforSmart
          </p>
        </AnimatedElement>

        <div className="max-w-4xl mx-auto">
          <TestimonialsScroll />
        </div>
      </div>
    </section>
  );
}

// CTA Section
export function CTASection() {
  const { t } = useLandingI18n();
  const { user, loading: authLoading } = useAuth();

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
    <section
      className="py-20 bg-gradient-to-r from-blue-600 to-purple-600 scroll-section relative z-30"
      aria-labelledby="cta-heading"
    >
      <div className="container mx-auto px-4 text-center">
        <AnimatedElement preset="fadeInUp" className="max-w-3xl mx-auto">
          <h2
            id="cta-heading"
            className="text-3xl md:text-4xl font-bold text-white mb-6"
          >
            {t("cta.title")}
          </h2>
          <p className="text-xl text-blue-100 mb-8">{t("cta.subtitle")}</p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button
              size="lg"
              onClick={handleStartNow}
              disabled={authLoading}
              aria-label="Start creating quizzes for free"
              className={`bg-white text-blue-600 hover:bg-gray-100 px-8 py-3 text-lg font-semibold shadow-lg hover:shadow-xl transition-all duration-300 ${
                authLoading ? "opacity-50 cursor-not-allowed" : ""
              }`}
            >
              <Play className="mr-2 h-5 w-5" />
              {getButtonText("cta.buttons.startFree")}
              <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              aria-label="View platform demo"
              className="border-white text-white hover:bg-white hover:text-blue-600 px-8 py-3 text-lg font-semibold bg-transparent"
            >
              {t("cta.buttons.viewDemo")}
            </Button>
          </div>
          <p className="text-blue-100 text-sm mt-4">{t("cta.note")}</p>
        </AnimatedElement>
      </div>
    </section>
  );
}


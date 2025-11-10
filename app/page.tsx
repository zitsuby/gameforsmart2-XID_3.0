// Homepage - Server Component with SSR/SSG for better SEO
import type { Metadata } from "next";
import dynamic from "next/dynamic";
import Link from "next/link";
import Image from "next/image";
import { Facebook, Twitter, Instagram } from "lucide-react";
import { HeroSection } from "./_components/hero-section";
import { FeaturesGrid } from "./_components/features-grid";
import { StatsSection } from "./_components/stats-section";
import { structuredData } from "@/lib/homepage-data";

// Client components - lazy loaded
const NavbarDemo = dynamic(() => import("@/components/resizable-navbar-demo"), { 
  ssr: true,
  loading: () => <div className="h-16 w-full bg-white dark:bg-gray-900" />,
});

const HeroCTAButtons = dynamic(() =>
  import("./_components/hero-cta-buttons").then((mod) => ({
    default: mod.HeroCTAButtons,
  }))
);

const HeroCards = dynamic(() =>
  import("./_components/client-sections").then((mod) => ({
    default: mod.HeroCards,
  }))
);

const GameModeSection = dynamic(() =>
  import("./_components/client-sections").then((mod) => ({
    default: mod.GameModeSection,
  }))
);

const FeaturedCarouselSection = dynamic(() =>
  import("./_components/client-sections").then((mod) => ({
    default: mod.FeaturedCarouselSection,
  }))
);

const TutorialSection = dynamic(() =>
  import("./_components/client-sections").then((mod) => ({
    default: mod.TutorialSection,
  }))
);

const TestimonialsSection = dynamic(() =>
  import("./_components/client-sections").then((mod) => ({
    default: mod.TestimonialsSection,
  }))
);

const CTASection = dynamic(() =>
  import("./_components/client-sections").then((mod) => ({
    default: mod.CTASection,
  }))
);

const LanguageSwitcher = dynamic(() =>
  import("./_components/language-switcher").then((mod) => ({
    default: mod.LanguageSwitcher,
  }))
);

// Homepage-specific metadata for SEO
export const metadata: Metadata = {
  title:
    "GameForSmart - Create Interactive Quizzes with AI | Educational Platform",
  description:
    "Create engaging quizzes with AI, host multiplayer games, and enhance learning. Free quiz maker with real-time collaboration and analytics for teachers and students.",
  keywords: [
    "quiz platform",
    "educational games",
    "multiplayer quiz",
    "AI quiz generator",
    "interactive learning",
    "kahoot alternative",
    "quiz maker",
    "online quiz",
    "educational technology",
    "classroom games",
    "quiz creation",
    "learning platform",
    "free quiz maker",
    "AI-powered education",
  ],
  openGraph: {
    title: "GameForSmart - Interactive Quiz Platform",
    description:
      "Create engaging quizzes with AI, host multiplayer games, and enhance learning",
    url: "https://gameforsmart.vercel.app",
    siteName: "GameForSmart",
    images: [
      {
        url: "/images/gameforsmartlogo.png",
        width: 512,
        height: 512,
        alt: "GameForSmart Logo",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "GameForSmart - Interactive Quiz Platform",
    description:
      "Create engaging quizzes with AI, host multiplayer games, and enhance learning",
    images: ["/images/gameforsmartlogo.png"],
  },
  alternates: {
    canonical: "https://gameforsmart.vercel.app",
  },
};

// Server Component - Renders on server for better SEO
export default function HomePage() {
  return (
    <>
      {/* Skip Links for Accessibility */}
      <div className="sr-only focus-within:not-sr-only focus-within:fixed focus-within:top-4 focus-within:left-4 focus-within:z-[9999] focus-within:flex focus-within:gap-2">
        <a
          href="#main-content"
          className="bg-blue-600 text-white px-4 py-2 rounded-md focus:outline-none focus:ring-2 focus:ring-white focus:ring-offset-2 focus:ring-offset-blue-600"
        >
          Skip to main content
        </a>
        <a
          href="#navigation"
          className="bg-blue-600 text-white px-4 py-2 rounded-md focus:outline-none focus:ring-2 focus:ring-white focus:ring-offset-2 focus:ring-offset-blue-600"
        >
          Skip to navigation
        </a>
      </div>

      {/* Structured Data for SEO - Server-rendered */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData),
        }}
      />

      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 pt-16 scroll-container">
        {/* Navigation */}
        <nav id="navigation" aria-label="Main navigation">
          <NavbarDemo />
        </nav>

        {/* Main Content */}
      <main id="main-content" className="lerp-scroll-content">
          {/* Hero Section - Server-rendered for SEO */}
        <section
          id="about"
          className="pt-20 pb-24 scroll-mt-20 relative z-20 overflow-hidden"
          aria-labelledby="hero-heading"
        >
          <div className="container mx-auto px-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 items-center justify-items-center gap-12 max-w-10xl mx-auto lg:min-h-[600px]">
                {/* Server Component - Static Hero */}
                <HeroSection locale="id" />

                {/* Client Component - Interactive Cards (Desktop only) */}
                <HeroCards />
                </div>

              {/* Insert CTA Buttons dynamically into hero section */}
              <div className="container mx-auto px-4 mt-8">
                <div className="max-w-2xl mx-auto lg:mx-0">
                <div className="flex flex-col sm:flex-row gap-4">
                    <HeroCTAButtons />
                          </div>
                        </div>
            </div>
          </div>
        </section>

          {/* Game Mode Section - Client Component */}
          <GameModeSection />

          {/* Featured Carousel Section - Client Component */}
          <FeaturedCarouselSection />

          {/* Features Grid - Server Component for SEO */}
        <section
          id="features"
            className="py-20 bg-white dark:bg-dark scroll-mt-20 scroll-section relative z-30"
          aria-label="Features section"
        >
          <div className="container mx-auto px-4">
              <div className="text-center mb-12">
                <h2 className="text-4xl md:text-5xl font-bold mb-4 text-black dark:text-white">
                  Why Choose{" "}
                    <span className="bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                    GameForSmart
                    </span>
                </h2>
                  <p className="text-xl text-black dark:text-white max-w-3xl mx-auto">
                  Everything you need to create engaging educational experiences
                </p>
              </div>

              {/* Server-rendered features for SEO */}
              <FeaturesGrid />
          </div>
        </section>

          {/* Tutorial Section - Client Component */}
          <TutorialSection />

          {/* Stats Section - Server Component for SEO */}
          <StatsSection />

          {/* Testimonials Section - Client Component */}
          <TestimonialsSection />

          {/* CTA Section - Client Component */}
          <CTASection />

          {/* Footer - Server-rendered for SEO */}
          <footer
            className="bg-black text-white py-12 relative z-30"
            role="contentinfo"
          >
          <div className="container mx-auto px-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
                <div className="col-span-2 sm:col-span-1">
                <div className="space-y-4">
                    <div className="flex items-center w-[75%] justify-start">
                    <picture>
                        <source
                          srcSet="/images/gameforsmartlogo-small.webp"
                          type="image/webp"
                        />
                      <img
                        src="/images/gameforsmartlogo.png"
                        alt="GameForSmart Logo"
                        width="200"
                        height="32"
                        loading="lazy"
                        decoding="async"
                        className="h-10 w-auto object-contain"
                      />
                    </picture>
                  </div>
                    <p className="text-white">
                      Platform quiz interaktif untuk pembelajaran yang lebih
                      menarik
                    </p>
                  <div className="flex space-x-4">
                    <button 
                      className="w-8 h-8 bg-gray-800 rounded-lg flex items-center justify-center hover:bg-gray-700 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
                      aria-label="Follow us on Facebook"
                    >
                        <Facebook className="w-4 h-4" />
                    </button>
                    <button 
                      className="w-8 h-8 bg-gray-800 rounded-lg flex items-center justify-center hover:bg-gray-700 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
                      aria-label="Follow us on Twitter"
                    >
                        <Twitter className="w-4 h-4" />
                    </button>
                    <button 
                      className="w-8 h-8 bg-gray-800 rounded-lg flex items-center justify-center hover:bg-gray-700 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
                      aria-label="Follow us on Instagram"
                    >
                        <Instagram className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                </div>

                <div>
                  <h3 className="font-semibold mb-4 text-lg">Products</h3>
                  <ul className="space-y-2 text-white/80">
                    <li>
                      <a
                        href="#features"
                        className="hover:text-white transition-colors"
                      >
                        Features
                      </a>
                    </li>
                    <li>
                      <a
                        href="#game"
                        className="hover:text-white transition-colors"
                      >
                        Game Mode
                      </a>
                    </li>
                    <li>
                      <Link
                        href="/products/pricing"
                        className="hover:text-white transition-colors"
                      >
                        Pricing
                      </Link>
                    </li>
                    <li>
                      <Link
                        href="/products/api"
                        className="hover:text-white transition-colors"
                      >
                        API
                      </Link>
                    </li>
                  </ul>
                </div>

                <div>
                  <h3 className="font-semibold mb-4 text-lg">Support</h3>
                  <ul className="space-y-2 text-white/80">
                    <li>
                      <Link
                        href="/support/helpcenter"
                        className="hover:text-white transition-colors"
                      >
                        Help Center
                      </Link>
                    </li>
                    <li>
                      <Link
                        href="/support/contact"
                        className="hover:text-white transition-colors"
                      >
                        Contact
                      </Link>
                    </li>
                    <li>
                      <Link
                        href="/support/faq"
                        className="hover:text-white transition-colors"
                      >
                        FAQ
                      </Link>
                    </li>
                    <li>
                      <Link
                        href="/support/status"
                        className="hover:text-white transition-colors"
                      >
                        Status
                      </Link>
                    </li>
                  </ul>
                </div>

                <div>
                  <h3 className="font-semibold mb-4 text-lg">Company</h3>
                  <ul className="space-y-2 text-white/80">
                    <li>
                      <Link
                        href="/company/aboutus"
                        className="hover:text-white transition-colors"
                      >
                        About Us
                      </Link>
                    </li>
                    <li>
                      <Link
                        href="/company/blog"
                        className="hover:text-white transition-colors"
                      >
                        Blog
                      </Link>
                    </li>
                    <li>
                      <Link
                        href="/company/careers"
                        className="hover:text-white transition-colors"
                      >
                        Careers
                      </Link>
                    </li>
                    <li>
                      <Link
                        href="/company/press"
                        className="hover:text-white transition-colors"
                      >
                        Press
                      </Link>
                    </li>
                  </ul>
                </div>
            </div>

            <div className="border-t border-gray-800 mt-8 pt-8 flex flex-col md:flex-row justify-between items-center">
                <p className="text-white">
                  © 2024 GameForSmart. All rights reserved.
                </p>
              <div className="flex flex-col md:flex-row items-center space-y-4 md:space-y-0 space-x-6 mt-4 md:mt-0">
                <div className="flex space-x-6">
                  <Link
                    href="#"
                    className="text-white/80 hover:text-white transition-colors text-sm"
                  >
                      Privacy Policy
                  </Link>
                  <Link
                    href="#"
                    className="text-white/80 hover:text-white transition-colors text-sm"
                  >
                      Terms of Service
                  </Link>
                  <Link
                    href="#"
                    className="text-white/80 hover:text-white transition-colors text-sm"
                  >
                      Cookies
                  </Link>
                </div>

                  {/* Language Switcher - Client Component */}
                  <LanguageSwitcher />
              </div>
            </div>
          </div>
        </footer>
        </main>
      </div>
    </>
  );
}

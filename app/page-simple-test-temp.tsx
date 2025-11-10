// Simplified test page to isolate build issues
import type { Metadata } from "next";
import { HeroSection } from "./_components/hero-section";
import { FeaturesGrid } from "./_components/features-grid";
import { StatsSection } from "./_components/stats-section";

export const metadata: Metadata = {
  title: "GameForSmart - Interactive Quiz Platform",
  description: "Create engaging quizzes with AI",
};

export default function TestHomePage() {
  return (
    <div className="min-h-screen">
      <main>
        <section className="py-20">
          <div className="container mx-auto px-4">
            <HeroSection locale="id" />
          </div>
        </section>

        <section className="py-20">
          <div className="container mx-auto px-4">
            <h2 className="text-3xl font-bold text-center mb-12">Features</h2>
            <FeaturesGrid />
          </div>
        </section>

        <StatsSection />
      </main>
    </div>
  );
}


// Server Component - Static Features Grid for SEO
import {
  Users,
  Brain,
  Trophy,
  BarChart3,
  Zap,
  Globe,
  Settings,
  CheckCircle,
} from "lucide-react";

interface Feature {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  color: string;
}

const features: Feature[] = [
  {
    icon: Users,
    title: "Real-time Multiplayer",
    description: "Host live quiz sessions with unlimited players and real-time leaderboards",
    color: "blue",
  },
  {
    icon: Brain,
    title: "AI-Powered Generation",
    description: "Generate high-quality questions instantly using advanced AI technology",
    color: "purple",
  },
  {
    icon: Trophy,
    title: "Gamification",
    description: "Engage students with points, badges, and competitive leaderboards",
    color: "yellow",
  },
  {
    icon: BarChart3,
    title: "Advanced Analytics",
    description: "Track performance with detailed insights and progress reports",
    color: "green",
  },
  {
    icon: Zap,
    title: "Instant Feedback",
    description: "Provide real-time feedback to help students learn effectively",
    color: "orange",
  },
  {
    icon: Globe,
    title: "Multi-language Support",
    description: "Create quizzes in multiple languages for global audiences",
    color: "cyan",
  },
  {
    icon: Settings,
    title: "Customizable",
    description: "Tailor quizzes to your needs with flexible settings and options",
    color: "gray",
  },
  {
    icon: CheckCircle,
    title: "Easy to Use",
    description: "Intuitive interface that anyone can master in minutes",
    color: "indigo",
  },
];

export function FeaturesGrid() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mt-12">
      {features.map((feature, index) => {
        const Icon = feature.icon;
        return (
          <div
            key={index}
            className="p-6 bg-white dark:bg-gray-800 rounded-xl shadow-lg hover:shadow-xl transition-shadow duration-300 border border-gray-100 dark:border-gray-700"
          >
            <div
              className={`w-12 h-12 rounded-lg bg-${feature.color}-100 dark:bg-${feature.color}-900/30 flex items-center justify-center mb-4`}
              style={{
                backgroundColor:
                  feature.color === "blue"
                    ? "#dbeafe"
                    : feature.color === "purple"
                    ? "#f3e8ff"
                    : feature.color === "yellow"
                    ? "#fef3c7"
                    : feature.color === "green"
                    ? "#dcfce7"
                    : feature.color === "orange"
                    ? "#ffedd5"
                    : feature.color === "cyan"
                    ? "#cffafe"
                    : feature.color === "gray"
                    ? "#f3f4f6"
                    : "#e0e7ff",
              }}
            >
              <Icon
                className="w-6 h-6"
                style={{
                  color:
                    feature.color === "blue"
                      ? "#2563eb"
                      : feature.color === "purple"
                      ? "#9333ea"
                      : feature.color === "yellow"
                      ? "#eab308"
                      : feature.color === "green"
                      ? "#16a34a"
                      : feature.color === "orange"
                      ? "#ea580c"
                      : feature.color === "cyan"
                      ? "#06b6d4"
                      : feature.color === "gray"
                      ? "#6b7280"
                      : "#6366f1",
                }}
                aria-hidden="true"
              />
            </div>
            <h3 className="text-lg font-semibold text-black dark:text-white mb-2">
              {feature.title}
            </h3>
            <p className="text-black/80 dark:text-white/80 text-sm">
              {feature.description}
            </p>
          </div>
        );
      })}
    </div>
  );
}


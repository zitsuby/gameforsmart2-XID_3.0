// Server Component - Static Stats Section for SEO
import { Users, FileQuestion, Gamepad2, Award } from "lucide-react";

interface Stat {
  icon: React.ComponentType<{ className?: string }>;
  value: string;
  label: string;
  description: string;
  color: string;
}

const stats: Stat[] = [
  {
    icon: Users,
    value: "10,000+",
    label: "Active Users",
    description: "Teachers and students worldwide",
    color: "blue",
  },
  {
    icon: FileQuestion,
    value: "50,000+",
    label: "Quizzes Created",
    description: "Educational content generated",
    color: "purple",
  },
  {
    icon: Gamepad2,
    value: "200,000+",
    label: "Games Played",
    description: "Interactive learning sessions",
    color: "green",
  },
  {
    icon: Award,
    value: "95%",
    label: "Satisfaction Rate",
    description: "Users love our platform",
    color: "yellow",
  },
];

export function StatsSection() {
  return (
    <section className="py-20 bg-gradient-to-br from-blue-600 to-purple-600">
      <div className="container mx-auto px-4">
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
            Trusted by Educators Worldwide
          </h2>
          <p className="text-xl text-blue-100 max-w-2xl mx-auto">
            Join thousands of teachers creating engaging learning experiences
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {stats.map((stat, index) => {
            const Icon = stat.icon;
            return (
              <div
                key={index}
                className="text-center p-8 bg-white/10 backdrop-blur-lg rounded-2xl border border-white/20 hover:bg-white/20 transition-all duration-300"
              >
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-white/20 mb-4">
                  <Icon className="w-8 h-8 text-white" aria-hidden="true" />
                </div>
                <div className="text-4xl font-bold text-white mb-2">
                  {stat.value}
                </div>
                <div className="text-lg font-semibold text-white mb-1">
                  {stat.label}
                </div>
                <div className="text-sm text-blue-100">{stat.description}</div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}


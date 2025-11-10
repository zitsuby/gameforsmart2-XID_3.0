/**
 * Example configuration for Space Quiz application
 * This shows how to customize the application for a space theme
 */

import { ApplicationConfig } from "@/lib/application-config";

// Custom Space Quiz configuration
export const SPACE_QUIZ_CONFIG: ApplicationConfig = {
  id: "space-quiz",
  name: "spacequiz",
  domain: "spacequiz.com",
  displayName: "Space Quiz",
  description: "Explore the cosmos through interactive quizzes",
  theme: {
    primaryColor: "#1E40AF", // Deep space blue
    secondaryColor: "#F59E0B", // Solar orange
    logo: "/images/space-quiz-logo.png",
  },
};

// Example environment variables for Space Quiz deployment
export const SPACE_QUIZ_ENV = {
  NEXT_PUBLIC_APP_ID: "space-quiz",
  NEXT_PUBLIC_APP_NAME: "Space Quiz",
  NEXT_PUBLIC_APP_DOMAIN: "spacequiz.com",
};

// Example usage in components
export function SpaceQuizExample() {
  // This would automatically use space-quiz context
  // when NEXT_PUBLIC_APP_ID=space-quiz is set

  return (
    <div className="space-quiz-theme">
      <h1>Welcome to Space Quiz!</h1>
      <p>Explore the universe through interactive learning</p>
    </div>
  );
}

// Example of creating space-themed game sessions
export async function createSpaceQuizSession(quizData: any) {
  // The application field will automatically be set to 'space-quiz'
  // when the environment is configured for Space Quiz

  const sessionData = {
    quiz_id: quizData.id,
    host_id: quizData.hostId,
    game_pin: generateGamePin(),
    status: "waiting",
    // application: 'space-quiz' <- This is added automatically
  };

  // Insert session - application field added by trigger/hook
  return await supabase
    .from("game_sessions")
    .insert(sessionData)
    .select()
    .single();
}

// Example of querying space quiz sessions only
export async function getSpaceQuizSessions() {
  return await supabase
    .from("game_sessions")
    .select("*")
    .eq("application", "space-quiz")
    .order("created_at", { ascending: false });
}

// Example of application-specific analytics
export async function getSpaceQuizAnalytics() {
  const { data: sessions } = await supabase
    .from("game_sessions")
    .select(
      `
      id,
      status,
      created_at,
      started_at,
      ended_at,
      participants
    `
    )
    .eq("application", "space-quiz");

  return {
    totalSessions: sessions?.length || 0,
    activeSessions: sessions?.filter((s) => s.status === "active").length || 0,
    completedSessions:
      sessions?.filter((s) => s.status === "finished").length || 0,
    totalParticipants:
      sessions?.reduce((sum, s) => sum + (s.participants?.length || 0), 0) || 0,
  };
}



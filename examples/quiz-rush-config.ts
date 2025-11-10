/**
 * Example configuration for Quiz Rush application
 * This shows how to customize the application for a competitive gaming theme
 */

import { ApplicationConfig } from "@/lib/application-config";

// Custom Quiz Rush configuration
export const QUIZ_RUSH_CONFIG: ApplicationConfig = {
  id: "quiz-rush",
  name: "quizrush",
  domain: "quizrush.com",
  displayName: "Quiz Rush",
  description: "Fast-paced competitive quizzing with real-time leaderboards",
  theme: {
    primaryColor: "#DC2626", // Racing red
    secondaryColor: "#059669", // Victory green
    logo: "/images/quiz-rush-logo.png",
  },
};

// Example environment variables for Quiz Rush deployment
export const QUIZ_RUSH_ENV = {
  NEXT_PUBLIC_APP_ID: "quiz-rush",
  NEXT_PUBLIC_APP_NAME: "Quiz Rush",
  NEXT_PUBLIC_APP_DOMAIN: "quizrush.com",
};

// Example of Quiz Rush specific features
export function QuizRushFeatures() {
  return {
    // Shorter time limits for competitive play
    defaultTimeLimit: 15, // seconds per question

    // Rush-specific game modes
    gameEndMode: "first_finish", // Always competitive

    // Leaderboard features
    showRealTimeRanking: true,
    showSpeedBonus: true,

    // Rush-specific scoring
    speedMultiplier: 2.0, // Bonus for fast answers
    streakBonus: true, // Bonus for consecutive correct answers
  };
}

// Example of creating competitive quiz sessions
export async function createQuizRushSession(quizData: any) {
  const rushFeatures = QuizRushFeatures();

  const sessionData = {
    quiz_id: quizData.id,
    host_id: quizData.hostId,
    game_pin: generateGamePin(),
    status: "waiting",
    game_end_mode: rushFeatures.gameEndMode,
    total_time_minutes: 5, // Short, intense sessions
    // application: 'quiz-rush' <- Added automatically
  };

  return await supabase
    .from("game_sessions")
    .insert(sessionData)
    .select()
    .single();
}

// Example of competitive leaderboard query
export async function getQuizRushLeaderboard(
  timeframe: "daily" | "weekly" | "monthly" = "weekly"
) {
  const startDate = getTimeframeStart(timeframe);

  const { data: sessions } = await supabase
    .from("game_sessions")
    .select(
      `
      id,
      participants,
      created_at,
      ended_at
    `
    )
    .eq("application", "quiz-rush")
    .eq("status", "finished")
    .gte("created_at", startDate.toISOString());

  // Process participants and calculate competitive rankings
  const playerStats = new Map();

  sessions?.forEach((session) => {
    session.participants?.forEach((participant: any) => {
      const playerId = participant.user_id || participant.nickname;
      const existing = playerStats.get(playerId) || {
        nickname: participant.nickname,
        totalScore: 0,
        gamesPlayed: 0,
        wins: 0,
        avgScore: 0,
      };

      existing.totalScore += participant.score || 0;
      existing.gamesPlayed += 1;
      existing.avgScore = existing.totalScore / existing.gamesPlayed;

      // Check if this was a winning performance
      const sessionParticipants = session.participants || [];
      const maxScore = Math.max(
        ...sessionParticipants.map((p: any) => p.score || 0)
      );
      if ((participant.score || 0) === maxScore) {
        existing.wins += 1;
      }

      playerStats.set(playerId, existing);
    });
  });

  // Convert to sorted leaderboard
  return Array.from(playerStats.values())
    .sort((a, b) => b.avgScore - a.avgScore)
    .slice(0, 100); // Top 100 players
}

// Example of rush-specific analytics
export async function getQuizRushAnalytics() {
  const { data: sessions } = await supabase
    .from("game_sessions")
    .select(
      `
      id,
      status,
      created_at,
      started_at,
      ended_at,
      participants,
      total_time_minutes
    `
    )
    .eq("application", "quiz-rush");

  const completedSessions =
    sessions?.filter((s) => s.status === "finished") || [];

  return {
    totalSessions: sessions?.length || 0,
    activeSessions: sessions?.filter((s) => s.status === "active").length || 0,
    completedSessions: completedSessions.length,

    // Rush-specific metrics
    avgSessionDuration:
      completedSessions.reduce((sum, s) => {
        if (s.started_at && s.ended_at) {
          const duration =
            new Date(s.ended_at).getTime() - new Date(s.started_at).getTime();
          return sum + duration / 1000 / 60; // minutes
        }
        return sum;
      }, 0) / completedSessions.length,

    totalCompetitors:
      sessions?.reduce((sum, s) => sum + (s.participants?.length || 0), 0) || 0,

    avgCompetitorsPerSession:
      sessions?.reduce((sum, s) => sum + (s.participants?.length || 0), 0) /
      (sessions?.length || 1),

    // Competitive intensity metrics
    highIntensitySessions: completedSessions.filter(
      (s) =>
        (s.participants?.length || 0) >= 10 && (s.total_time_minutes || 0) <= 10
    ).length,
  };
}

// Helper function for timeframe calculations
function getTimeframeStart(timeframe: "daily" | "weekly" | "monthly"): Date {
  const now = new Date();
  const start = new Date(now);

  switch (timeframe) {
    case "daily":
      start.setHours(0, 0, 0, 0);
      break;
    case "weekly":
      start.setDate(now.getDate() - 7);
      start.setHours(0, 0, 0, 0);
      break;
    case "monthly":
      start.setMonth(now.getMonth() - 1);
      start.setHours(0, 0, 0, 0);
      break;
  }

  return start;
}

// Helper function (would be imported from utils)
function generateGamePin(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}



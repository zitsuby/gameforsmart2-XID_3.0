"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/lib/supabase";
import { formatScore } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { useI18n } from "@/hooks/use-i18n";
import { useApplicationFilters } from "@/hooks/use-application";
import { toast } from "sonner";
import {
  Clock,
  Trophy,
  Users,
  Calendar,
  BarChart2,
  Search,
  SortAsc,
  SortDesc,
  Crown,
  User,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { motion } from "framer-motion";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import DashboardLayout from "@/components/dashboard-layout";

interface GameHistory {
  id: string;
  sessionId: string;
  score?: number; // Optional for host entries
  rank?: number;
  total_players?: number;
  played_at: string;
  game_type: "host" | "multiplayer";
  application?: string; // Application identifier
  quiz_detail: {
    title: string;
    description: string | null;
    category: string;
    language: string;
    image: string | null;
    creator_username: string;
    creator_avatar: string | null;
  };
  started_at?: string;
  ended_at?: string;
}

export default function HistoryPage() {
  const { user, loading: authLoading } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const applicationFilters = useApplicationFilters();
  const [loading, setLoading] = useState(true);
  const [hostHistory, setHostHistory] = useState<GameHistory[]>([]);
  const [multiplayerHistory, setMultiplayerHistory] = useState<GameHistory[]>(
    []
  );
  const [searchTerm, setSearchTerm] = useState("");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  // Pagination states
  const [allPage, setAllPage] = useState(1);
  const [hostPage, setHostPage] = useState(1);
  const [playerPage, setPlayerPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/auth/login");
      return;
    }

    if (user) {
      fetchGameHistory();
    }
  }, [user, authLoading, router]);

  const fetchGameHistory = async () => {
    if (!user) return;
    setLoading(true);

    try {
      // First, get user's profile ID (XID)
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("id")
        .eq("auth_user_id", user.id)
        .single();

      if (profileError || !profileData?.id) {
        console.error("Error fetching profile for history:", profileError);
        toast.error(t("common.error"));
        setLoading(false);
        return;
      }

      const profileId = profileData.id;

      // Fetch host history (filtered by current application)
      const { data: hostData, error: hostError } = await supabase
        .from("game_sessions")
        .select(
          `
            id,
            started_at,
            ended_at,
            application,
            quiz_detail
          `
        )
        .eq("host_id", profileId)
        .eq("application", applicationFilters.application)
        .not("started_at", "is", null)
        .not("ended_at", "is", null);

      if (hostError) {
        console.error("Error fetching host history:", hostError);
        toast.error(t("common.error"));
        setHostHistory([]);
      } else {
        // Transform host data
        const formattedHostData = (hostData || []).map((entry: any) => {
          return {
            id: entry.id,
            sessionId: entry.id,
            played_at: entry.started_at,
            game_type: "host" as const,
            application: entry.application,
            quiz_detail: entry.quiz_detail || {
              title: "Unknown Quiz",
              description: null,
              category: "general",
              language: "id",
              image: null,
              creator_username: "Unknown",
              creator_avatar: null,
            },
            started_at: entry.started_at,
            ended_at: entry.ended_at,
          };
        });

        setHostHistory(formattedHostData);
      }

      // Create a Set of session IDs where user was the host
      const hostedSessionIds = new Set(
        (hostData || []).map((session: any) => session.id)
      );

      // Fetch multiplayer game history using JSONB participants (filtered by current application)
      const { data: sessionsData, error: participantError } = await supabase
        .from("game_sessions")
        .select(
          `
            id,
            started_at,
            ended_at,
            participants,
            application,
            quiz_detail
          `
        )
        .eq("application", applicationFilters.application)
        .not("started_at", "is", null)
        .not("ended_at", "is", null);

      if (participantError) {
        console.error("Error fetching multiplayer history:", participantError);
        toast.error(t("common.error"));
        setMultiplayerHistory([]);
      } else {
        // Transform data: extract sessions where user participated
        const normalizedPlayerData: any[] = [];

        (sessionsData || []).forEach((session: any) => {
          const participants = session.participants || [];

          // Find current user in participants JSONB (using profile XID)
          const userParticipant = participants.find(
            (p: any) => p.user_id === profileId
          );

          // Only add to multiplayer history if:
          // 1. User participated in this session
          // 2. User was NOT the host of this session
          if (userParticipant && !hostedSessionIds.has(session.id)) {
            normalizedPlayerData.push({
              id: userParticipant.id,
              sessionId: session.id,
              score: userParticipant.score || 0,
              played_at: session.started_at,
              game_type: "multiplayer" as const,
              application: session.application,
              quiz_detail: session.quiz_detail || {
                title: "Unknown Quiz",
                description: null,
                category: "general",
                language: "id",
                image: null,
                creator_username: "Unknown",
                creator_avatar: null,
              },
              started_at: session.started_at,
              ended_at: session.ended_at,
            });
          }
        });

        setMultiplayerHistory(normalizedPlayerData);
      }
    } catch (error) {
      console.error("Error fetching game history:", error);
      toast.error(t("common.error"));
    } finally {
      setLoading(false);
    }
  };

  // Filter and sort history based on search term and sort order
  const filterHistory = (history: GameHistory[]) => {
    return history
      .filter((item) => {
        if (!item.started_at || !item.ended_at) return false;

        // Search in quiz title only
        return item.quiz_detail.title
          .toLowerCase()
          .includes(searchTerm.toLowerCase());
      })
      .sort((a, b) => {
        const dateA = new Date(a.played_at);
        const dateB = new Date(b.played_at);

        // Handle invalid dates by putting them at the end
        if (isNaN(dateA.getTime()) && isNaN(dateB.getTime())) return 0;
        if (isNaN(dateA.getTime())) return 1;
        if (isNaN(dateB.getTime())) return -1;

        return sortOrder === "desc"
          ? dateB.getTime() - dateA.getTime()
          : dateA.getTime() - dateB.getTime();
      });
  };

  const filteredHostHistory = filterHistory(hostHistory);
  const filteredMultiplayerHistory = filterHistory(multiplayerHistory);
  const allHistory = filterHistory([...hostHistory, ...multiplayerHistory]);

  // Reset pagination when search term changes
  useEffect(() => {
    setAllPage(1);
    setHostPage(1);
    setPlayerPage(1);
  }, [searchTerm, sortOrder]);

  // Pagination helper functions
  const paginateArray = (array: GameHistory[], page: number) => {
    const startIndex = (page - 1) * ITEMS_PER_PAGE;
    const endIndex = startIndex + ITEMS_PER_PAGE;
    return array.slice(startIndex, endIndex);
  };

  const getTotalPages = (total: number) => Math.ceil(total / ITEMS_PER_PAGE);

  // Paginated data
  const paginatedAllHistory = paginateArray(allHistory, allPage);
  const paginatedHostHistory = paginateArray(filteredHostHistory, hostPage);
  const paginatedPlayerHistory = paginateArray(
    filteredMultiplayerHistory,
    playerPage
  );

  // Pagination component
  const renderPagination = (
    currentPage: number,
    totalItems: number,
    onPageChange: (page: number) => void
  ) => {
    const totalPages = getTotalPages(totalItems);

    if (totalPages <= 1) return null;

    return (
      <div className="flex justify-center mt-6">
        <Pagination>
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious
                onClick={() => onPageChange(Math.max(1, currentPage - 1))}
                className={
                  currentPage === 1
                    ? "pointer-events-none opacity-50"
                    : "cursor-pointer"
                }
              />
            </PaginationItem>

            {/* Page numbers */}
            {Array.from({ length: totalPages }, (_, index) => {
              const page = index + 1;
              const isCurrentPage = page === currentPage;

              // Show first page, last page, current page, and pages around current
              if (
                page === 1 ||
                page === totalPages ||
                (page >= currentPage - 1 && page <= currentPage + 1)
              ) {
                return (
                  <PaginationItem key={page}>
                    <PaginationLink
                      onClick={() => onPageChange(page)}
                      isActive={isCurrentPage}
                      className="cursor-pointer"
                    >
                      {page}
                    </PaginationLink>
                  </PaginationItem>
                );
              }

              // Show ellipsis
              if (page === currentPage - 2 || page === currentPage + 2) {
                return (
                  <PaginationItem key={page}>
                    <PaginationEllipsis />
                  </PaginationItem>
                );
              }

              return null;
            })}

            <PaginationItem>
              <PaginationNext
                onClick={() =>
                  onPageChange(Math.min(totalPages, currentPage + 1))
                }
                className={
                  currentPage === totalPages
                    ? "pointer-events-none opacity-50"
                    : "cursor-pointer"
                }
              />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      </div>
    );
  };

  // Calculate stats
  const totalGames = hostHistory.length + multiplayerHistory.length;
  const averageScore =
    multiplayerHistory.length > 0
      ? Math.round(
          multiplayerHistory.reduce((sum, game) => sum + (game.score || 0), 0) /
            multiplayerHistory.length
        )
      : 0;
  const totalHostedGames = hostHistory.length;

  const formatDate = (dateString: string) => {
    if (!dateString) {
      return "Date not available";
    }

    const date = new Date(dateString);

    // Check if date is valid
    if (isNaN(date.getTime())) {
      console.warn("Invalid date string:", dateString);
      return "Invalid date";
    }

    // Format as "06 Oct 2025, 14:30"
    const day = date.getDate().toString().padStart(2, "0");
    const month = date.toLocaleDateString("en", { month: "short" });
    const year = date.getFullYear();
    const time = date.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });

    return `${day} ${month} ${year}, ${time}`;
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center">
        <div className="text-center text-blue-600">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-lg">{t("history.loadingHistory")}</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center">
        <Card className="w-full max-w-md shadow-2xl border-0">
          <CardContent className="p-8 text-center">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              {t("history.historyNotFound")}
            </h2>
            <p className="text-gray-600 mb-4">
              {t("history.pleaseLoginFirst")}
            </p>
            <Button
              onClick={() => router.push("/auth/login")}
              className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white"
            >
              {t("history.login")}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <DashboardLayout>
      {/* Main Content */}
      <main className="px-6 py-6">
        <motion.div
          className="space-y-6"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <div className="w-full max-w-none">
            {/* Search and Filter */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">
                  History List
                </h2>
              </div>
              <div className="flex items-center gap-2 w-full md:w-auto">
                <div className="relative flex-grow md:w-64">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <Input
                    placeholder={t("history.search.placeholder")}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 bg-white/70 border-gray-300 focus:border-blue-500 focus:ring-blue-500 shadow-sm"
                  />
                </div>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() =>
                    setSortOrder(sortOrder === "desc" ? "asc" : "desc")
                  }
                  className="border-gray-300"
                  title={
                    sortOrder === "desc"
                      ? t("history.search.sortOldestFirst")
                      : t("history.search.sortNewestFirst")
                  }
                >
                  {sortOrder === "desc" ? (
                    <SortDesc className="h-4 w-4" />
                  ) : (
                    <SortAsc className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>

            {/* Game History Tabs */}
            <Tabs defaultValue="all" className="space-y-6">
              <TabsList className="grid w-full grid-cols-3 h-auto bg-gradient-to-r from-gray-50/80 via-blue-50/50 to-purple-50/50 backdrop-blur-sm p-1.5 rounded-2xl border border-gray-200/50 shadow-md">
                <TabsTrigger
                  value="all"
                  className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:via-blue-600 data-[state=active]:to-indigo-600 data-[state=active]:text-white data-[state=active]:shadow-lg transition-all duration-300 font-semibold"
                >
                  <BarChart2 className="h-4 w-4 flex-shrink-0" />
                  <span className="truncate">{t("history.tabs.all")}</span>
                  <span className="text-xs">
                    {" ("}
                    {totalGames}
                    {")"}
                  </span>
                </TabsTrigger>
                <TabsTrigger
                  value="host"
                  className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl data-[state=active]:bg-gradient-to-r data-[state=active]:from-indigo-500 data-[state=active]:to-purple-600 data-[state=active]:text-white data-[state=active]:shadow-lg transition-all duration-300 font-semibold"
                >
                  <Crown className="h-4 w-4 flex-shrink-0" />
                  <span className="truncate">
                    {t("history.tabs.host")}
                    {" ("}
                    {hostHistory.length}
                    {")"}
                  </span>
                </TabsTrigger>
                <TabsTrigger
                  value="multiplayer"
                  className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl data-[state=active]:bg-gradient-to-r data-[state=active]:from-purple-500 data-[state=active]:to-pink-600 data-[state=active]:text-white data-[state=active]:shadow-lg transition-all duration-300 font-semibold"
                >
                  <User className="h-4 w-4 flex-shrink-0" />
                  <span className="truncate">
                    {t("history.tabs.player")}
                    {" ("}
                    {multiplayerHistory.length}
                    {")"}
                  </span>
                </TabsTrigger>
              </TabsList>

              {/* All Games Tab */}
              <TabsContent value="all" className="space-y-4">
                {allHistory.length === 0 ? (
                  <Card className="bg-white/90 border-none shadow-md">
                    <CardContent className="flex flex-col items-center justify-center py-12">
                      <Calendar className="h-12 w-12 text-gray-400 mb-4" />
                      <h3 className="text-lg font-semibold text-gray-900 mb-2">
                        {searchTerm
                          ? t("history.emptyStates.noMatchingHistory")
                          : t("history.emptyStates.noHistory")}
                      </h3>
                      <p className="text-gray-600 text-center mb-4">
                        {searchTerm
                          ? t("history.emptyStates.tryDifferentKeyword")
                          : t("history.emptyStates.noHistoryDesc")}
                      </p>
                      {!searchTerm && (
                        <Button
                          onClick={() => router.push("/dashboard")}
                          className="bg-gradient-to-r from-blue-500 to-purple-600 text-white hover:from-blue-600 hover:to-purple-700 shadow-lg"
                        >
                          {t("history.emptyStates.exploreQuizzes")}
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                ) : (
                  <>
                    <div className="space-y-4">
                      {paginatedAllHistory.map((game, index) => (
                        <motion.div
                          key={game.id}
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: index * 0.05 }}
                        >
                          <HistoryCard
                            game={game}
                            formatDate={formatDate}
                            t={t}
                          />
                        </motion.div>
                      ))}
                    </div>
                    {renderPagination(allPage, allHistory.length, setAllPage)}
                  </>
                )}
              </TabsContent>

              {/* Host Games Tab */}
              <TabsContent value="host" className="space-y-4">
                {filteredHostHistory.length === 0 ? (
                  <Card className="bg-white/90 border-none shadow-md">
                    <CardContent className="flex flex-col items-center justify-center py-12">
                      <Crown className="h-12 w-12 text-gray-400 mb-4" />
                      <h3 className="text-lg font-semibold text-gray-900 mb-2">
                        {searchTerm
                          ? t("history.emptyStates.noMatchingHostHistory")
                          : t("history.emptyStates.noHostHistory")}
                      </h3>
                      <p className="text-gray-600 text-center mb-4">
                        {searchTerm
                          ? t("history.emptyStates.tryDifferentKeyword")
                          : t("history.emptyStates.noHostHistoryDesc")}
                      </p>
                      {!searchTerm && (
                        <Button
                          onClick={() => router.push("/dashboard")}
                          className="bg-gradient-to-r from-blue-500 to-purple-600 text-white hover:from-blue-600 hover:to-purple-700 shadow-lg"
                        >
                          {t("history.emptyStates.hostQuiz")}
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                ) : (
                  <>
                    <div className="space-y-4">
                      {paginatedHostHistory.map((game, index) => (
                        <motion.div
                          key={game.id}
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: index * 0.05 }}
                        >
                          <HistoryCard
                            game={game}
                            formatDate={formatDate}
                            t={t}
                          />
                        </motion.div>
                      ))}
                    </div>
                    {renderPagination(
                      hostPage,
                      filteredHostHistory.length,
                      setHostPage
                    )}
                  </>
                )}
              </TabsContent>

              {/* Player Games Tab */}
              <TabsContent value="multiplayer" className="space-y-4">
                {filteredMultiplayerHistory.length === 0 ? (
                  <Card className="bg-white/90 border-none shadow-md">
                    <CardContent className="flex flex-col items-center justify-center py-12">
                      <User className="h-12 w-12 text-gray-400 mb-4" />
                      <h3 className="text-lg font-semibold text-gray-900 mb-2">
                        {searchTerm
                          ? t("history.emptyStates.noMatchingPlayerHistory")
                          : t("history.emptyStates.noPlayerHistory")}
                      </h3>
                      <p className="text-gray-600 text-center mb-4">
                        {searchTerm
                          ? t("history.emptyStates.tryDifferentKeyword")
                          : t("history.emptyStates.noPlayerHistoryDesc")}
                      </p>
                      {!searchTerm && (
                        <Button
                          onClick={() => router.push("/join")}
                          className="bg-gradient-to-r from-blue-500 to-purple-600 text-white hover:from-blue-600 hover:to-purple-700 shadow-lg"
                        >
                          {t("history.emptyStates.joinGame")}
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                ) : (
                  <>
                    <div className="space-y-4">
                      {paginatedPlayerHistory.map((game, index) => (
                        <motion.div
                          key={game.id}
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: index * 0.05 }}
                        >
                          <HistoryCard
                            game={game}
                            formatDate={formatDate}
                            t={t}
                          />
                        </motion.div>
                      ))}
                    </div>
                    {renderPagination(
                      playerPage,
                      filteredMultiplayerHistory.length,
                      setPlayerPage
                    )}
                  </>
                )}
              </TabsContent>
            </Tabs>
          </div>
        </motion.div>
      </main>
    </DashboardLayout>
  );
}

// History Card Component
function HistoryCard({
  game,
  formatDate,
  t,
}: {
  game: GameHistory;
  formatDate: (date: string) => string;
  t: any;
}) {
  const router = useRouter();

  const handleViewDetail = () => {
    if (game.game_type === "host") {
      router.push(`/results/${game.sessionId}`);
    } else {
      router.push(`/results/${game.sessionId}?participant=${game.id}`);
    }
  };

  return (
    <Card
      onClick={handleViewDetail}
      className="bg-white/90 border-none shadow-md hover:shadow-lg transition-shadow cursor-pointer"
    >
      <CardContent className="p-4 md:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start md:items-center gap-4">
            {/* Game Type Badge */}
            <div
              className={`rounded-full p-2 ${
                game.game_type === "host"
                  ? "bg-green-100 text-green-600"
                  : "bg-purple-100 text-purple-600"
              }`}
            >
              {game.game_type === "host" ? (
                <Crown className="w-5 h-5" />
              ) : (
                <User className="w-5 h-5" />
              )}
            </div>

            {/* Quiz Info */}
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-lg text-gray-900">
                  {game.quiz_detail.title}
                </h3>
                {/* Role Badge */}
                <Badge
                  className={`hidden sm:block ${
                    game.game_type === "host"
                      ? "bg-green-100 text-green-700 border-green-200 hover:bg-green-200"
                      : "bg-purple-100 text-purple-700 border-purple-200 hover:bg-purple-200"
                  }`}
                >
                  {game.game_type === "host"
                    ? t("history.gameCard.host")
                    : t("history.gameCard.player")}
                </Badge>
              </div>
              <div className="flex flex-wrap items-center gap-2 mt-1 text-sm text-gray-600">
                {/* Date */}
                <div className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  <span>{formatDate(game.played_at)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Score and Actions */}
          <div className="hidden sm:flex items-center justify-between sm:justify-normal gap-4">
            {/* Score - only show for players */}
            {game.game_type === "multiplayer" && game.score !== undefined && (
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600">
                  {formatScore(game.score)}
                </div>
                <div className="text-xs text-gray-500">
                  {t("history.gameCard.score")}
                </div>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

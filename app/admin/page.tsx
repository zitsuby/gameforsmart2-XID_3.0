"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/lib/supabase";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AlertTriangle,
  Users,
  Flag,
  Shield,
  Eye,
  Calendar,
  TrendingUp,
  BarChart3,
  Search,
  Filter,
  MoreHorizontal,
  UserX,
  Ban,
  Download,
  Terminal,
  Activity,
  Zap,
  Clock,
  BookOpen,
  Trash2,
  UserCog,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import DashboardLayout from "@/components/dashboard-layout";
import { toast } from "sonner";

interface DashboardStats {
  pendingReports: number;
  totalReports: number;
  totalUsers: number;
  blockedUsers: number;
}

interface UserProfile {
  id: string;
  username: string;
  email: string;
  is_blocked: boolean;
  blocked_at: string | null;
  lastActive: string;
  joinDate: string;
  reportCount: number;
  role?: string;
}

interface RecentReport {
  id: string;
  title: string;
  report_type: string;
  status: string;
  created_at: string;
  reporter: {
    username: string;
  };
  reported_user?: {
    username: string;
  };
}

interface AdminQuiz {
  id: string;
  title: string;
  description: string | null;
  created_at: string;
  creator_id: string;
  is_public: boolean;
  is_hidden: boolean;
  hidden_at: string | null;
  hidden_reason: string | null;
  category: string;
  language: string;
  questions_count: number;
  creator: {
    id: string;
    username: string;
    email: string;
    is_blocked: boolean;
  };
}

interface ChartData {
  reportsByType: Array<{ type: string; count: number }>;
  reportsByStatus: Array<{ status: string; count: number }>;
}

// Mock data untuk users dengan lebih banyak detail
const mockUsers: UserProfile[] = [
  {
    id: "1",
    username: "player123",
    email: "player123@example.com",
    is_blocked: false,
    blocked_at: null,
    lastActive: "2024-01-21",
    joinDate: "2024-01-15",
    reportCount: 0,
    role: "user",
  },
  {
    id: "2",
    username: "troublemaker",
    email: "trouble@example.com",
    is_blocked: true,
    blocked_at: "2024-01-18",
    lastActive: "2024-01-18",
    joinDate: "2024-01-10",
    reportCount: 5,
    role: "user",
  },
  {
    id: "3",
    username: "goodplayer",
    email: "good@example.com",
    is_blocked: false,
    blocked_at: null,
    lastActive: "2024-01-21",
    joinDate: "2024-01-16",
    reportCount: 0,
    role: "user",
  },
];

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentReports, setRecentReports] = useState<RecentReport[]>([]);
  const [charts, setCharts] = useState<ChartData | null>(null);
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<UserProfile[]>(mockUsers);
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [actionType, setActionType] = useState<
    "block" | "unblock" | ""
  >("");
  const [reason, setReason] = useState("");
  const [showReasonError, setShowReasonError] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [adminActions, setAdminActions] = useState<any[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Quiz management states
  const [quizzes, setQuizzes] = useState<AdminQuiz[]>([]);
  const [loadingQuizzes, setLoadingQuizzes] = useState(false);
  const [selectedQuiz, setSelectedQuiz] = useState<AdminQuiz | null>(null);
  const [quizSearchTerm, setQuizSearchTerm] = useState("");
  const [quizCategoryFilter, setQuizCategoryFilter] = useState("all");
  const [quizPublicFilter, setQuizPublicFilter] = useState("all");

  // Fetch admin quizzes
  const fetchAdminQuizzes = useCallback(async () => {
    if (!user) return;
    setLoadingQuizzes(true);

    try {
      // Fetch quizzes directly from Supabase
      let query = supabase
        .from("quizzes")
        .select(
          `
          id,
          title,
          description,
          created_at,
          is_public,
          is_hidden,
          hidden_at,
          hidden_reason,
          category,
          language,
          creator_id,
          questions,
          profiles!quizzes_creator_id_fkey (
            id,
            username,
            email,
            is_blocked
          )
        `
        )
        .order("created_at", { ascending: false });

      // Apply filters
      if (quizSearchTerm) {
        query = query.ilike("title", `%${quizSearchTerm}%`);
      }
      if (quizCategoryFilter !== "all") {
        query = query.eq("category", quizCategoryFilter);
      }
      if (quizPublicFilter !== "all") {
        query = query.eq("is_public", quizPublicFilter === "true");
      }

      const { data: quizzesData, error: quizzesError } = await query;

      if (quizzesError) {
        console.error("Error fetching quizzes:", quizzesError);
        setQuizzes([]);
        return;
      }

      // Transform the data
      const transformedQuizzes = (quizzesData || []).map((quiz: any) => {
        const profile = quiz.profiles;
        // questions is a JSONB array, count the items
        const questionsArray = Array.isArray(quiz.questions)
          ? quiz.questions
          : [];

        return {
          id: quiz.id,
          title: quiz.title,
          description: quiz.description,
          created_at: quiz.created_at,
          creator_id: quiz.creator_id,
          is_public: quiz.is_public,
          is_hidden: quiz.is_hidden || false,
          hidden_at: quiz.hidden_at,
          hidden_reason: quiz.hidden_reason,
          category: quiz.category,
          language: quiz.language,
          questions_count: questionsArray.length,
          creator: {
            id: profile?.id,
            username: profile?.username,
            email: profile?.email,
            is_blocked: profile?.is_blocked || false,
          },
        };
      });

      setQuizzes(transformedQuizzes);
    } catch (error) {
      console.error("Error fetching quizzes:", error);
      setQuizzes([]);
    } finally {
      setLoadingQuizzes(false);
    }
  }, [user, quizSearchTerm, quizCategoryFilter, quizPublicFilter]);

  // Delete quiz function
  const handleDeleteQuiz = async (quiz: AdminQuiz) => {
    if (
      !window.confirm(
        `PERHATIAN: Apakah Anda yakin ingin menghapus PERMANEN kuis "${quiz.title}" dari database?\n\nTindakan ini TIDAK DAPAT dibatalkan!`
      )
    ) {
      return;
    }

    // Double confirmation
    const confirmText = window.prompt(
      `Untuk menghapus permanen, ketik "HAPUS" (huruf besar):`,
      ""
    );
    if (confirmText !== "HAPUS") {
      toast.info("Penghapusan dibatalkan");
      return;
    }

    try {
      const token = (await supabase.auth.getSession()).data.session
        ?.access_token;
      if (!token) {
        toast.error("Session tidak ditemukan. Silakan login ulang.");
        return;
      }

      const response = await fetch(`/api/admin/quizzes/${quiz.id}/delete`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();
      if (data.success) {
        toast.success(data.message);
        fetchAdminQuizzes(); // Refresh the list
        fetchAdminActions(); // Refresh action logs
      } else {
        toast.error(`Gagal menghapus kuis: ${data.error}`);
      }
    } catch (error) {
      console.error("Error deleting quiz:", error);
      toast.error("Terjadi kesalahan saat menghapus kuis");
    }
  };

  // Fetch admin action logs
  const fetchAdminActions = async () => {
    try {
      const { data: actionsData, error: actionsError } = await supabase
        .from("admin_actions")
        .select(
          `
          id,
          admin_id,
          action_type,
          description,
          target_user_id,
          target_content_type,
          created_at,
          metadata,
          reason,
          target_username
        `
        )
        .order("created_at", { ascending: false })
        .limit(20);

      if (!actionsError && actionsData) {
        // Transform data to include admin info and better structure
        const transformedActions = await Promise.all(
          actionsData.map(async (action) => {
            // Fetch admin info
            const { data: adminData } = await supabase
              .from("profiles")
              .select("username")
              .eq("id", action.admin_id)
              .single();

            return {
              ...action,
              admin: { username: adminData?.username || "Unknown Admin" },
              target_username:
                action.target_username ||
                action.metadata?.target_username ||
                "Unknown User",
              reason:
                action.reason ||
                action.metadata?.reason ||
                action.description ||
                "No reason provided",
            };
          })
        );
        setAdminActions(transformedActions);
      }
    } catch (error) {
      console.error("Error fetching admin actions:", error);
    }
  };

  // Check if user is admin
  useEffect(() => {
    if (user) {
      checkAdminAccess();
    }
  }, [user]);

  // Refetch quizzes when filters change
  useEffect(() => {
    if (user) {
      fetchAdminQuizzes();
    }
  }, [user, fetchAdminQuizzes]);

  const checkAdminAccess = async () => {
    if (!user) return;

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("auth_user_id", user.id)
      .single();

    if (profile?.role !== "admin") {
      window.location.href = "/dashboard";
      return;
    }

    fetchDashboardData();
  };

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const token = (await supabase.auth.getSession()).data.session
        ?.access_token;

      if (!token) {
        setLoading(false);
        return;
      }

      // Fetch real users from database
      const { data: profilesData, error: profilesError } = await supabase.from(
        "profiles"
      ).select(`
          id,
          username,
          email,
          is_blocked,
          blocked_at,
          created_at,
          last_active,
          role
        `);

      if (profilesError) {
        console.error("Error fetching profiles:", profilesError);
        setLoading(false);
        return;
      }

      // Transform database data to match our interface
      const transformedUsers: UserProfile[] = profilesData.map((profile) => ({
        id: profile.id,
        username: profile.username || "Unknown",
        email: profile.email || "",
        is_blocked: profile.is_blocked || false,
        blocked_at: profile.blocked_at || null,
        lastActive: profile.last_active || profile.created_at || "",
        joinDate: profile.created_at || "",
        reportCount: 0, // Will be updated with reports count
        role: profile.role || "user",
      }));

      setUsers(transformedUsers);

      // Fetch reports data
      const { data: reportsData, error: reportsError } = await supabase
        .from("reports")
        .select(
          `
          id,
          title,
          report_type,
          status,
          created_at,
          reporter_id,
          reported_user_id
        `
        )
        .order("created_at", { ascending: false })
        .limit(10);

      let transformedReports: RecentReport[] = [];
      if (!reportsError && reportsData) {
        // Transform the data to match RecentReport interface
        transformedReports = await Promise.all(
          reportsData.map(async (report) => {
            // Fetch reporter info
            const { data: reporterData } = await supabase
              .from("profiles")
              .select("username")
              .eq("id", report.reporter_id)
              .single();

            // Fetch reported user info if exists
            let reportedUserData = null;
            if (report.reported_user_id) {
              const { data } = await supabase
                .from("profiles")
                .select("username")
                .eq("id", report.reported_user_id)
                .single();
              reportedUserData = data;
            }

            return {
              id: report.id,
              title: report.title,
              report_type: report.report_type,
              status: report.status,
              created_at: report.created_at,
              reporter: { username: reporterData?.username || "Unknown" },
              reported_user: reportedUserData
                ? { username: reportedUserData.username }
                : undefined,
            };
          })
        );
        setRecentReports(transformedReports);
      }

      // Calculate stats from real data
      const calculatedStats: DashboardStats = {
        pendingReports: transformedReports.filter((r) => r.status === "pending")
          .length,
        totalReports: transformedReports.length,
        totalUsers: transformedUsers.length,
        blockedUsers: transformedUsers.filter((u) => u.is_blocked).length,
      };

      setStats(calculatedStats);

      // Fetch admin actions log
      await fetchAdminActions();

      // Fetch admin quizzes
      await fetchAdminQuizzes();

      setLoading(false);
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
      setLoading(false);
    }
  };

  // Fungsi untuk menangani aksi admin
  const handleAction = (
    targetUser: UserProfile,
    action: "block" | "unblock"
  ) => {
    setSelectedUser(targetUser);
    setActionType(action);
    setShowReasonError(false);
  };

  const executeAction = async () => {
    if (!selectedUser || !actionType) {
      return;
    }

    // Validate reason
    if (!reason.trim()) {
      setShowReasonError(true);
      return;
    }

    try {
      const adminId = user?.id;
      if (!adminId) {
        return;
      }

      let successMessage = "";
      let actionResult = false;

      switch (actionType) {
        case "block":
          // Use the admin API endpoint for user block
          try {
            const token = (await supabase.auth.getSession()).data.session
              ?.access_token;
            if (!token) {
              toast.error("Session tidak ditemukan. Silakan login ulang.");
              return;
            }

            const response = await fetch(
              `/api/admin/users/${selectedUser.id}/block`,
              {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${token}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({ reason: reason }),
              }
            );

            const data = await response.json();
            if (data.success) {
              actionResult = true;
              successMessage = "Akun berhasil diblokir";
            } else {
              console.error("Block failed:", data.error);
              toast.error(`Gagal memblokir akun: ${data.error}`);
              return;
            }
          } catch (error) {
            console.error("Block operation error:", error);
            toast.error("Terjadi kesalahan saat memblokir akun");
            return;
          }
          break;

        case "unblock":
          // Use the admin API endpoint for user unblock
          try {
            const token = (await supabase.auth.getSession()).data.session
              ?.access_token;
            if (!token) {
              toast.error("Session tidak ditemukan. Silakan login ulang.");
              return;
            }

            const response = await fetch(
              `/api/admin/users/${selectedUser.id}/unblock`,
              {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${token}`,
                  "Content-Type": "application/json",
                },
              }
            );

            const data = await response.json();
            if (data.success) {
              actionResult = true;
              successMessage = "Blokir akun berhasil dibuka";
            } else {
              console.error("Unblock failed:", data.error);
              toast.error(`Gagal membuka blokir: ${data.error}`);
              return;
            }
          } catch (error) {
            console.error("Unblock operation error:", error);
            toast.error("Terjadi kesalahan saat membuka blokir akun");
            return;
          }
          break;
      }

      if (!actionResult) {
        return;
      }

      // Show success toast
      toast.success(successMessage);

      // Admin action logging is now handled by the API endpoints

      // Refresh data
      await fetchDashboardData();
      await fetchAdminActions();

      setSelectedUser(null);
      setActionType("");
      setReason("");
    } catch (error) {
      console.error("Error executing admin action:", error);
    }
  };

  // Badge functions
  const getUserStatusBadge = (isBlocked: boolean) => {
    if (isBlocked) {
      return <Badge className="bg-red-100 text-red-800">Diblokir</Badge>;
    }
    return <Badge className="bg-green-100 text-green-800">Aktif</Badge>;
  };

  // Handle search submit
  const handleSearch = () => {
    setSearchTerm(searchInput);
    setCurrentPage(1);
  };

  // Handle search on Enter key
  const handleSearchKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      handleSearch();
    }
  };

  // Filter users
  const filteredUsers = users.filter((user) => {
    const matchesSearch =
      user.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "blocked" && user.is_blocked) ||
      (statusFilter === "active" && !user.is_blocked);
    return matchesSearch && matchesStatus;
  });

  // Sort users: admin/moderator first, then by username A-Z
  const sortedUsers = [...filteredUsers].sort((a, b) => {
    // First, sort by role (admin/moderator first)
    const roleOrder = { admin: 0, moderator: 1, user: 2 };
    const aRole = roleOrder[a.role as keyof typeof roleOrder] ?? 2;
    const bRole = roleOrder[b.role as keyof typeof roleOrder] ?? 2;

    if (aRole !== bRole) {
      return aRole - bRole;
    }

    // Then sort by username A-Z
    return a.username.toLowerCase().localeCompare(b.username.toLowerCase());
  });

  // Pagination
  const totalPages = Math.ceil(sortedUsers.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedUsers = sortedUsers.slice(startIndex, endIndex);

  // Reset to page 1 when status filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter]);

  // Export function
  const exportData = () => {
    const data = {
      stats,
      users: filteredUsers,
      reports: recentReports,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `admin-report-${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getStatusBadge = (status: string) => {
    const variants = {
      pending: "bg-yellow-100 text-yellow-800",
      investigating: "bg-blue-100 text-blue-800",
      resolved: "bg-green-100 text-green-800",
      dismissed: "bg-gray-100 text-gray-800",
    };

    return (
      <Badge
        className={
          variants[status as keyof typeof variants] ||
          "bg-gray-100 text-gray-800"
        }
      >
        {status === "pending" && "Menunggu"}
        {status === "investigating" && "Sedang Ditinjau"}
        {status === "resolved" && "Selesai"}
        {status === "dismissed" && "Ditolak"}
      </Badge>
    );
  };

  const getReportTypeLabel = (type: string) => {
    const labels = {
      harassment: "Pelecehan",
      inappropriate_content: "Konten Tidak Pantas",
      cheating: "Kecurangan",
      spam: "Spam",
      hate_speech: "Ujaran Kebencian",
      impersonation: "Penyamaran",
      copyright: "Hak Cipta",
      other: "Lainnya",
    };
    return labels[type as keyof typeof labels] || type;
  };

  // Show skeleton while loading
  if (loading) {
    return (
      <DashboardLayout>
        <div className="min-h-screen bg-transparent">
          <div className="container mx-auto p-6 space-y-4">
            {/* Header Skeleton */}
            <div className="space-y-2 mb-6">
              <Skeleton className="h-10 w-64" />
              <Skeleton className="h-5 w-96" />
            </div>

            {/* Stats Cards Skeleton */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              {[1, 2, 3, 4].map((i) => (
                <Card key={i}>
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <Skeleton className="h-5 w-24" />
                    <Skeleton className="h-5 w-5 rounded" />
                  </CardHeader>
                  <CardContent>
                    <Skeleton className="h-8 w-16 mb-2" />
                    <Skeleton className="h-4 w-32" />
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Main Content Skeleton */}
            <Card>
              <CardHeader>
                <Skeleton className="h-7 w-40" />
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div
                      key={i}
                      className="flex items-center gap-4 p-3 border rounded-lg"
                    >
                      <Skeleton className="h-10 w-10 rounded-full" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-5 w-48" />
                        <Skeleton className="h-4 w-32" />
                      </div>
                      <Skeleton className="h-6 w-20 rounded-full" />
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-transparent">
        <div className="container mx-auto p-6 space-y-4">
          {/* Modern Admin Dashboard Header */}
          <div className="flex items-center space-x-4 mb-6">
            <div className="p-3 rounded-xl bg-gradient-to-r from-blue-500 to-purple-600 shadow-lg">
              <UserCog className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                Manage user
              </h1>
            </div>
          </div>

          {/* Container Modern untuk Laporan Terbaru dan Log Aktivitas Admin */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Recent Reports - Modern Design */}
            <Card className="bg-gradient-to-br from-white via-white to-blue-50/20 shadow-xl border-0 rounded-2xl overflow-hidden backdrop-blur-sm flex flex-col h-full group hover:shadow-2xl transition-all duration-300 hover:scale-[1.02]">
              <CardHeader className="bg-gradient-to-r from-blue-500/10 via-purple-500/10 to-indigo-500/10 backdrop-blur-sm border-b border-blue-100/50">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-slate-700 flex items-center gap-3 font-semibold">
                    <div className="p-2 rounded-xl bg-gradient-to-r from-blue-500 to-purple-600 shadow-lg">
                      <Flag className="w-5 h-5 text-white" />
                    </div>
                    Laporan Terbaru
                  </CardTitle>
                  <Link href="/admin/reports">
                    <Button
                      variant="outline"
                      size="sm"
                      className="border-blue-200 text-blue-600 hover:bg-gradient-to-r hover:from-blue-500 hover:to-purple-600 hover:text-white hover:border-transparent transition-all duration-300 shadow-sm rounded-xl"
                    >
                      Lihat Semua
                    </Button>
                  </Link>
                </div>
              </CardHeader>
              <CardContent className="flex-1 overflow-auto p-6">
                {recentReports.length === 0 ? (
                  <div className="flex items-center justify-center h-full w-full">
                    <div className="text-center py-8">
                      <div className="p-4 rounded-full bg-gradient-to-r from-blue-100 to-purple-100 w-20 h-20 mx-auto mb-4 flex items-center justify-center">
                        <Flag className="w-8 h-8 text-blue-500" />
                      </div>
                      <p className="text-gray-500 font-medium">
                        Tidak ada laporan terbaru
                      </p>
                      <p className="text-gray-400 text-sm mt-2">
                        Semua laporan telah ditangani
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {recentReports.map((report) => (
                      <div
                        key={report.id}
                        className="group/item bg-white/60 backdrop-blur-sm rounded-xl p-4 border border-white/50 shadow-sm hover:shadow-md hover:bg-white/80 transition-all duration-300 hover:scale-[1.02] hover:border-blue-200/50"
                      >
                        <div className="flex items-start justify-between mb-3">
                          <h4 className="font-semibold text-gray-800 line-clamp-1 group-hover/item:text-blue-600 transition-colors duration-200">
                            {report.title}
                          </h4>
                          <div className="ml-2 shrink-0">
                            {getStatusBadge(report.status)}
                          </div>
                        </div>

                        <div className="flex items-center gap-4 text-xs text-gray-600 mb-2">
                          <span className="bg-blue-100 text-blue-700 px-2 py-1 rounded-md font-medium">
                            {getReportTypeLabel(report.report_type)}
                          </span>
                          <span className="text-gray-500">
                            Pelapor:{" "}
                            <span className="font-medium text-gray-700">
                              {report.reporter.username}
                            </span>
                          </span>
                          {report.reported_user && (
                            <span className="text-gray-500">
                              Target:{" "}
                              <span className="font-medium text-red-600">
                                {report.reported_user.username}
                              </span>
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 text-xs text-gray-400">
                          <div className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            <span>
                              {new Date(report.created_at).toLocaleDateString(
                                "id-ID"
                              )}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Log Aktivitas Admin - Modern Design */}
            <Card className="bg-gradient-to-br from-white via-white to-emerald-50/20 shadow-xl border-0 rounded-2xl overflow-hidden backdrop-blur-sm flex flex-col h-full group hover:shadow-2xl transition-all duration-300 hover:scale-[1.02]">
              <CardHeader className="bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-green-500/10 backdrop-blur-sm border-b border-emerald-100/50">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-slate-700 flex items-center gap-3 font-semibold">
                    <div className="p-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 shadow-lg">
                      <Activity className="w-5 h-5 text-white" />
                    </div>
                    Aktivitas Admin
                  </CardTitle>
                  {/* Spacer untuk menyamakan tinggi header */}
                  <div className="h-9"></div>
                </div>
              </CardHeader>
              <CardContent className="p-6 flex-1 overflow-auto">
                {adminActions.length === 0 ? (
                  <div className="text-center py-8">
                    <div className="p-4 rounded-full bg-gradient-to-r from-emerald-100 to-teal-100 w-20 h-20 mx-auto mb-4 flex items-center justify-center">
                      <Activity className="w-8 h-8 text-emerald-500" />
                    </div>
                    <p className="text-gray-500 font-medium">
                      Belum ada aktivitas admin yang tercatat
                    </p>
                    <p className="text-gray-400 text-sm mt-2">
                      Semua tindakan admin akan muncul di sini
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {adminActions.map((action) => (
                      <div
                        key={action.id}
                        className="group/action bg-white/60 backdrop-blur-sm rounded-xl border border-white/50 shadow-sm hover:shadow-lg transition-all duration-300 hover:scale-[1.02] hover:bg-white/80 overflow-hidden"
                      >
                        <div className="p-4">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <div className="flex items-center gap-3 mb-3">
                                {(action.action_type === "user_block" ||
                                  action.action_type === "block") && (
                                  <Badge className="bg-gradient-to-r from-red-500 to-pink-600 text-white border-0 shadow-md hover:shadow-lg transition-shadow duration-200">
                                    <Ban className="w-3 h-3 mr-1" />
                                    BLOKIR
                                  </Badge>
                                )}
                                {(action.action_type === "user_unblock" ||
                                  action.action_type === "unblock") && (
                                  <Badge className="bg-gradient-to-r from-green-500 to-emerald-600 text-white border-0 shadow-md hover:shadow-lg transition-shadow duration-200">
                                    <Shield className="w-3 h-3 mr-1" />
                                    BUKA BLOKIR
                                  </Badge>
                                )}
                                {(action.action_type === "user_delete" ||
                                  action.action_type === "delete") && (
                                  <Badge className="bg-gradient-to-r from-red-600 to-red-700 text-white border-0 shadow-md hover:shadow-lg transition-shadow duration-200">
                                    <UserX className="w-3 h-3 mr-1" />
                                    HAPUS
                                  </Badge>
                                )}
                                {![
                                  "user_block",
                                  "block",
                                  "user_unblock",
                                  "unblock",
                                  "user_delete",
                                  "delete",
                                ].includes(action.action_type) && (
                                  <Badge className="bg-gradient-to-r from-gray-500 to-gray-600 text-white border-0 shadow-md hover:shadow-lg transition-shadow duration-200">
                                    {action.action_type.toUpperCase()}
                                  </Badge>
                                )}
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-semibold text-gray-800 group-hover/action:text-emerald-600 transition-colors duration-200">
                                    Terhadap:
                                  </span>
                                  <span className="text-sm font-bold text-gray-900 bg-gray-100 px-2 py-1 rounded-lg">
                                    {action.target_username}
                                  </span>
                                </div>
                              </div>

                              <div className="bg-gradient-to-r from-gray-50 to-gray-100/50 rounded-lg p-3 mb-3 border-l-4 border-emerald-500">
                                <p className="text-sm text-gray-700">
                                  <span className="font-semibold text-emerald-700">
                                    Alasan:
                                  </span>{" "}
                                  {action.reason}
                                </p>
                              </div>

                              <div className="flex items-center gap-4 text-xs text-gray-500">
                                <div className="flex items-center gap-2">
                                  <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
                                  <span>
                                    Admin:{" "}
                                    <span className="font-medium text-gray-700">
                                      {action.admin?.username || "Unknown"}
                                    </span>
                                  </span>
                                </div>
                                <span className="text-gray-400">•</span>
                                <div className="flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  <span>
                                    {new Date(action.created_at).toLocaleString(
                                      "id-ID"
                                    )}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Tabs untuk mengorganisir konten */}
          <Tabs defaultValue="users" className="space-y-6">
            <TabsList className="bg-gray-100/50 backdrop-blur-sm p-1 h-auto w-full md:w-auto rounded-xl border border-gray-200/50">
              <TabsTrigger
                value="users"
                className="rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:to-purple-600 data-[state=active]:!text-white data-[state=active]:shadow-lg text-gray-600 py-3 px-4 sm:px-6 font-semibold transition-all duration-300 text-xs sm:text-sm md:text-base flex-1 md:flex-none data-[state=active]:[&>svg]:text-white"
              >
                <Users className="w-4 h-4 mr-2" />
                Kelola Pengguna
              </TabsTrigger>
              <TabsTrigger
                value="quizzes"
                className="rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:to-purple-600 data-[state=active]:!text-white data-[state=active]:shadow-lg text-gray-600 py-3 px-4 sm:px-6 font-semibold transition-all duration-300 text-xs sm:text-sm md:text-base flex-1 md:flex-none data-[state=active]:[&>svg]:text-white"
              >
                <BookOpen className="w-4 h-4 mr-2" />
                Kelola Kuis
              </TabsTrigger>
            </TabsList>

            {/* Tab untuk Kelola Pengguna */}
            <TabsContent value="users" className="space-y-6">
              <Card className="bg-white shadow-lg">
                <CardContent className="p-6">
                  {/* Search dan Filter */}
                  <div className="flex flex-col sm:flex-row gap-4 mb-6">
                    <div className="relative flex-1 flex">
                      <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                        <Input
                          placeholder="Cari username atau email..."
                          value={searchInput}
                          onChange={(e) => setSearchInput(e.target.value)}
                          onKeyPress={handleSearchKeyPress}
                          className="pl-10 bg-white border-gray-300 focus:border-blue-500 focus:ring-blue-500/20 rounded-r-none border-r-0"
                        />
                      </div>
                      <Button
                        onClick={handleSearch}
                        className="bg-blue-600 hover:bg-blue-700 rounded-l-none border-l-0"
                      >
                        <Search className="h-4 w-4" />
                      </Button>
                    </div>
                    <Select
                      value={statusFilter}
                      onValueChange={setStatusFilter}
                    >
                      <SelectTrigger className="w-[180px] bg-white border-gray-300">
                        <Filter className="w-4 h-4 mr-2 text-gray-500" />
                        <SelectValue placeholder="Filter Status" />
                      </SelectTrigger>
                      <SelectContent className="bg-white border-gray-200">
                        <SelectItem value="all">Semua Status</SelectItem>
                        <SelectItem value="active">Aktif</SelectItem>
                        <SelectItem value="blocked">Diblokir</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Tabel Pengguna */}
                  <div className="rounded-lg border border-gray-200 overflow-hidden shadow-sm">
                    <Table>
                      <TableHeader className="bg-gray-50">
                        <TableRow className="border-gray-200">
                          <TableHead className="text-gray-700 font-semibold">
                            Username
                          </TableHead>
                          <TableHead className="text-gray-700 font-semibold">
                            Email
                          </TableHead>
                          <TableHead className="text-gray-700 font-semibold">
                            Role
                          </TableHead>
                          <TableHead className="text-gray-700 font-semibold">
                            Status
                          </TableHead>
                          <TableHead className="text-gray-700 font-semibold">
                            Tanggal Diblokir
                          </TableHead>
                          <TableHead className="text-gray-700 font-semibold">
                            Aksi
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {paginatedUsers.map((user) => (
                          <TableRow
                            key={user.id}
                            className="border-gray-200 hover:bg-gray-50 transition-colors"
                          >
                            <TableCell className="font-medium text-gray-800">
                              {user.username}
                            </TableCell>
                            <TableCell className="text-gray-600 text-sm">
                              {user.email}
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="capitalize">
                                {user.role || "user"}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {getUserStatusBadge(user.is_blocked)}
                            </TableCell>
                            <TableCell className="text-gray-600 text-sm">
                              {user.blocked_at
                                ? new Date(user.blocked_at).toLocaleDateString(
                                    "id-ID"
                                  )
                                : "-"}
                            </TableCell>
                            <TableCell>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    className="h-8 w-8 p-0 text-gray-500 hover:text-blue-600 hover:bg-blue-50"
                                  >
                                    <MoreHorizontal className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent
                                  align="end"
                                  className="bg-white border-gray-200"
                                >
                                  <DropdownMenuItem
                                    className="text-gray-600 hover:bg-gray-50"
                                    onClick={() =>
                                      router.push(`/profile/${user.username}`)
                                    }
                                  >
                                    <Eye className="mr-2 h-4 w-4" />
                                    Lihat Detail
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator className="bg-gray-200" />
                                  {!user.is_blocked ? (
                                    <DropdownMenuItem
                                      className="text-red-600 hover:bg-red-50"
                                      onClick={() =>
                                        handleAction(user, "block")
                                      }
                                    >
                                      <Ban className="mr-2 h-4 w-4" />
                                      Blokir Akun
                                    </DropdownMenuItem>
                                  ) : (
                                    <DropdownMenuItem
                                      className="text-green-600 hover:bg-green-50"
                                      onClick={() =>
                                        handleAction(user, "unblock")
                                      }
                                    >
                                      <Shield className="mr-2 h-4 w-4" />
                                      Buka Blokir
                                    </DropdownMenuItem>
                                  )}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>

                  {filteredUsers.length === 0 && (
                    <div className="text-center py-8">
                      <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                      <p className="text-gray-500">
                        Tidak ada pengguna yang sesuai dengan filter
                      </p>
                    </div>
                  )}

                  {/* Pagination */}
                  {sortedUsers.length > 0 && (
                    <div className="flex items-center justify-between px-4 py-4 border-t border-gray-200">
                      <div className="text-sm text-gray-600">
                        Menampilkan {startIndex + 1} -{" "}
                        {Math.min(endIndex, sortedUsers.length)} dari{" "}
                        {sortedUsers.length} pengguna
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setCurrentPage(Math.max(1, currentPage - 1))
                          }
                          disabled={currentPage === 1}
                          className="h-8"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <div className="flex items-center gap-1">
                          {(() => {
                            const pages = [];
                            const showEllipsisStart = currentPage > 3;
                            const showEllipsisEnd =
                              currentPage < totalPages - 2;

                            // Always show first page
                            pages.push(
                              <Button
                                key={1}
                                variant={
                                  currentPage === 1 ? "default" : "outline"
                                }
                                size="sm"
                                onClick={() => setCurrentPage(1)}
                                className={`h-8 w-8 ${
                                  currentPage === 1
                                    ? "bg-blue-600 text-white hover:bg-blue-700"
                                    : ""
                                }`}
                              >
                                1
                              </Button>
                            );

                            // Show ellipsis or page 2
                            if (showEllipsisStart) {
                              pages.push(
                                <span
                                  key="ellipsis-start"
                                  className="px-2 text-gray-500"
                                >
                                  ...
                                </span>
                              );
                            } else if (totalPages > 1 && totalPages !== 2) {
                              // Only show page 2 if not the last page
                              if (2 < totalPages) {
                                pages.push(
                                  <Button
                                    key={2}
                                    variant={
                                      currentPage === 2 ? "default" : "outline"
                                    }
                                    size="sm"
                                    onClick={() => setCurrentPage(2)}
                                    className={`h-8 w-8 ${
                                      currentPage === 2
                                        ? "bg-blue-600 text-white hover:bg-blue-700"
                                        : ""
                                    }`}
                                  >
                                    2
                                  </Button>
                                );
                              }
                            }

                            // Show current page and neighbors
                            const start = Math.max(3, currentPage - 1);
                            const end = Math.min(
                              totalPages - 2,
                              currentPage + 1
                            );
                            for (let i = start; i <= end; i++) {
                              pages.push(
                                <Button
                                  key={i}
                                  variant={
                                    currentPage === i ? "default" : "outline"
                                  }
                                  size="sm"
                                  onClick={() => setCurrentPage(i)}
                                  className={`h-8 w-8 ${
                                    currentPage === i
                                      ? "bg-blue-600 text-white hover:bg-blue-700"
                                      : ""
                                  }`}
                                >
                                  {i}
                                </Button>
                              );
                            }

                            // Show ellipsis or second-to-last page
                            if (showEllipsisEnd) {
                              pages.push(
                                <span
                                  key="ellipsis-end"
                                  className="px-2 text-gray-500"
                                >
                                  ...
                                </span>
                              );
                            } else if (totalPages > 2) {
                              // Only show second-to-last page if it's not already shown
                              const secondToLast = totalPages - 1;
                              if (secondToLast > end && secondToLast > 2) {
                                pages.push(
                                  <Button
                                    key={secondToLast}
                                    variant={
                                      currentPage === secondToLast
                                        ? "default"
                                        : "outline"
                                    }
                                    size="sm"
                                    onClick={() => setCurrentPage(secondToLast)}
                                    className={`h-8 w-8 ${
                                      currentPage === secondToLast
                                        ? "bg-blue-600 text-white hover:bg-blue-700"
                                        : ""
                                    }`}
                                  >
                                    {secondToLast}
                                  </Button>
                                );
                              }
                            }

                            // Always show last page if there's more than 1 page
                            if (totalPages > 1) {
                              pages.push(
                                <Button
                                  key={totalPages}
                                  variant={
                                    currentPage === totalPages
                                      ? "default"
                                      : "outline"
                                  }
                                  size="sm"
                                  onClick={() => setCurrentPage(totalPages)}
                                  className={`h-8 w-8 ${
                                    currentPage === totalPages
                                      ? "bg-blue-600 text-white hover:bg-blue-700"
                                      : ""
                                  }`}
                                >
                                  {totalPages}
                                </Button>
                              );
                            }

                            return pages;
                          })()}
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setCurrentPage(
                              Math.min(totalPages, currentPage + 1)
                            )
                          }
                          disabled={currentPage === totalPages}
                          className="h-8"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Tab untuk Kelola Kuis */}
            <TabsContent value="quizzes" className="space-y-6">
              <Card className="bg-white shadow-lg">
                <CardContent className="p-6">
                  {/* Quiz Filters */}
                  <div className="flex flex-col md:flex-row gap-4 mb-6">
                    <div className="flex-1">
                      <Input
                        placeholder="Cari kuis berdasarkan judul..."
                        value={quizSearchTerm}
                        onChange={(e) => setQuizSearchTerm(e.target.value)}
                        className="w-full"
                      />
                    </div>
                    <Select
                      value={quizCategoryFilter}
                      onValueChange={setQuizCategoryFilter}
                    >
                      <SelectTrigger className="w-full md:w-48">
                        <SelectValue placeholder="Kategori" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Semua Kategori</SelectItem>
                        <SelectItem value="general">Umum</SelectItem>
                        <SelectItem value="science">Sains</SelectItem>
                        <SelectItem value="math">Matematika</SelectItem>
                        <SelectItem value="history">Sejarah</SelectItem>
                        <SelectItem value="geography">Geografi</SelectItem>
                        <SelectItem value="language">Bahasa</SelectItem>
                        <SelectItem value="technology">Teknologi</SelectItem>
                        <SelectItem value="sports">Olahraga</SelectItem>
                        <SelectItem value="entertainment">Hiburan</SelectItem>
                        <SelectItem value="business">Bisnis</SelectItem>
                      </SelectContent>
                    </Select>
                    <Select
                      value={quizPublicFilter}
                      onValueChange={setQuizPublicFilter}
                    >
                      <SelectTrigger className="w-full md:w-48">
                        <SelectValue placeholder="Visibilitas" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Semua</SelectItem>
                        <SelectItem value="true">Publik</SelectItem>
                        <SelectItem value="false">Pribadi</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Quiz Table */}
                  <div className="rounded-lg border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Judul Kuis</TableHead>
                          <TableHead>Pembuat</TableHead>
                          <TableHead>Kategori</TableHead>
                          <TableHead>Visibilitas</TableHead>
                          <TableHead>Soal</TableHead>
                          <TableHead>Dibuat</TableHead>
                          <TableHead>Status Pembuat</TableHead>
                          <TableHead>Aksi</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {loadingQuizzes ? (
                          Array.from({ length: 5 }).map((_, i) => (
                            <TableRow key={i}>
                              <TableCell
                                colSpan={8}
                                className="text-center py-4"
                              >
                                <div className="animate-pulse flex space-x-4">
                                  <div className="rounded-full bg-gray-300 h-10 w-10"></div>
                                  <div className="flex-1 space-y-2 py-1">
                                    <div className="h-4 bg-gray-300 rounded w-3/4"></div>
                                    <div className="h-4 bg-gray-300 rounded w-1/2"></div>
                                  </div>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))
                        ) : quizzes.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={8} className="text-center py-8">
                              <div className="text-gray-500">
                                <BookOpen className="w-12 h-12 mx-auto mb-4 opacity-50" />
                                Tidak ada kuis ditemukan
                              </div>
                            </TableCell>
                          </TableRow>
                        ) : (
                          quizzes.map((quiz) => (
                            <TableRow key={quiz.id}>
                              <TableCell>
                                <div>
                                  <div className="font-medium">
                                    {quiz.title}
                                  </div>
                                  {quiz.description && (
                                    <div className="text-sm text-gray-500 truncate max-w-xs">
                                      {quiz.description}
                                    </div>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell>
                                <div>
                                  <div className="font-medium">
                                    {quiz.creator.username}
                                  </div>
                                  <div className="text-sm text-gray-500">
                                    {quiz.creator.email}
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell>
                                <Badge variant="outline" className="capitalize">
                                  {quiz.category}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <Badge
                                  variant={
                                    quiz.is_public ? "default" : "secondary"
                                  }
                                  className={
                                    quiz.is_public
                                      ? "bg-green-100 text-green-800"
                                      : "bg-gray-100 text-gray-800"
                                  }
                                >
                                  {quiz.is_public ? "Publik" : "Pribadi"}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <span className="font-semibold">
                                  {quiz.questions_count}
                                </span>
                              </TableCell>
                              <TableCell>
                                <span className="text-sm text-gray-500">
                                  {new Date(quiz.created_at).toLocaleDateString(
                                    "id-ID"
                                  )}
                                </span>
                              </TableCell>
                              <TableCell>
                                <div className="flex flex-col gap-1">
                                  {quiz.is_hidden ? (
                                    <Badge
                                      variant="destructive"
                                      className="text-xs"
                                    >
                                      Hidden
                                    </Badge>
                                  ) : (
                                    <Badge
                                      variant="outline"
                                      className="text-xs text-green-600"
                                    >
                                      Visible
                                    </Badge>
                                  )}
                                  {quiz.creator.is_blocked && (
                                    <Badge
                                      variant="secondary"
                                      className="text-xs bg-gray-200 text-gray-700"
                                    >
                                      Creator Blocked
                                    </Badge>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell>
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      className="h-8 w-8 p-0"
                                    >
                                      <MoreHorizontal className="h-4 w-4" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    <DropdownMenuLabel>Aksi</DropdownMenuLabel>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                      onClick={() =>
                                        navigator.clipboard.writeText(quiz.id)
                                      }
                                    >
                                      <Eye className="mr-2 h-4 w-4" />
                                      Copy Quiz ID
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                      className="text-red-600 hover:bg-red-50"
                                      onClick={() => handleDeleteQuiz(quiz)}
                                    >
                                      <Trash2 className="mr-2 h-4 w-4" />
                                      Hapus
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          {/* Dialog untuk Konfirmasi Aksi */}
          <Dialog
            open={!!selectedUser}
            onOpenChange={() => {
              setSelectedUser(null);
              setShowReasonError(false);
            }}
          >
            <DialogContent className="max-w-md gap-0">
              <DialogHeader>
                <DialogTitle className="flex items-center text-gray-900 bg-none bg-clip-text">
                  {actionType === "block" && (
                    <>
                      <Ban className="w-5 h-5 mr-3 text-red-600" />
                      Blokir Akun
                    </>
                  )}
                  {actionType === "unblock" && (
                    <>
                      <Shield className="w-5 h-5 mr-3 text-green-600" />
                      Buka Blokir Akun
                    </>
                  )}
                </DialogTitle>
                <DialogDescription>
                  {actionType === "block" && (
                    <div className="space-y-2">
                      <p>Blokir akun pengguna: <strong>{selectedUser?.username}</strong></p>
                      <p className="text-sm text-orange-600">
                        ⚠️ User yang diblokir tidak dapat mengakses website dan akan melihat pesan "Akun Anda telah diblokir".
                      </p>
                    </div>
                  )}
                  {actionType === "unblock" &&
                    `Buka blokir akun pengguna: ${selectedUser?.username}. User akan dapat mengakses website kembali.`}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="relative">
                  <Label htmlFor="reason" className="text-gray-700 font-medium">
                    Alasan Tindakan <span className="text-red-600">*</span>
                  </Label>
                  <Textarea
                    id="reason"
                    placeholder="Masukkan alasan untuk tindakan ini... (wajib diisi)"
                    value={reason}
                    onChange={(e) => {
                      setReason(e.target.value);
                      if (e.target.value.trim()) {
                        setShowReasonError(false);
                      }
                    }}
                    className={`bg-white border-gray-300 focus:border-red-500 focus:ring-red-500/20 mt-2 ${
                      showReasonError ? "border-red-500" : ""
                    }`}
                    required
                  />
                  {showReasonError && (
                    <div className="absolute -top-2 left-1/2 transform -translate-x-1/2 bg-red-600 text-white text-xs px-3 py-1 rounded shadow-lg z-10 animate-bounce">
                      Field harus diisi
                      <div className="absolute -bottom-1 left-1/2 transform -translate-x-1/2 w-2 h-2 bg-red-600 rotate-45"></div>
                    </div>
                  )}
                </div>
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setSelectedUser(null)}
                  className="border-gray-300 text-gray-600"
                >
                  Batal
                </Button>
                <Button
                  onClick={executeAction}
                  className={
                    actionType === "block"
                      ? "bg-red-600 hover:bg-red-700 text-white"
                      : "bg-green-600 hover:bg-green-700 text-white"
                  }
                >
                  {actionType === "block" && "Blokir"}
                  {actionType === "unblock" && "Buka Blokir"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </DashboardLayout>
  );
}

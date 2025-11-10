"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/lib/supabase";
import {
  Users,
  Shield,
  AlertTriangle,
  Trash2,
  Ban,
  MessageSquare,
  Search,
  Filter,
  MoreHorizontal,
  Eye,
  Skull,
  Zap,
  Terminal,
  Bug,
  Wifi,
  WifiOff,
  Flag,
  Calendar,
  TrendingUp,
  BarChart3,
  UserX,
  Activity,
  Download,
  FileText,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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

// Interface definitions
interface DashboardStats {
  pendingReports: number;
  totalReports: number;
  totalUsers: number;
  activeViolations: number;
  totalWarnings: number;
  bannedUsers: number;
}

interface UserProfile {
  id: string;
  username: string;
  email: string;
  status: "active" | "banned" | "warned" | "suspended";
  lastActive: string;
  warnings: number;
  threatLevel: "Low" | "Medium" | "High" | "Critical";
  joinDate: string;
  reportCount: number;
  violationHistory: ViolationRecord[];
}

interface ViolationRecord {
  id: string;
  type: string;
  reason: string;
  date: string;
  adminId: string;
  severity: "low" | "medium" | "high" | "critical";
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

interface AdminAction {
  id: string;
  adminId: string;
  targetUserId: string;
  action: "warn" | "ban" | "suspend" | "delete";
  reason: string;
  timestamp: string;
}

// Mock data for users - expanded with more realistic admin data
const users: UserProfile[] = [
  {
    id: "1",
    username: "ghost_hacker",
    email: "ghost@darkweb.com",
    status: "active",
    lastActive: "2024-01-20",
    warnings: 0,
    threatLevel: "Low",
    joinDate: "2024-01-15",
    reportCount: 0,
    violationHistory: [],
  },
  {
    id: "2",
    username: "virus_master",
    email: "virus@malware.net",
    status: "banned",
    lastActive: "2024-01-18",
    warnings: 3,
    threatLevel: "Critical",
    joinDate: "2024-01-10",
    reportCount: 5,
    violationHistory: [
      {
        id: "v1",
        type: "Harassment",
        reason: "Repeated toxic behavior in chat",
        date: "2024-01-18",
        adminId: "admin1",
        severity: "critical",
      },
    ],
  },
  {
    id: "3",
    username: "shadow_coder",
    email: "shadow@void.org",
    status: "warned",
    lastActive: "2024-01-21",
    warnings: 1,
    threatLevel: "High",
    joinDate: "2024-01-12",
    reportCount: 2,
    violationHistory: [
      {
        id: "v2",
        type: "Inappropriate Content",
        reason: "Posted inappropriate images",
        date: "2024-01-19",
        adminId: "admin1",
        severity: "medium",
      },
    ],
  },
  {
    id: "4",
    username: "phantom_dev",
    email: "phantom@abyss.io",
    status: "active",
    lastActive: "2024-01-21",
    warnings: 0,
    threatLevel: "Low",
    joinDate: "2024-01-16",
    reportCount: 0,
    violationHistory: [],
  },
  {
    id: "5",
    username: "cyber_ninja",
    email: "ninja@cyber.com",
    status: "suspended",
    lastActive: "2024-01-19",
    warnings: 2,
    threatLevel: "Medium",
    joinDate: "2024-01-14",
    reportCount: 3,
    violationHistory: [],
  },
];

// Mock data for recent reports
const recentReports: RecentReport[] = [
  {
    id: "1",
    title: "Pelecehan dalam Chat Game",
    report_type: "harassment",
    status: "pending",
    created_at: "2024-01-21T10:30:00Z",
    reporter: { username: "user123" },
    reported_user: { username: "virus_master" },
  },
  {
    id: "2",
    title: "Konten Tidak Pantas Dibagikan",
    report_type: "inappropriate_content",
    status: "investigating",
    created_at: "2024-01-21T09:15:00Z",
    reporter: { username: "player456" },
    reported_user: { username: "shadow_coder" },
  },
  {
    id: "3",
    title: "Spam Berulang di Forum",
    report_type: "spam",
    status: "pending",
    created_at: "2024-01-21T08:45:00Z",
    reporter: { username: "moderator1" },
    reported_user: { username: "cyber_ninja" },
  },
  {
    id: "4",
    title: "Kecurangan dalam Game",
    report_type: "cheating",
    status: "resolved",
    created_at: "2024-01-20T15:20:00Z",
    reporter: { username: "player789" },
    reported_user: { username: "ghost_hacker" },
  },
];

// Mock data for incidents
const incidents = [
  {
    id: 1,
    username: "ghost_hacker",
    subject: "System Breach Detected",
    message:
      "Unauthorized access attempt detected from unknown IP. Multiple failed login attempts.",
    status: "critical",
    date: "2024-01-21",
    priority: "critical",
    category: "breach",
  },
  {
    id: 2,
    username: "virus_master",
    subject: "Malware Distribution",
    message: "User caught distributing malicious code through the platform.",
    status: "terminated",
    date: "2024-01-20",
    priority: "high",
    category: "malware",
  },
  {
    id: 3,
    username: "phantom_dev",
    subject: "Suspicious Activity",
    message:
      "Unusual network traffic patterns detected from this user's session.",
    status: "investigating",
    date: "2024-01-19",
    priority: "medium",
    category: "suspicious",
  },
];

// Mock dashboard statistics
const mockStats: DashboardStats = {
  pendingReports: recentReports.filter((r) => r.status === "pending").length,
  totalReports: recentReports.length,
  totalUsers: users.length,
  activeViolations: users.filter(
    (u) => u.status === "banned" || u.status === "suspended"
  ).length,
  totalWarnings: users.reduce((sum, user) => sum + user.warnings, 0),
  bannedUsers: users.filter((u) => u.status === "banned").length,
};

export default function AdminDashboard() {
  const { user } = useAuth();
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [actionType, setActionType] = useState<
    "warn" | "ban" | "suspend" | "delete" | ""
  >("");
  const [reason, setReason] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [threatFilter, setThreatFilter] = useState("all");
  const [stats, setStats] = useState<DashboardStats>(mockStats);
  const [reports, setReports] = useState<RecentReport[]>(recentReports);
  const [loading, setLoading] = useState(true);
  const [actionHistory, setActionHistory] = useState<AdminAction[]>([]);

  // Check if user is admin
  useEffect(() => {
    if (user) {
      checkAdminAccess();
    }
  }, [user]);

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

    // Simulate loading time
    setTimeout(() => {
      setLoading(false);
    }, 1000);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return (
          <Badge className="bg-green-50 text-green-700 border-green-200 hover:bg-green-100">
            <Wifi className="w-3 h-3 mr-1" />
            AKTIF
          </Badge>
        );
      case "banned":
        return (
          <Badge className="bg-red-50 text-red-700 border-red-200 hover:bg-red-100">
            <Skull className="w-3 h-3 mr-1" />
            DIBLOKIR
          </Badge>
        );
      case "warned":
        return (
          <Badge className="bg-yellow-50 text-yellow-700 border-yellow-200 hover:bg-yellow-100">
            <AlertTriangle className="w-3 h-3 mr-1" />
            PERINGATAN
          </Badge>
        );
      case "suspended":
        return (
          <Badge className="bg-orange-50 text-orange-700 border-orange-200 hover:bg-orange-100">
            <UserX className="w-3 h-3 mr-1" />
            DITANGGUHKAN
          </Badge>
        );
      default:
        return (
          <Badge className="bg-gray-50 text-gray-700 border-gray-200">
            TIDAK DIKETAHUI
          </Badge>
        );
    }
  };

  const getReportStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return (
          <Badge className="bg-yellow-100 text-yellow-800">Menunggu</Badge>
        );
      case "investigating":
        return (
          <Badge className="bg-blue-100 text-blue-800">Sedang Ditinjau</Badge>
        );
      case "resolved":
        return <Badge className="bg-green-100 text-green-800">Selesai</Badge>;
      case "dismissed":
        return <Badge className="bg-gray-100 text-gray-800">Ditolak</Badge>;
      default:
        return <Badge className="bg-gray-100 text-gray-800">{status}</Badge>;
    }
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

  const getThreatBadge = (threat: string) => {
    switch (threat) {
      case "Low":
        return (
          <Badge className="bg-blue-50 text-blue-700 border-blue-200">
            <Shield className="w-3 h-3 mr-1" />
            RENDAH
          </Badge>
        );
      case "Medium":
        return (
          <Badge className="bg-yellow-50 text-yellow-700 border-yellow-200">
            <AlertTriangle className="w-3 h-3 mr-1" />
            SEDANG
          </Badge>
        );
      case "High":
        return (
          <Badge className="bg-orange-50 text-orange-700 border-orange-200">
            <Bug className="w-3 h-3 mr-1" />
            TINGGI
          </Badge>
        );
      case "Critical":
        return (
          <Badge className="bg-red-50 text-red-700 border-red-200">
            <Skull className="w-3 h-3 mr-1" />
            KRITIS
          </Badge>
        );
      default:
        return (
          <Badge className="bg-gray-50 text-gray-700 border-gray-200">
            TIDAK DIKETAHUI
          </Badge>
        );
    }
  };

  const getIncidentStatusBadge = (status: string) => {
    switch (status) {
      case "critical":
        return (
          <Badge className="bg-red-50 text-red-700 border-red-200 animate-pulse">
            <AlertTriangle className="w-3 h-3 mr-1" />
            KRITIS
          </Badge>
        );
      case "investigating":
        return (
          <Badge className="bg-yellow-50 text-yellow-700 border-yellow-200">
            <Eye className="w-3 h-3 mr-1" />
            SEDANG DISELIDIKI
          </Badge>
        );
      case "terminated":
        return (
          <Badge className="bg-gray-50 text-gray-700 border-gray-200">
            <Skull className="w-3 h-3 mr-1" />
            DIHENTIKAN
          </Badge>
        );
      default:
        return (
          <Badge className="bg-gray-50 text-gray-700 border-gray-200">
            TIDAK DIKETAHUI
          </Badge>
        );
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case "critical":
        return (
          <Badge className="bg-red-50 text-red-700 border-red-200">
            KRITIS
          </Badge>
        );
      case "high":
        return (
          <Badge className="bg-orange-50 text-orange-700 border-orange-200">
            TINGGI
          </Badge>
        );
      case "medium":
        return (
          <Badge className="bg-yellow-50 text-yellow-700 border-yellow-200">
            SEDANG
          </Badge>
        );
      default:
        return (
          <Badge className="bg-gray-50 text-gray-700 border-gray-200">
            RENDAH
          </Badge>
        );
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case "breach":
        return <Shield className="w-4 h-4 text-red-600" />;
      case "malware":
        return <Bug className="w-4 h-4 text-orange-600" />;
      case "suspicious":
        return <Eye className="w-4 h-4 text-yellow-600" />;
      default:
        return <AlertTriangle className="w-4 h-4 text-gray-600" />;
    }
  };

  const handleAction = (
    user: UserProfile,
    action: "warn" | "ban" | "suspend" | "delete"
  ) => {
    setSelectedUser(user);
    setActionType(action);
  };

  const executeAction = () => {
    if (!selectedUser || !actionType) return;

    // Create admin action record
    const newAction: AdminAction = {
      id: Date.now().toString(),
      adminId: user?.id || "admin",
      targetUserId: selectedUser.id,
      action: actionType,
      reason: reason,
      timestamp: new Date().toISOString(),
    };

    // Update user status based on action
    const updatedUsers = users.map((u) => {
      if (u.id === selectedUser.id) {
        switch (actionType) {
          case "warn":
            return {
              ...u,
              warnings: u.warnings + 1,
              status: "warned" as const,
            };
          case "ban":
            return { ...u, status: "banned" as const };
          case "suspend":
            return { ...u, status: "suspended" as const };
          case "delete":
            // User would be removed from list in real implementation
            return { ...u, status: "banned" as const };
          default:
            return u;
        }
      }
      return u;
    });

    // Add to action history
    setActionHistory((prev) => [newAction, ...prev]);

    // Update stats
    setStats((prev) => ({
      ...prev,
      totalWarnings: updatedUsers.reduce((sum, user) => sum + user.warnings, 0),
      bannedUsers: updatedUsers.filter((u) => u.status === "banned").length,
      activeViolations: updatedUsers.filter(
        (u) => u.status === "banned" || u.status === "suspended"
      ).length,
    }));


    setSelectedUser(null);
    setActionType("");
    setReason("");
  };

  const filteredUsers = users.filter((user) => {
    const matchesSearch =
      user.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus =
      statusFilter === "all" || user.status === statusFilter;
    const matchesThreat =
      threatFilter === "all" || user.threatLevel === threatFilter;
    return matchesSearch && matchesStatus && matchesThreat;
  });

  const exportData = () => {
    const data = {
      stats,
      users: filteredUsers,
      reports,
      actionHistory,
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

  // Show skeleton while loading
  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="container mx-auto p-6">
          {/* Header Skeleton */}
          <div className="mb-8 space-y-2">
            <Skeleton className="h-10 w-80" />
            <Skeleton className="h-5 w-96" />
          </div>

          {/* Stats Grid Skeleton */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i}>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <Skeleton className="h-5 w-32" />
                  <Skeleton className="h-6 w-6 rounded" />
                </CardHeader>
                <CardContent>
                  <Skeleton className="h-10 w-20 mb-2" />
                  <Skeleton className="h-4 w-40" />
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Main Content Skeleton */}
          <Card>
            <CardHeader>
              <Skeleton className="h-7 w-48" />
              <Skeleton className="h-4 w-64" />
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="flex items-center gap-4 p-4 border rounded-lg">
                    <Skeleton className="h-12 w-12 rounded-full" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-5 w-56" />
                      <Skeleton className="h-4 w-40" />
                    </div>
                    <Skeleton className="h-8 w-24 rounded-full" />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Subtle grid background */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#f9f9f908_1px,transparent_1px),linear-gradient(to_bottom,#f9f9f908_1px,transparent_1px)] bg-[size:20px_20px]"></div>

      <div className="relative container mx-auto p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-200 pb-6">
          <div className="flex items-center space-x-4">
            <div className="p-3 bg-red-100 border border-red-200 rounded-lg shadow-sm">
              <Terminal className="w-8 h-8 text-red-600" />
            </div>
            <div>
              <h1 className="text-4xl font-bold text-red-600 font-mono tracking-wider">
                DARKNET ADMIN
              </h1>
              <p className="text-gray-600 mt-1 font-mono text-sm">
                System Monitoring & Threat Management
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <Badge className="bg-red-100 text-red-700 border-red-200 px-4 py-2 font-mono">
              <Zap className="w-4 h-4 mr-2" />
              LIVE MONITORING
            </Badge>
            <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse shadow-lg shadow-red-500/50"></div>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <Card className="bg-white border border-gray-200 shadow-lg hover:shadow-xl transition-all duration-300">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-semibold text-gray-700 font-mono">
                TOTAL ENTITIES
              </CardTitle>
              <div className="p-2 bg-blue-100 border border-blue-200 rounded-lg">
                <Users className="h-4 w-4 text-blue-600" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-blue-600 font-mono">
                {users.length}
              </div>
              <p className="text-xs text-gray-500 font-mono">
                REGISTERED ENTITIES
              </p>
            </CardContent>
          </Card>

          <Card className="bg-white border border-gray-200 shadow-lg hover:shadow-xl transition-all duration-300">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-semibold text-gray-700 font-mono">
                ACTIVE THREATS
              </CardTitle>
              <div className="p-2 bg-green-100 border border-green-200 rounded-lg">
                <Wifi className="h-4 w-4 text-green-600" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-green-600 font-mono">
                {users.filter((u) => u.status === "active").length}
              </div>
              <p className="text-xs text-gray-500 font-mono">ONLINE ENTITIES</p>
            </CardContent>
          </Card>

          <Card className="bg-white border border-gray-200 shadow-lg hover:shadow-xl transition-all duration-300">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-semibold text-gray-700 font-mono">
                TERMINATED
              </CardTitle>
              <div className="p-2 bg-red-100 border border-red-200 rounded-lg">
                <Skull className="h-4 w-4 text-red-600" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-red-600 font-mono">
                {users.filter((u) => u.status === "banned").length}
              </div>
              <p className="text-xs text-gray-500 font-mono">
                ELIMINATED THREATS
              </p>
            </CardContent>
          </Card>

          <Card className="bg-white border border-gray-200 shadow-lg hover:shadow-xl transition-all duration-300">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-semibold text-gray-700 font-mono">
                INCIDENTS
              </CardTitle>
              <div className="p-2 bg-purple-100 border border-purple-200 rounded-lg">
                <Bug className="h-4 w-4 text-purple-600" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-purple-600 font-mono">
                {incidents.length}
              </div>
              <p className="text-xs text-gray-500 font-mono">
                SECURITY BREACHES
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Main Content */}
        <Tabs defaultValue="users" className="space-y-6">
          <TabsList className="bg-white border border-gray-200 p-1 h-12 shadow-sm">
            <TabsTrigger
              value="users"
              className="data-[state=active]:bg-red-100 data-[state=active]:text-red-700 data-[state=active]:border data-[state=active]:border-red-200 px-6 py-2 font-mono font-semibold"
            >
              <Users className="w-4 h-4 mr-2" />
              ENTITY CONTROL
            </TabsTrigger>
            <TabsTrigger
              value="incidents"
              className="data-[state=active]:bg-purple-100 data-[state=active]:text-purple-700 data-[state=active]:border data-[state=active]:border-purple-200 px-6 py-2 font-mono font-semibold"
            >
              <Bug className="w-4 h-4 mr-2" />
              INCIDENT REPORTS
            </TabsTrigger>
          </TabsList>

          <TabsContent value="users" className="space-y-6">
            <Card className="bg-white border border-gray-200 shadow-lg">
              <CardHeader className="bg-gradient-to-r from-red-50 to-gray-50 border-b border-gray-200">
                <CardTitle className="text-red-600 flex items-center font-mono">
                  <Terminal className="w-5 h-5 mr-2" />
                  ENTITY MANAGEMENT SYSTEM
                </CardTitle>
                <CardDescription className="text-gray-600 font-mono text-sm">
                  Monitor, control, and eliminate threats in the system
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                {/* Search and Filter */}
                <div className="flex flex-col sm:flex-row gap-4 mb-6">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                    <Input
                      placeholder="Search entities..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-10 bg-white border-gray-300 focus:border-red-500 focus:ring-red-500/20 text-gray-700 font-mono"
                    />
                  </div>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-[180px] bg-white border-gray-300 text-gray-700 font-mono">
                      <Filter className="w-4 h-4 mr-2 text-gray-500" />
                      <SelectValue placeholder="Filter Status" />
                    </SelectTrigger>
                    <SelectContent className="bg-white border-gray-200 text-gray-700">
                      <SelectItem value="all">ALL STATUS</SelectItem>
                      <SelectItem value="active">ONLINE</SelectItem>
                      <SelectItem value="warned">WARNING</SelectItem>
                      <SelectItem value="banned">TERMINATED</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Users Table */}
                <div className="rounded-lg border border-gray-200 overflow-hidden shadow-sm">
                  <Table>
                    <TableHeader className="bg-gray-50">
                      <TableRow className="border-gray-200">
                        <TableHead className="text-gray-700 font-semibold font-mono">
                          ENTITY ID
                        </TableHead>
                        <TableHead className="text-gray-700 font-semibold font-mono">
                          EMAIL
                        </TableHead>
                        <TableHead className="text-gray-700 font-semibold font-mono">
                          STATUS
                        </TableHead>
                        <TableHead className="text-gray-700 font-semibold font-mono">
                          THREAT LEVEL
                        </TableHead>
                        <TableHead className="text-gray-700 font-semibold font-mono">
                          WARNINGS
                        </TableHead>
                        <TableHead className="text-gray-700 font-semibold font-mono">
                          LAST SEEN
                        </TableHead>
                        <TableHead className="text-gray-700 font-semibold font-mono">
                          ACTIONS
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredUsers.map((user) => (
                        <TableRow
                          key={user.id}
                          className="border-gray-200 hover:bg-gray-50 transition-colors"
                        >
                          <TableCell className="font-semibold text-gray-800 font-mono">
                            {user.username}
                          </TableCell>
                          <TableCell className="text-gray-600 font-mono text-sm">
                            {user.email}
                          </TableCell>
                          <TableCell>{getStatusBadge(user.status)}</TableCell>
                          <TableCell>
                            {getThreatBadge(user.threatLevel)}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                user.warnings > 0 ? "destructive" : "secondary"
                              }
                              className="font-mono"
                            >
                              {user.warnings}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-gray-600 font-mono text-sm">
                            {user.lastActive}
                          </TableCell>
                          <TableCell>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  className="h-8 w-8 p-0 text-gray-500 hover:text-red-600 hover:bg-red-50"
                                >
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent
                                align="end"
                                className="bg-white border-gray-200"
                              >
                                <DropdownMenuLabel className="text-gray-700 font-mono">
                                  ACTIONS
                                </DropdownMenuLabel>
                                <DropdownMenuItem
                                  className="text-gray-600 hover:bg-gray-50 font-mono"
                                  onClick={() =>
                                    console.log("View user", user.username)
                                  }
                                >
                                  <Eye className="mr-2 h-4 w-4" />
                                  INSPECT
                                </DropdownMenuItem>
                                <DropdownMenuSeparator className="bg-gray-200" />
                                <DropdownMenuItem
                                  className="text-yellow-600 hover:bg-yellow-50 font-mono"
                                  onClick={() => handleAction(user, "warn")}
                                >
                                  <AlertTriangle className="mr-2 h-4 w-4" />
                                  ISSUE WARNING
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  className="text-orange-600 hover:bg-orange-50 font-mono"
                                  onClick={() => handleAction(user, "ban")}
                                >
                                  <WifiOff className="mr-2 h-4 w-4" />
                                  DISCONNECT
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  className="text-red-600 hover:bg-red-50 font-mono"
                                  onClick={() => handleAction(user, "delete")}
                                >
                                  <Skull className="mr-2 h-4 w-4" />
                                  TERMINATE
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="incidents" className="space-y-6">
            <Card className="bg-white border border-gray-200 shadow-lg">
              <CardHeader className="bg-gradient-to-r from-purple-50 to-gray-50 border-b border-gray-200">
                <CardTitle className="text-purple-600 flex items-center font-mono">
                  <Bug className="w-5 h-5 mr-2" />
                  SECURITY INCIDENT DATABASE
                </CardTitle>
                <CardDescription className="text-gray-600 font-mono text-sm">
                  Monitor and respond to security breaches and threats
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="space-y-4">
                  {incidents.map((incident) => (
                    <Card
                      key={incident.id}
                      className="bg-white border border-gray-200 hover:border-red-300 hover:shadow-md transition-all duration-200"
                    >
                      <CardHeader className="pb-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-3">
                            {getCategoryIcon(incident.category)}
                            <CardTitle className="text-lg text-red-600 font-mono">
                              {incident.subject}
                            </CardTitle>
                            {getPriorityBadge(incident.priority)}
                          </div>
                          {getIncidentStatusBadge(incident.status)}
                        </div>
                        <div className="flex items-center space-x-4 text-sm text-gray-500 font-mono">
                          <span className="font-medium">
                            ENTITY: {incident.username}
                          </span>
                          <span>•</span>
                          <span>{incident.date}</span>
                          <span>•</span>
                          <Badge
                            variant="outline"
                            className="text-xs font-mono"
                          >
                            {incident.category.toUpperCase()}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <p className="text-gray-700 mb-4 leading-relaxed font-mono text-sm">
                          {incident.message}
                        </p>
                        <div className="flex space-x-2">
                          <Button
                            size="sm"
                            className="bg-green-100 hover:bg-green-200 text-green-700 border border-green-200 font-mono"
                          >
                            <Shield className="w-4 h-4 mr-1" />
                            RESOLVE
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="border-gray-300 text-gray-600 hover:bg-gray-50 font-mono"
                          >
                            <Eye className="w-4 h-4 mr-1" />
                            INVESTIGATE
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="border-red-300 text-red-600 hover:bg-red-50 font-mono"
                          >
                            <Skull className="w-4 h-4 mr-1" />
                            ELIMINATE
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Action Dialog */}
        <Dialog
          open={!!selectedUser}
          onOpenChange={() => setSelectedUser(null)}
        >
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center text-gray-900 bg-none bg-clip-text font-mono">
                {actionType === "warn" && (
                  <>
                    <AlertTriangle className="w-5 h-5 mr-3 text-yellow-600" />
                    ISSUE WARNING
                  </>
                )}
                {actionType === "ban" && (
                  <>
                    <WifiOff className="w-5 h-5 mr-3 text-orange-600" />
                    DISCONNECT ENTITY
                  </>
                )}
                {actionType === "delete" && (
                  <>
                    <Skull className="w-5 h-5 mr-3 text-red-600" />
                    TERMINATE ENTITY
                  </>
                )}
              </DialogTitle>
              <DialogDescription className="font-mono">
                {actionType === "warn" &&
                  `Issue security warning to entity: ${selectedUser?.username}`}
                {actionType === "ban" &&
                  `Disconnect entity from system: ${selectedUser?.username}`}
                {actionType === "delete" &&
                  `Permanently terminate entity: ${selectedUser?.username}`}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label
                  htmlFor="reason"
                  className="text-gray-700 font-medium font-mono"
                >
                  TERMINATION REASON
                </Label>
                <Textarea
                  id="reason"
                  placeholder="Enter reason for this action..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="bg-white border-gray-300 focus:border-red-500 focus:ring-red-500/20 mt-2 text-gray-700 font-mono"
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setSelectedUser(null)}
                className="border-gray-300 text-gray-600 font-mono"
              >
                ABORT
              </Button>
              <Button
                onClick={executeAction}
                className={
                  actionType === "delete"
                    ? "bg-red-100 hover:bg-red-200 text-red-700 border border-red-200 font-mono"
                    : actionType === "ban"
                    ? "bg-orange-100 hover:bg-orange-200 text-orange-700 border border-orange-200 font-mono"
                    : "bg-yellow-100 hover:bg-yellow-200 text-yellow-700 border border-yellow-200 font-mono"
                }
              >
                {actionType === "warn" && "EXECUTE WARNING"}
                {actionType === "ban" && "DISCONNECT"}
                {actionType === "delete" && "TERMINATE"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

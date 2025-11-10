"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/lib/supabase";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import Image from "next/image";
import {
  Eye,
  CheckCircle,
  XCircle,
  Clock,
  Calendar,
  MessageSquare,
  AlertTriangle,
  Menu,
  X,
  User,
  Users,
  BarChart3,
  Bell,
  LogOut
} from "lucide-react";
import ReportForm from "@/components/user/report-form";

interface UserProfile {
  username: string;
  avatar_url: string | null;
  country?: string | null;
  phone?: string | null;
}

interface Report {
  id: string;
  reporter_id: string;
  reported_user_id?: string;
  reported_content_type: string;
  reported_content_id?: string;
  report_type: string;
  title: string;
  description: string;
  evidence_url?: string;
  status: string;
  admin_notes?: string;
  resolved_by?: string;
  resolved_at?: string;
  created_at: string;
  updated_at: string;
  reported_user?: {
    id: string;
    username: string;
    avatar_url?: string;
  };
  resolver?: {
    id: string;
    username: string;
  };
}

export default function UserReportsPage() {
  const { user, loading: authLoading, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [isNavOpen, setIsNavOpen] = useState(false);
  const [hasDataLoaded, setHasDataLoaded] = useState(false);
  const [showLogoutDialog, setShowLogoutDialog] = useState(false);
  const isInitialMount = useRef(true);

  const fetchUserProfile = useCallback(async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("username, avatar_url")
        .eq("auth_user_id", user.id)
        .single();

      if (error) {
        console.error("Error fetching profile:", error);
        return;
      }

      setUserProfile(data);
    } catch (error) {
      console.error("Error fetching profile:", error);
    }
  }, [user]);

  const fetchReports = useCallback(async () => {
    try {
      setLoading(true);
      const token = (await supabase.auth.getSession()).data.session
        ?.access_token;

      if (!token) {
        // Toast notification removed per request
        setLoading(false);
        return;
      }

      const response = await fetch("/api/reports/list", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (data.success) {
        setReports(data.reports);
        setHasDataLoaded(true);
      } else {
        // Toast notification removed per request
      }
    } catch (error) {
      console.error("Error fetching reports:", error);
      // Toast notification removed per request
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/auth/login");
      return;
    }

    if (user && !hasDataLoaded) {
      fetchUserProfile();
      fetchReports();
    }
  }, [
    user,
    authLoading,
    router,
    hasDataLoaded,
    fetchUserProfile,
    fetchReports,
  ]);

  // Handle visibility changes to prevent unnecessary re-renders
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible" && user && hasDataLoaded) {
        // Only refresh if data is stale (optional)
        // You can add timestamp check here if needed
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [user, hasDataLoaded]);

  // Persist state to prevent reset on tab switch
  useEffect(() => {
    if (reports.length > 0) {
      sessionStorage.setItem(
        "reports-data",
        JSON.stringify({
          reports,
          userProfile,
          timestamp: Date.now(),
        })
      );
    }
  }, [reports, userProfile]);

  // Restore state from session storage on mount
  useEffect(() => {
    if (isInitialMount.current && user) {
      const savedData = sessionStorage.getItem("reports-data");
      if (savedData) {
        try {
          const {
            reports: savedReports,
            userProfile: savedProfile,
            timestamp,
          } = JSON.parse(savedData);
          const isDataFresh = Date.now() - timestamp < 5 * 60 * 1000; // 5 minutes

          if (isDataFresh && savedReports?.length > 0) {
            setReports(savedReports);
            if (savedProfile) setUserProfile(savedProfile);
            setHasDataLoaded(true);
            setLoading(false);
          }
        } catch (error) {
          console.error("Error restoring saved data:", error);
        }
      }
      isInitialMount.current = false;
    }
  }, [user]);

  const displayName =
    userProfile?.username || user?.email?.split("@")[0] || "User";

  const getStatusBadge = (status: string) => {
    const variants = {
      pending:
        "bg-gradient-to-r from-yellow-100 to-orange-100 text-yellow-800 border-yellow-200",
      investigating:
        "bg-gradient-to-r from-blue-100 to-cyan-100 text-blue-800 border-blue-200",
      resolved:
        "bg-gradient-to-r from-green-100 to-emerald-100 text-green-800 border-green-200",
      dismissed:
        "bg-gradient-to-r from-gray-100 to-slate-100 text-gray-800 border-gray-200",
    };

    const icons = {
      pending: <Clock className="w-3 h-3 mr-2" />,
      investigating: <Eye className="w-3 h-3 mr-2" />,
      resolved: <CheckCircle className="w-3 h-3 mr-2" />,
      dismissed: <XCircle className="w-3 h-3 mr-2" />,
    };

    return (
      <Badge
        className={`${
          variants[status as keyof typeof variants] ||
          "bg-gray-100 text-gray-800"
        } border font-medium px-3 py-1 rounded-full shadow-sm`}
      >
        {icons[status as keyof typeof icons]}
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

  const getContentTypeLabel = (type: string) => {
    const labels = {
      user: "Pengguna",
      quiz: "Kuis",
      game_session: "Sesi Permainan",
      message: "Pesan",
    };
    return labels[type as keyof typeof labels] || type;
  };

  if (authLoading || (loading && !hasDataLoaded)) {
    return (
      <div className="min-h-screen bg-white">
        {/* Skeleton Header */}
        <div className="fixed top-0 left-0 right-0 bg-white border-b border-gray-200 z-50">
          <div className="flex items-center justify-between p-4">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-gray-200 rounded-full animate-pulse" />
              <div className="h-5 w-32 bg-gray-200 rounded animate-pulse" />
            </div>
            <div className="w-8 h-8 bg-gray-200 rounded animate-pulse" />
          </div>
        </div>

        {/* Skeleton Main Content */}
        <div className="pt-20 p-4 space-y-6">
          {/* Skeleton Title */}
          <div className="flex items-center gap-2 mb-6">
            <div className="w-8 h-8 bg-gray-200 rounded animate-pulse" />
            <div className="h-8 w-48 bg-gray-200 rounded animate-pulse" />
          </div>

          {/* Skeleton Cards */}
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
                <div className="space-y-4">
                  {/* Header skeleton */}
                  <div className="flex items-start justify-between">
                    <div className="flex-1 space-y-3">
                      <div className="h-6 w-3/4 bg-gray-200 rounded animate-pulse" />
                      <div className="h-4 w-1/2 bg-gray-200 rounded animate-pulse" />
                    </div>
                    <div className="w-24 h-6 bg-gray-200 rounded-full animate-pulse" />
                  </div>
                  
                  {/* Content skeleton */}
                  <div className="space-y-2">
                    <div className="h-4 w-full bg-gray-200 rounded animate-pulse" />
                    <div className="h-4 w-5/6 bg-gray-200 rounded animate-pulse" />
                  </div>
                  
                  {/* Footer skeleton */}
                  <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 bg-gray-200 rounded-full animate-pulse" />
                      <div className="h-4 w-24 bg-gray-200 rounded animate-pulse" />
                    </div>
                    <div className="w-20 h-8 bg-gray-200 rounded animate-pulse" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Navigation links (same as DashboardLayout)
  const navigationLinks = [
    {
      title: "Dashboard",
      href: "/dashboard",
      icon: (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-5 w-5"
        >
          <rect x="3" y="3" width="7" height="7" />
          <rect x="14" y="3" width="7" height="7" />
          <rect x="14" y="14" width="7" height="7" />
          <rect x="3" y="14" width="7" height="7" />
        </svg>
      ),
    },
    {
      title: "Friends",
      href: "/dashboard/friends",
      icon: <Users className="h-5 w-5" />,
    },
    {
      title: "Group",
      href: "/groups",
      icon: (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-5 w-5"
        >
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      ),
    },
    {
      title: "Riwayat",
      href: "/dashboard/history",
      icon: <Clock className="h-5 w-5" />,
    },
    {
      title: "Evaluasi",
      href: "/dashboard/evaluation",
      icon: <BarChart3 className="h-5 w-5" />,
    },
    {
      title: "Notifikasi",
      href: "/dashboard/reports",
      icon: <Bell className="h-5 w-5" />,
    },
    {
      title: "Profile",
      href: "/dashboard/profile",
      icon: <User className="h-5 w-5" />,
    },
  ];

  return (
    <div className="min-h-screen bg-white w-full">
      {/* Modern Header */}
      <header className="border-b border-gray-100 bg-white/95 backdrop-blur-lg fixed top-0 left-0 right-0 z-50 w-full">
        <div className="px-3 py-2">
          <div className="flex items-center justify-between">
            <Link href={"/"} className="ml-8 flex items-center h-10 w-auto">
              <Image
                src="/images/gameforsmartlogo.png"
                alt="GameForSmart Logo"
                width={128}
                height={128}
                className="w-full h-full object-contain"
              />
            </Link>

            <div className="flex items-center space-x-2">
              {/* Notification Bell */}
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3, delay: 0.25 }}
                className="relative"
              >
                <Button
                  variant="ghost"
                  size="icon"
                  className="relative text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-all duration-300"
                >
                  <Bell className="h-5 w-5" />
                </Button>
              </motion.div>

              {/* Profile Info (Desktop) */}
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3 }}
                className="hidden md:flex items-center space-x-2 bg-gradient-to-r from-blue-50 via-white to-purple-50 backdrop-blur-sm rounded-xl px-3 py-1 border border-gray-200 shadow-md"
              >
                <div className="h-9 w-9 rounded-full border-2 border-blue-300 shadow-md overflow-hidden flex items-center justify-center bg-gradient-to-br from-blue-50 to-purple-50">
                  {userProfile?.avatar_url ? (
                    <img
                      src={userProfile.avatar_url}
                      alt={displayName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className="w-5 h-5 text-blue-600" />
                  )}
                </div>
                <div className="text-sm">
                  <div className="font-semibold text-gray-900">
                    {displayName}
                  </div>
                </div>
              </motion.div>

              {/* Menu Button */}
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3, delay: 0.1 }}
              >
                <button
                  onClick={() => setIsNavOpen(true)}
                  aria-label="Open menu"
                  className="flex items-center justify-center text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-all duration-300 p-2 rounded-lg"
                >
                  <Menu className="h-5 w-5" />
                </button>
              </motion.div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="pt-16 w-full">
        <motion.div
          className="space-y-6 p-4"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <div className="w-full max-w-none">
            {/* Page Title */}
            <div className="mb-6 flex items-center gap-2">
              <Bell className="w-8 h-8 font-bold text-blue-500" />
              <h2 className="text-2xl font-bold text-blue-600">Notifikasi</h2>
            </div>

            {reports.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.2 }}
              >
                <Card className="bg-white border border-gray-100 shadow-lg rounded-2xl">
                  <CardContent className="flex flex-col items-center justify-center py-16">
                    <div className="w-20 h-20 bg-gradient-to-br from-blue-50 to-purple-50 rounded-2xl flex items-center justify-center mb-6">
                      <Bell className="h-10 w-10 text-gray-400" />
                    </div>
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">
                      Belum Ada Notifikasi
                    </h3>
                    <p className="text-gray-600 text-center max-w-md mb-6">
                      Anda belum pernah mengirimkan laporan. Jika Anda menemukan
                      pelanggaran atau masalah, jangan ragu untuk memberi tahu kami.
                    </p>
                  </CardContent>
                </Card>
              </motion.div>
            ) : (
              <div className="space-y-6">
                {reports.map((report, index) => (
                  <motion.div
                    key={report.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: index * 0.1 }}
                    whileHover={{ y: -2 }}
                  >
                    <Card className="bg-white hover:shadow-xl transition-all duration-300 border border-gray-100 shadow-lg rounded-2xl overflow-hidden group">
                      <CardContent className="p-6">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-3 mb-3">
                              <h3 className="font-bold text-xl text-gray-900 group-hover:text-blue-900 transition-colors">
                                {report.title}
                              </h3>
                              {getStatusBadge(report.status)}
                              <Badge
                                variant="outline"
                                className="bg-blue-50 text-blue-700 border-blue-200"
                              >
                                {getReportTypeLabel(report.report_type)}
                              </Badge>
                            </div>

                            <p className="text-gray-600 mb-4 line-clamp-2 text-lg">
                              {report.description}
                            </p>

                            <div className="flex items-center gap-6 text-sm text-gray-500">
                              <div className="flex items-center gap-2">
                                <AlertTriangle className="w-4 h-4 text-orange-500" />
                                <span className="font-medium">
                                  {getContentTypeLabel(
                                    report.reported_content_type
                                  )}
                                </span>
                              </div>
                              {report.reported_user && (
                                <div className="flex items-center gap-2">
                                  <span className="font-medium">
                                    Dilaporkan: {report.reported_user.username}
                                  </span>
                                </div>
                              )}
                              <div className="flex items-center gap-2">
                                <Calendar className="w-4 h-4 text-blue-500" />
                                <span className="font-medium">
                                  {new Date(
                                    report.created_at
                                  ).toLocaleDateString("id-ID")}
                                </span>
                              </div>
                            </div>

                            {report.status === "resolved" &&
                              report.resolved_at && (
                                <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                                  <div className="text-sm text-green-700 font-medium">
                                    ✅ Diselesaikan pada{" "}
                                    {new Date(
                                      report.resolved_at
                                    ).toLocaleDateString("id-ID")}
                                  </div>
                                </div>
                              )}
                          </div>

                          <Dialog>
                            <DialogTrigger asChild>
                              <Button
                                variant="outline"
                                className="border-blue-500 text-blue-500 hover:bg-blue-50 hover:text-blue-600 shadow-md hover:shadow-lg transition-all duration-300 rounded-xl"
                                onClick={() => setSelectedReport(report)}
                              >
                                <Eye className="w-4 h-4 mr-2" />
                                Detail
                              </Button>
                            </DialogTrigger>
                            <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto rounded-2xl">
                              <DialogHeader className="border-b border-gray-100 pb-4">
                                <DialogTitle className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                                  Detail Laporan
                                </DialogTitle>
                              </DialogHeader>

                              {selectedReport && (
                                <div className="space-y-6 pt-4">
                                  <div className="bg-gray-50 rounded-xl p-4">
                                    <Label className="font-semibold text-gray-900">
                                      Status
                                    </Label>
                                    <div className="mt-2">
                                      {getStatusBadge(selectedReport.status)}
                                    </div>
                                  </div>

                                  <div>
                                    <Label className="font-semibold text-gray-900">
                                      Judul
                                    </Label>
                                    <p className="mt-1 text-gray-700 font-medium">
                                      {selectedReport.title}
                                    </p>
                                  </div>

                                  <div>
                                    <Label className="font-semibold text-gray-900">
                                      Deskripsi
                                    </Label>
                                    <div className="mt-1 p-4 bg-gray-50 rounded-xl">
                                      <p className="whitespace-pre-wrap text-gray-700">
                                        {selectedReport.description}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="grid grid-cols-2 gap-4">
                                    <div className="bg-blue-50 rounded-xl p-4">
                                      <Label className="font-semibold text-blue-900">
                                        Jenis Laporan
                                      </Label>
                                      <p className="mt-1 text-blue-700 font-medium">
                                        {getReportTypeLabel(
                                          selectedReport.report_type
                                        )}
                                      </p>
                                    </div>
                                    <div className="bg-purple-50 rounded-xl p-4">
                                      <Label className="font-semibold text-purple-900">
                                        Jenis Konten
                                      </Label>
                                      <p className="mt-1 text-purple-700 font-medium">
                                        {getContentTypeLabel(
                                          selectedReport.reported_content_type
                                        )}
                                      </p>
                                    </div>
                                  </div>

                                  {selectedReport.reported_user && (
                                    <div className="bg-orange-50 rounded-xl p-4">
                                      <Label className="font-semibold text-orange-900">
                                        Yang Dilaporkan
                                      </Label>
                                      <p className="mt-1 text-orange-700 font-medium">
                                        {selectedReport.reported_user.username}
                                      </p>
                                    </div>
                                  )}

                                  {selectedReport.evidence_url && (
                                    <div>
                                      <Label className="font-semibold text-gray-900">
                                        Bukti
                                      </Label>
                                      <a
                                        href={selectedReport.evidence_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center mt-2 px-4 py-2 bg-blue-500 text-white rounded-xl hover:bg-blue-600 transition-colors font-medium"
                                      >
                                        <Eye className="w-4 h-4 mr-2" />
                                        Lihat Bukti
                                      </a>
                                    </div>
                                  )}

                                  <div className="grid grid-cols-2 gap-4">
                                    <div className="bg-gray-50 rounded-xl p-4">
                                      <Label className="font-semibold text-gray-900">
                                        Tanggal Dibuat
                                      </Label>
                                      <p className="mt-1 text-gray-700 font-medium">
                                        {new Date(
                                          selectedReport.created_at
                                        ).toLocaleString("id-ID")}
                                      </p>
                                    </div>
                                    {selectedReport.resolved_at && (
                                      <div className="bg-green-50 rounded-xl p-4">
                                        <Label className="font-semibold text-green-900">
                                          Tanggal Diselesaikan
                                        </Label>
                                        <p className="mt-1 text-green-700 font-medium">
                                          {new Date(
                                            selectedReport.resolved_at
                                          ).toLocaleString("id-ID")}
                                        </p>
                                      </div>
                                    )}
                                  </div>

                                  {selectedReport.admin_notes && (
                                    <div>
                                      <Label className="font-semibold text-gray-900">
                                        Tanggapan Tim
                                      </Label>
                                      <div className="bg-gradient-to-r from-blue-50 to-purple-50 border border-blue-200 rounded-xl p-4 mt-2">
                                        <p className="whitespace-pre-wrap text-blue-900 font-medium">
                                          {selectedReport.admin_notes}
                                        </p>
                                      </div>
                                    </div>
                                  )}

                                  {selectedReport.status === "pending" && (
                                    <div className="bg-gradient-to-r from-yellow-50 to-orange-50 border border-yellow-200 rounded-xl p-4">
                                      <div className="flex items-start gap-3">
                                        <Clock className="w-5 h-5 text-yellow-600 mt-0.5 flex-shrink-0" />
                                        <div className="text-sm text-yellow-800">
                                          <p className="font-bold mb-2">
                                            Laporan Sedang Diproses
                                          </p>
                                          <p>
                                            Tim kami akan meninjau laporan Anda
                                            dalam 1-3 hari kerja. Terima kasih
                                            atas kesabaran Anda.
                                          </p>
                                        </div>
                                      </div>
                                    </div>
                                  )}

                                  {selectedReport.status ===
                                    "investigating" && (
                                    <div className="bg-gradient-to-r from-blue-50 to-cyan-50 border border-blue-200 rounded-xl p-4">
                                      <div className="flex items-start gap-3">
                                        <Eye className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
                                        <div className="text-sm text-blue-800">
                                          <p className="font-bold mb-2">
                                            Sedang Dalam Penyelidikan
                                          </p>
                                          <p>
                                            Tim kami sedang meninjau laporan
                                            Anda secara detail. Kami akan
                                            memberikan update segera.
                                          </p>
                                        </div>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )}
                            </DialogContent>
                          </Dialog>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </motion.div>
      </div>

      {/* Side Navigation */}
      <AnimatePresence>
        {isNavOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-black"
              onClick={() => setIsNavOpen(false)}
            />

            {/* Side Navigation Panel */}
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="fixed top-0 right-0 bottom-0 z-50 w-full sm:w-80 md:w-96 bg-white shadow-2xl border-l border-gray-200 overflow-y-auto"
            >
              {/* Profile Header */}
              <div className="px-6 py-6 border-b border-gray-100">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="h-12 w-12 rounded-full border-2 border-blue-300 shadow-md overflow-hidden flex items-center justify-center bg-gradient-to-br from-blue-50 to-purple-50">
                      {userProfile?.avatar_url ? (
                        <img
                          src={userProfile.avatar_url}
                          alt={displayName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-6 h-6 text-blue-600" />
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="font-semibold text-gray-900">
                        {displayName}
                      </div>
                      <div className="text-sm text-gray-500">{user?.email}</div>
                    </div>
                  </div>
                  <button
                    onClick={() => setIsNavOpen(false)}
                    aria-label="Close menu"
                    className="flex items-center justify-center text-gray-600 hover:bg-gray-100 hover:text-gray-900 p-2 rounded-lg transition-colors"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Navigation Links */}
              <div className="px-4 py-6 space-y-1">
                {navigationLinks.map((link, index) => {
                  const isActive = pathname === link.href;
                  return (
                    <motion.div
                      key={link.href}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.2, delay: index * 0.05 }}
                    >
                      <Link
                        href={link.href}
                        onClick={() => setIsNavOpen(false)}
                        className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${
                          isActive
                            ? "bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-md"
                            : "text-black hover:bg-gray-100"
                        }`}
                      >
                        <div className="flex-shrink-0">{link.icon}</div>
                        <div className="flex-1">
                          <div className="font-medium">{link.title}</div>
                        </div>
                      </Link>
                    </motion.div>
                  );
                })}

                {/* Logout Button */}
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{
                    duration: 0.2,
                    delay: (navigationLinks.length + 1) * 0.05,
                  }}
                >
                  <button
                    onClick={() => {
                      setIsNavOpen(false);
                      setShowLogoutDialog(true);
                    }}
                    className="flex items-center gap-3 px-4 py-3 rounded-lg text-red-600 hover:bg-red-50 transition-colors w-full"
                  >
                    <div className="flex-shrink-0">
                      <LogOut className="h-5 w-5" />
                    </div>
                    <div className="flex-1 text-left">
                      <div className="font-medium">Logout</div>
                    </div>
                  </button>
                </motion.div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Logout Confirmation Dialog */}
      <AlertDialog open={showLogoutDialog} onOpenChange={setShowLogoutDialog}>
        <AlertDialogContent>
          <AlertDialogHeader className="border-b-0 mb-0 pb-0">
            <AlertDialogTitle className="flex items-center gap-2 text-red-600">
              <LogOut className="w-5 h-5" />
              Logout
            </AlertDialogTitle>
            <AlertDialogDescription>
              Apakah Anda yakin ingin keluar dari akun Anda?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="border-t-0 mt-0 pt-0 flex flex-row justify-end gap-2">
            <AlertDialogCancel className="mt-0">Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setShowLogoutDialog(false);
                signOut();
              }}
              className="bg-red-600 hover:bg-red-700"
            >
              Keluar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

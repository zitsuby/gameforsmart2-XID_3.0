"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Shield, Mail, AlertCircle, LogOut } from "lucide-react";
import { supabase } from "@/lib/supabase";

export default function BannedPage() {
  const router = useRouter();
  const [banInfo, setBanInfo] = useState<{
    blocked_at: string | null;
    username: string | null;
  }>({ blocked_at: null, username: null });

  useEffect(() => {
    const checkUserStatus = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("is_blocked, blocked_at, username")
          .eq("auth_user_id", user.id)
          .single();

        if (profile) {
          setBanInfo({
            blocked_at: profile.blocked_at,
            username: profile.username,
          });

          // If not blocked, redirect to dashboard
          if (!profile.is_blocked) {
            router.push("/dashboard");
          }
        }
      }
    };

    checkUserStatus();
  }, [router]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/");
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return "N/A";
    return new Date(dateString).toLocaleDateString("id-ID", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-red-50 via-orange-50 to-yellow-50 p-4">
      <div className="absolute inset-0 bg-grid-slate-100 [mask-image:linear-gradient(0deg,white,rgba(255,255,255,0.6))] bg-[size:40px_40px]"></div>
      
      <Card className="w-full max-w-2xl relative z-10 shadow-2xl border-0 bg-white/80 backdrop-blur-sm">
        <CardContent className="p-8 md:p-12">
          {/* Icon Header */}
          <div className="flex justify-center mb-6">
            <div className="relative">
              <div className="absolute inset-0 bg-red-500 rounded-full blur-2xl opacity-30 animate-pulse"></div>
              <div className="relative bg-gradient-to-br from-red-500 to-orange-600 p-6 rounded-full">
                <Shield className="w-16 h-16 text-white" strokeWidth={1.5} />
              </div>
            </div>
          </div>

          {/* Title */}
          <div className="text-center mb-8">
            <h1 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-red-600 to-orange-600 bg-clip-text text-transparent mb-3">
              Akun Anda Telah Diblokir
            </h1>
            <p className="text-gray-600 text-lg">
              Maaf, akses Anda ke platform ini telah dibatasi
            </p>
          </div>

          {/* Info Cards */}
          <div className="space-y-4 mb-8">
            {/* User Info */}
            {banInfo.username && (
              <div className="bg-gradient-to-r from-blue-50 to-cyan-50 p-4 rounded-lg border border-blue-200">
                <div className="flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="font-semibold text-blue-900 mb-1">Username</p>
                    <p className="text-blue-700">{banInfo.username}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Ban Date */}
            {banInfo.blocked_at && (
              <div className="bg-gradient-to-r from-red-50 to-orange-50 p-4 rounded-lg border border-red-200">
                <div className="flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="font-semibold text-red-900 mb-1">
                      Tanggal Diblokir
                    </p>
                    <p className="text-red-700">
                      {formatDate(banInfo.blocked_at)}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Reason Box */}
            <div className="bg-gradient-to-r from-gray-50 to-slate-50 p-5 rounded-lg border border-gray-200">
              <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-gray-600" />
                Alasan Pemblokiran
              </h3>
              <ul className="space-y-2 text-gray-700">
                <li className="flex items-start gap-2">
                  <span className="text-orange-500 font-bold mt-1">•</span>
                  <span>Pelanggaran terhadap ketentuan penggunaan platform</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-orange-500 font-bold mt-1">•</span>
                  <span>Aktivitas yang mencurigakan atau tidak pantas</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-orange-500 font-bold mt-1">•</span>
                  <span>Laporan dari pengguna lain</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Contact Support */}
          <div className="bg-gradient-to-r from-purple-50 to-pink-50 p-5 rounded-lg border border-purple-200 mb-6">
            <h3 className="font-semibold text-purple-900 mb-2 flex items-center gap-2">
              <Mail className="w-5 h-5" />
              Butuh Bantuan?
            </h3>
            <p className="text-purple-700 text-sm mb-3">
              Jika Anda merasa ini adalah kesalahan atau ingin mengajukan banding, 
              silakan hubungi tim support kami:
            </p>
            <a
              href="mailto:support@gameforsmart.com"
              className="inline-flex items-center gap-2 text-purple-600 hover:text-purple-800 font-medium text-sm hover:underline transition-colors"
            >
              <Mail className="w-4 h-4" />
              support@gameforsmart.com
            </a>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-3">
            <Button
              onClick={handleLogout}
              className="flex-1 bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-700 hover:to-orange-700 text-white font-semibold py-6 rounded-lg shadow-lg hover:shadow-xl transition-all"
            >
              <LogOut className="w-5 h-5 mr-2" />
              Keluar dari Akun
            </Button>
            <Button
              onClick={() => window.location.href = "mailto:support@gameforsmart.com"}
              variant="outline"
              className="flex-1 border-2 border-purple-300 text-purple-700 hover:bg-purple-50 font-semibold py-6 rounded-lg transition-all"
            >
              <Mail className="w-5 h-5 mr-2" />
              Hubungi Support
            </Button>
          </div>

          {/* Footer Note */}
          <div className="mt-8 pt-6 border-t border-gray-200">
            <p className="text-center text-sm text-gray-500">
              Keputusan pemblokiran ini dibuat oleh tim moderasi kami berdasarkan 
              pelanggaran yang terdeteksi terhadap syarat dan ketentuan layanan.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}



"use client";

import type React from "react";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/lib/supabase";
import {
  Eye,
  EyeOff,
  Mail,
  Lock,
  User,
  Gamepad2,
  ArrowLeft,
  Star,
  Trophy,
  Users,
  CheckCircle,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { PageWithLoading } from "@/components/ui/page-with-loading";
import Image from "next/image";
import BackButton from "@/components/back-button";

export default function Page() {
  return (
    <PageWithLoading
      animation="slideUp"
      loadingDuration={500}
      customLoadingMessage="Memuat halaman login..."
      customLoadingVariant="minimal"
    >
      <LoginPage />
    </PageWithLoading>
  );
}

function LoginPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    username: "",
  });
  const router = useRouter();
  const searchParams = useSearchParams();

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: formData.email,
        password: formData.password,
      });

      if (error) throw error;

      const redirectPath = searchParams.get("redirect");
      const gamePin = searchParams.get("pin");

      if (redirectPath && gamePin) {
        router.push(`${redirectPath}?pin=${gamePin}`);
      } else {
        router.push("/dashboard");
      }
    } catch (error: any) {
      console.error("Error signing in:", error);
      setError(
        error.message || "Gagal masuk. Periksa email dan password Anda."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const { data, error } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          data: {
            username: formData.username,
          },
        },
      });

      if (error) throw error;

      const tabsElement = document.querySelector(
        '[data-state="active"][role="tab"]'
      );
      if (tabsElement) {
        const signinTab = document.querySelector('[value="signin"]');
        if (signinTab instanceof HTMLElement) {
          signinTab.click();
        }
      }
    } catch (error: any) {
      console.error("Error signing up:", error);
      setError(error.message || "Gagal mendaftar. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError("");

    try {
      const redirectPath = searchParams.get("redirect");
      const gamePin = searchParams.get("pin");

      console.log("🔥 Login - redirectPath:", redirectPath);
      console.log("🔥 Login - gamePin:", gamePin);

      // Store redirect info in localStorage before OAuth redirect
      if (redirectPath && gamePin) {
        localStorage.setItem("oauth_redirect_path", redirectPath);
        localStorage.setItem("oauth_game_pin", gamePin);
      }

      const callbackUrl = `${window.location.origin}/auth/callback`;

      console.log("🔥 Login - callbackUrl:", callbackUrl);

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: callbackUrl,
        },
      });

      if (error) throw error;
    } catch (error: any) {
      console.error("Error signing in with Google:", error);
      setError(
        error.message || "Gagal masuk dengan Google. Silakan coba lagi."
      );
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 relative overflow-hidden">
      {/* Navigation */}
      <nav className="relative z-50 bg-white/90 backdrop-blur-lg border-b border-gray-200/50 shadow-sm">
        <div className="mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-start items-center h-16 gap-4">
            <BackButton onClick={() => router.back()} />
            <div className="flex items-center justify-center h-10 w-auto">
              <Image
                src="/images/gameforsmartlogo.png"
                alt="GameForSmart Logo"
                width={128}
                height={128}
                className="w-full h-full object-contain"
              />
            </div>
          </div>
        </div>
      </nav>

      {/* Enhanced 3D Background Images with Parallax Effect */}
      <div className="absolute inset-0 z-0 perspective-distant">
        {/* Space Quiz - Kanan Atas - Layer 1 */}
        <div className="absolute -top-5 -right-5 w-80 h-80 md:w-96 md:h-96 lg:w-[450px] lg:h-[450px] opacity-90 hover:opacity-100 transition-all duration-700 ease-out hover:scale-110 hover:-rotate-6 animate-float will-change-transform">
          <Image
            src="/images/spacequiz.png"
            alt="Space Quiz"
            fill
            className="object-contain filter drop-shadow-[0_35px_60px_rgba(59,130,246,0.6)] hover:drop-shadow-[0_45px_70px_rgba(59,130,246,0.8)]"
          />
        </div>

        {/* Quiz Rush - Kiri Atas - Layer 2 */}
        <div className="absolute top-10 -left-10 w-72 h-72 md:w-80 md:h-80 lg:w-96 lg:h-96 opacity-90 hover:opacity-100 transition-all duration-700 ease-out hover:scale-110 hover:rotate-6 animate-float-delayed will-change-transform">
          <Image
            src="/images/quizrush.png"
            alt="Quiz Rush"
            fill
            className="object-contain filter drop-shadow-[0_35px_60px_rgba(168,85,247,0.6)] hover:drop-shadow-[0_45px_70px_rgba(168,85,247,0.8)]"
          />
        </div>

        {/* Memory Quiz - Kiri Bawah - Layer 3 */}
        <div className="absolute -bottom-10 left-5 w-64 h-64 md:w-80 md:h-80 lg:w-[400px] lg:h-[400px] opacity-90 hover:opacity-100 transition-all duration-700 ease-out hover:scale-110 hover:rotate-12 animate-float-slow will-change-transform">
          <Image
            src="/images/memoryquiz.png"
            alt="Memory Quiz"
            fill
            className="object-contain filter drop-shadow-[0_35px_60px_rgba(236,72,153,0.6)] hover:drop-shadow-[0_45px_70px_rgba(236,72,153,0.8)]"
          />
        </div>

        {/* Crazy Race - Kanan Bawah - Layer 4 */}
        <div className="absolute -bottom-5 -right-10 w-72 h-72 md:w-88 md:h-88 lg:w-[420px] lg:h-[420px] opacity-90 hover:opacity-100 transition-all duration-700 ease-out hover:scale-110 hover:-rotate-12 animate-float-reverse will-change-transform">
          <Image
            src="/images/crazyrace.png"
            alt="Crazy Race"
            fill
            className="object-contain filter drop-shadow-[0_35px_60px_rgba(249,115,22,0.6)] hover:drop-shadow-[0_45px_70px_rgba(249,115,22,0.8)]"
          />
        </div>

        {/* Enhanced Gradient Orbs with Glow */}
        <div className="absolute top-1/4 left-1/4 w-[500px] h-[500px] bg-gradient-to-r from-blue-300/30 to-cyan-300/30 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute bottom-1/4 right-1/4 w-[550px] h-[550px] bg-gradient-to-r from-purple-300/30 to-pink-300/30 rounded-full blur-3xl animate-pulse animation-delay-1000"></div>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[450px] h-[450px] bg-gradient-to-r from-indigo-300/20 to-purple-300/20 rounded-full blur-3xl animate-pulse animation-delay-2000"></div>
      </div>

      {/* Modern Center Auth Form with Glass Morphism */}
      <div className="relative z-40 flex items-center justify-center min-h-[calc(100vh-64px)] p-4 md:p-6">
        <div className="w-full max-w-md transform transition-all duration-500 hover:scale-[1.02]">
          <Card className="shadow-[0_20px_80px_-15px_rgba(0,0,0,0.3)] border-2 border-white/60 bg-white/95 backdrop-blur-2xl rounded-3xl overflow-hidden">
            <CardHeader className="text-center space-y-4">
              <div className="mx-auto w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl flex items-center justify-center shadow-lg">
                <Gamepad2 className="w-8 h-8 text-white" />
              </div>
              <div>
                <CardTitle className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                  Selamat Datang!
                </CardTitle>
                <CardDescription className="text-gray-600 text-lg">
                  Mulai petualangan quiz kamu sekarang
                </CardDescription>
              </div>
            </CardHeader>

            <CardContent>
              <Tabs defaultValue="signin" className="space-y-6">
                <TabsContent value="signin" className="space-y-6">
                  <Button
                    onClick={handleGoogleSignIn}
                    variant="outline"
                    className="w-full h-12 border-2 border-gray-300 hover:border-gray-400 hover:bg-gray-50/50 bg-white rounded-xl font-semibold transition-all duration-300 shadow-sm hover:shadow-md"
                    disabled={loading}
                    type="button"
                  >
                    <svg className="w-5 h-5 mr-3" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      />
                    </svg>
                    <span className="text-gray-700">Masuk dengan Google</span>
                  </Button>

                  <div className="relative my-3">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t border-gray-300" />
                    </div>
                    <div className="relative flex justify-center text-sm">
                      <span className="bg-white px-4 text-gray-500 font-medium">
                        ATAU
                      </span>
                    </div>
                  </div>

                  <form onSubmit={handleSignIn} className="space-y-5">
                    <div className="space-y-2">
                      <Label
                        htmlFor="signin-email"
                        className="text-gray-700 font-medium"
                      >
                        Email
                      </Label>
                      <div className="relative">
                        <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                        <Input
                          id="signin-email"
                          name="email"
                          type="email"
                          placeholder="nama@email.com"
                          value={formData.email}
                          onChange={handleInputChange}
                          className="pl-12 h-12 border-2 border-gray-200 focus:border-blue-500 rounded-xl"
                          required
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label
                        htmlFor="signin-password"
                        className="text-gray-700 font-medium"
                      >
                        Password
                      </Label>
                      <div className="relative">
                        <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                        <Input
                          id="signin-password"
                          name="password"
                          type={showPassword ? "text" : "password"}
                          placeholder="Password"
                          value={formData.password}
                          onChange={handleInputChange}
                          className="pl-12 pr-12 h-12 border-2 border-gray-200 focus:border-blue-500 rounded-xl"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                        >
                          {showPassword ? (
                            <EyeOff className="h-5 w-5" />
                          ) : (
                            <Eye className="h-5 w-5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {error && (
                      <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                        <p className="text-red-600 text-sm text-center">
                          {error}
                        </p>
                      </div>
                    )}

                    <Button
                      type="submit"
                      className="w-full h-12 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white font-semibold rounded-xl shadow-lg hover:shadow-xl transition-all duration-300"
                      disabled={loading}
                    >
                      {loading ? "Memproses..." : "Masuk Sekarang"}
                    </Button>

                    <div className="mt-6 text-center">
                      <p className="text-sm text-gray-600">
                        Belum punya akun?{" "}
                        <Link
                          href={`/auth/register${
                            searchParams.get("redirect") &&
                            searchParams.get("pin")
                              ? `?redirect=${searchParams.get(
                                  "redirect"
                                )}&pin=${searchParams.get("pin")}`
                              : ""
                          }`}
                          className="text-purple-600 hover:underline font-medium"
                        >
                          Register di sini
                        </Link>
                      </p>
                    </div>

                    <div className="mt-8 text-center">
                      <div className="flex items-center justify-center space-x-6 text-sm text-gray-500">
                        <div className="flex items-center space-x-1">
                          <CheckCircle className="w-4 h-4 text-green-500" />
                          <span>Gratis Selamanya</span>
                        </div>
                        <div className="flex items-center space-x-1">
                          <CheckCircle className="w-4 h-4 text-green-500" />
                          <span>Tanpa Iklan</span>
                        </div>
                      </div>
                    </div>
                  </form>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

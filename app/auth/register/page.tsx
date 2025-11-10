"use client";

import type React from "react";

import { useState, useEffect, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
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
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/contexts/auth-context";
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
  Globe,
  Phone,
  Loader2,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// Import flag-icons CSS
import "flag-icons/css/flag-icons.min.css";

// Add debounce function for username validation
const useDebounce = (value: string, delay: number) => {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
};

// List of countries for the dropdown
const countries = [
  { value: "none", label: "Pilih Negara", code: "" },
  { value: "ID", label: "Indonesia", code: "id" },
  { value: "MY", label: "Malaysia", code: "my" },
  { value: "SG", label: "Singapura", code: "sg" },
  { value: "US", label: "Amerika Serikat", code: "us" },
  { value: "GB", label: "Inggris", code: "gb" },
  { value: "JP", label: "Jepang", code: "jp" },
  { value: "KR", label: "Korea Selatan", code: "kr" },
  { value: "CN", label: "China", code: "cn" },
  { value: "AU", label: "Australia", code: "au" },
  { value: "DE", label: "Jerman", code: "de" },
  { value: "FR", label: "Prancis", code: "fr" },
  { value: "IT", label: "Italia", code: "it" },
  { value: "ES", label: "Spanyol", code: "es" },
  { value: "NL", label: "Belanda", code: "nl" },
  { value: "BR", label: "Brasil", code: "br" },
  { value: "CA", label: "Kanada", code: "ca" },
  { value: "MX", label: "Meksiko", code: "mx" },
  { value: "AR", label: "Argentina", code: "ar" },
  { value: "IN", label: "India", code: "in" },
  { value: "RU", label: "Rusia", code: "ru" },
  { value: "ZA", label: "Afrika Selatan", code: "za" },
  { value: "NG", label: "Nigeria", code: "ng" },
  { value: "EG", label: "Mesir", code: "eg" },
  { value: "SA", label: "Arab Saudi", code: "sa" },
  { value: "AE", label: "Uni Emirat Arab", code: "ae" },
  { value: "TH", label: "Thailand", code: "th" },
  { value: "VN", label: "Vietnam", code: "vn" },
  { value: "PH", label: "Filipina", code: "ph" },
  { value: "NZ", label: "Selandia Baru", code: "nz" },
];

import { PageWithLoading } from "@/components/ui/page-with-loading";
import Image from "next/image";
import BackButton from "@/components/back-button";

export default function Page() {
  return (
    <PageWithLoading
      animation="slideUp"
      loadingDuration={500}
      customLoadingMessage="Memuat halaman registrasi..."
      customLoadingVariant="minimal"
    >
      <RegisterPage />
    </PageWithLoading>
  );
}

function RegisterPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [justRegistered, setJustRegistered] = useState(false);
  const [registrationSuccess, setRegistrationSuccess] = useState(false);
  const [usernameValidation, setUsernameValidation] = useState({
    isValid: true,
    isChecking: false,
    message: "",
  });
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    username: "",
    fullname: "",
    phone: "", // Tambahkan nomor telepon
    country: "none", // Tambahkan negara
  });
  const { signUp, user, loading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  // Redirect if already logged in (but not immediately after registration)
  useEffect(() => {
    if (!authLoading && user && !justRegistered) {
      // Only redirect existing users, not newly registered ones
      const redirectPath = searchParams.get("redirect");
      const gamePin = searchParams.get("pin");

      if (redirectPath && gamePin) {
        router.push(`${redirectPath}?pin=${gamePin}`);
      } else {
        router.push("/dashboard");
      }
    }
  }, [user, authLoading, router, searchParams, justRegistered]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSelectChange = (name: string, value: string) => {
    setFormData({
      ...formData,
      [name]: value,
    });
  };

  // Real-time username validation function
  const validateUsernameRealtime = useCallback(async (username: string) => {
    if (!username) {
      setUsernameValidation({ isValid: true, isChecking: false, message: "" });
      return;
    }

    // Basic format validation
    if (username.length > 0 && username.length < 3) {
      setUsernameValidation({
        isValid: false,
        isChecking: false,
        message: "Username must be at least 3 characters long",
      });
      return;
    }

    const usernameRegex = /^[a-zA-Z0-9_]+$/;
    if (username.length > 0 && !usernameRegex.test(username)) {
      setUsernameValidation({
        isValid: false,
        isChecking: false,
        message: "Username can only contain letters, numbers, and underscores",
      });
      return;
    }

    if (username.length >= 3) {
      setUsernameValidation({
        isValid: true,
        isChecking: true,
        message: "Checking availability...",
      });

      try {
        const { data: existingUsers, error } = await supabase
          .from("profiles")
          .select("id, username")
          .ilike("username", username);

        if (error) {
          console.error("Username check error:", error);
          // If table doesn't exist or there's a database error, assume username is available
          // This handles the case when database is empty or table is not yet created
          setUsernameValidation({
            isValid: true,
            isChecking: false,
            message: "Username is available",
          });
          return;
        }

        const usernameExists = existingUsers?.some(
          (profile) => profile.username.toLowerCase() === username.toLowerCase()
        );

        if (usernameExists) {
          setUsernameValidation({
            isValid: false,
            isChecking: false,
            message: "Username is already taken",
          });
        } else {
          setUsernameValidation({
            isValid: true,
            isChecking: false,
            message: "Username is available",
          });
        }
      } catch (err) {
        console.error("Username validation catch error:", err);
        // On any error, assume username is available
        setUsernameValidation({
          isValid: true,
          isChecking: false,
          message: "Username is available",
        });
      }
    } else {
      setUsernameValidation({ isValid: true, isChecking: false, message: "" });
    }
  }, []);

  // Debounced username for validation
  const debouncedUsername = useDebounce(formData.username, 500);

  // Effect to trigger username validation when debounced username changes
  useEffect(() => {
    if (debouncedUsername) {
      validateUsernameRealtime(debouncedUsername);
    }
  }, [debouncedUsername, validateUsernameRealtime]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      // Validate username before proceeding
      if (!usernameValidation.isValid || usernameValidation.isChecking) {
        setError("Please enter a valid and available username");
        setLoading(false);
        return;
      }

      // Check username format and availability one more time
      if (formData.username.length < 3) {
        setError("Username must be at least 3 characters long");
        setLoading(false);
        return;
      }

      const usernameRegex = /^[a-zA-Z0-9_]+$/;
      if (!usernameRegex.test(formData.username)) {
        setError("Username can only contain letters, numbers, and underscores");
        setLoading(false);
        return;
      }

      // Final check for username availability
      const { data: existingUsers, error: checkError } = await supabase
        .from("profiles")
        .select("id, username")
        .ilike("username", formData.username);

      if (checkError) {
        console.error("Username validation on submit error:", checkError);
        // If there's an error (e.g., table doesn't exist), proceed with registration
        // The error might be because this is the first user and table is empty
      } else {
        // Only check if query was successful
        const usernameExists = existingUsers?.some(
          (profile) =>
            profile.username.toLowerCase() === formData.username.toLowerCase()
        );

        if (usernameExists) {
          setError("Username is already taken");
          setLoading(false);
          return;
        }
      }

      // Set flag to prevent immediate redirect
      setJustRegistered(true);

      // Tambahkan phone dan country ke parameter signUp
      try {
        await signUp(
          formData.email,
          formData.password,
          formData.username,
          formData.fullname,
          formData.country === "none" ? null : formData.country,
          formData.phone || null
        );

        // Registration successful
        setRegistrationSuccess(true);

        // Check if we need to redirect to join with game PIN
        const redirectPath = searchParams.get("redirect");
        const gamePin = searchParams.get("pin");

        // Show success message for a moment, then redirect
        setTimeout(() => {
          setJustRegistered(false); // Allow redirect
          if (redirectPath && gamePin) {
            router.push(`${redirectPath}?pin=${gamePin}`);
          } else {
            router.push("/dashboard");
          }
        }, 2000); // 2 seconds delay
      } catch (signUpError: any) {
        console.error("SignUp error:", signUpError);
        // If profile creation fails, show specific error
        if (signUpError.message?.includes("profiles")) {
          setError(
            "Gagal membuat profil. Silakan coba lagi atau hubungi admin."
          );
        } else {
          setError(signUpError.message || "Terjadi kesalahan saat mendaftar");
        }
        setJustRegistered(false);
        setLoading(false);
        return;
      }
    } catch (error: any) {
      console.error("Registration error:", error);
      setError(error.message || "Terjadi kesalahan saat mendaftar");
      setJustRegistered(false); // Reset on error
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError("");

    try {
      // Prepare redirect URL with game PIN parameters if available
      const redirectPath = searchParams.get("redirect");
      const gamePin = searchParams.get("pin");

      // Store redirect info in localStorage before OAuth redirect
      if (redirectPath && gamePin) {
        localStorage.setItem("oauth_redirect_path", redirectPath);
        localStorage.setItem("oauth_game_pin", gamePin);
      }

      // Gunakan window.location.origin untuk semua environment, ini lebih reliable
      // karena akan otomatis menggunakan URL yang benar (localhost untuk dev, domain production untuk production)
      const callbackUrl = `${window.location.origin}/auth/callback`;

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

  // Show loading while checking auth state
  if (authLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center p-4">
        <div className="text-center text-blue-600">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p>Memuat...</p>
        </div>
      </div>
    );
  }

  // Show success message if user just registered
  if (user && registrationSuccess) {
    const redirectPath = searchParams.get("redirect");
    const gamePin = searchParams.get("pin");
    const isJoiningGame = redirectPath && gamePin;

    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 via-blue-50 to-indigo-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6 }}
          className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md border border-white/20 backdrop-blur-sm text-center"
        >
          <div className="mb-6">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg
                className="w-8 h-8 text-green-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 13l4 4L19 7"
                />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              Pendaftaran Berhasil!
            </h2>
            <p className="text-gray-600 mb-6">
              {isJoiningGame
                ? `Akun Anda telah berhasil dibuat. Anda akan diarahkan untuk bergabung dengan game...`
                : `Akun Anda telah berhasil dibuat. Selamat datang di GameForSmart!`}
            </p>
            {isJoiningGame && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
                <p className="text-blue-700 text-sm font-medium">
                  Game PIN:{" "}
                  <span className="text-lg font-bold tracking-wider">
                    {gamePin}
                  </span>
                </p>
              </div>
            )}
            <p className="text-sm text-gray-500">
              Mengarahkan otomatis dalam beberapa detik...
            </p>
          </div>
        </motion.div>
      </div>
    );
  }

  // Don't render register form if user is already logged in (existing user)
  if (user && !registrationSuccess) {
    return null;
  }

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
        <div className="w-full max-w-md my-auto transform transition-all duration-500 hover:scale-[1.02]">
          <Card className="shadow-[0_20px_80px_-15px_rgba(0,0,0,0.3)] border-2 border-white/60 bg-white/95 backdrop-blur-2xl rounded-3xl overflow-hidden">
            <CardHeader className="text-center space-y-4 pt-8">
              <div className="mx-auto w-20 h-20 bg-gradient-to-br from-blue-500 via-purple-600 to-pink-600 rounded-3xl flex items-center justify-center shadow-2xl transform hover:rotate-6 transition-transform duration-300">
                <Gamepad2 className="w-10 h-10 text-white" />
              </div>
              <div>
                <CardTitle className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                  Buat Akun Baru
                </CardTitle>
                <CardDescription className="text-gray-600 text-lg">
                  Bergabunglah dengan komunitas quiz kami
                </CardDescription>
              </div>
            </CardHeader>

            <CardContent>
              {/* Google Sign In Button - Moved to top */}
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

              {/* Divider */}
              <div className="relative my-6">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-gray-300" />
                </div>
                <div className="relative flex justify-center text-sm">
                  <span className="bg-white px-4 text-gray-500 font-medium">
                    ATAU
                  </span>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3.5">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="fullname"
                    className="text-gray-700 font-medium"
                  >
                    Nama Lengkap
                  </Label>
                  <div className="relative">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                    <Input
                      id="fullname"
                      name="fullname"
                      type="text"
                      placeholder="Nama lengkap anda"
                      value={formData.fullname}
                      onChange={handleInputChange}
                      className="pl-12 h-12 border-2 border-gray-200 focus:border-blue-500 rounded-xl"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="username"
                    className="text-gray-700 font-medium"
                  >
                    Username
                  </Label>
                  <div className="relative">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                    <Input
                      id="username"
                      name="username"
                      type="text"
                      placeholder="username_anda"
                      value={formData.username}
                      onChange={handleInputChange}
                      className={`pl-12 pr-10 h-12 border-2 rounded-xl ${
                        formData.username
                          ? usernameValidation.isValid
                            ? "border-green-500 focus:border-green-600"
                            : "border-red-500 focus:border-red-600"
                          : "border-gray-200 focus:border-blue-500"
                      }`}
                      required
                    />
                    {/* Validation indicator */}
                    {formData.username && (
                      <div className="absolute right-4 top-4 h-5 w-5 flex items-center justify-center">
                        {usernameValidation.isChecking ? (
                          <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
                        ) : usernameValidation.isValid ? (
                          <div className="h-4 w-4 rounded-full bg-green-500 flex items-center justify-center">
                            <svg
                              className="h-3 w-3 text-white"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M5 13l4 4L19 7"
                              />
                            </svg>
                          </div>
                        ) : (
                          <div className="h-4 w-4 rounded-full bg-red-500 flex items-center justify-center">
                            <svg
                              className="h-3 w-3 text-white"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M6 18L18 6M6 6l12 12"
                              />
                            </svg>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  {/* Validation message */}
                  {formData.username && usernameValidation.message && (
                    <p
                      className={`text-sm mt-1 ${
                        usernameValidation.isValid
                          ? "text-green-600"
                          : "text-red-600"
                      }`}
                    >
                      {usernameValidation.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="email" className="text-gray-700 font-medium">
                    Email
                  </Label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                    <Input
                      id="email"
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

                {/* Tambahkan nomor telepon */}
                <div className="space-y-1.5">
                  <Label htmlFor="phone" className="text-gray-700 font-medium">
                    Nomor Telepon{" "}
                    <span className="text-gray-400 text-sm">(Opsional)</span>
                  </Label>
                  <div className="relative">
                    <Phone className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                    <Input
                      id="phone"
                      name="phone"
                      type="tel"
                      placeholder="Nomor telepon anda"
                      value={formData.phone}
                      onChange={handleInputChange}
                      className="pl-12 h-12 border-2 border-gray-200 focus:border-blue-500 rounded-xl"
                    />
                  </div>
                </div>

                {/* Tambahkan dropdown negara */}
                <div className="space-y-1.5">
                  <Label
                    htmlFor="country"
                    className="text-gray-700 font-medium"
                  >
                    Negara
                  </Label>
                  <div className="relative">
                    <Globe className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400 z-10" />
                    <Select
                      value={formData.country}
                      onValueChange={(value) =>
                        handleSelectChange("country", value)
                      }
                    >
                      <SelectTrigger className="pl-12 h-11 border-2 border-gray-200 focus:border-blue-500 rounded-xl">
                        <SelectValue>
                          {formData.country && formData.country !== "none" ? (
                            <span className="flex items-center ml-1">
                              <span
                                className={`fi fi-${
                                  countries.find(
                                    (c) => c.value === formData.country
                                  )?.code
                                } mr-2`}
                              ></span>
                              {
                                countries.find(
                                  (c) => c.value === formData.country
                                )?.label
                              }
                            </span>
                          ) : (
                            <span className="ml-6">Pilih negara</span>
                          )}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {countries.map((country) => (
                          <SelectItem key={country.value} value={country.value}>
                            {country.code ? (
                              <span className="flex items-center">
                                <span
                                  className={`fi fi-${country.code} mr-2`}
                                ></span>
                                {country.label}
                              </span>
                            ) : (
                              <span>{country.label}</span>
                            )}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="password"
                    className="text-gray-700 font-medium"
                  >
                    Password
                  </Label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                    <Input
                      id="password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Minimal 6 karakter"
                      value={formData.password}
                      onChange={handleInputChange}
                      className="pl-12 pr-12 h-12 border-2 border-gray-200 focus:border-blue-500 rounded-xl"
                      required
                      minLength={6}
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
                    <p className="text-red-600 text-sm text-center">{error}</p>
                  </div>
                )}

                <Button
                  type="submit"
                  className="w-full h-12 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white font-semibold rounded-xl shadow-lg hover:shadow-xl transition-all duration-300"
                  disabled={
                    loading ||
                    !usernameValidation.isValid ||
                    usernameValidation.isChecking
                  }
                >
                  {loading ? "Memproses..." : "Daftar Sekarang"}
                </Button>

                <div className="mt-6 text-center">
                  <p className="text-sm text-gray-600">
                    Sudah punya akun?{" "}
                    <Link
                      href={`/auth/login${
                        searchParams.get("redirect") && searchParams.get("pin")
                          ? `?redirect=${searchParams.get(
                              "redirect"
                            )}&pin=${searchParams.get("pin")}`
                          : ""
                      }`}
                      className="text-purple-600 hover:underline font-medium"
                    >
                      Masuk di sini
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
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

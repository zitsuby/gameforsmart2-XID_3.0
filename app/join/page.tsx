"use client";

import type React from "react";

import { useState, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase";
import { Slack, Users, ArrowBigLeft, Camera, X } from "lucide-react";
import Link from "next/link";
import { PageWithLoading } from "@/components/ui/page-with-loading";
import { useI18n } from "@/hooks/use-i18n";
import Image from "next/image";
import { generateXID } from "@/lib/id-generator";
import BackButton from "@/components/back-button";
import jsQR from "jsqr";

function JoinGamePageContent() {
  const { t } = useI18n();
  const [gamePin, setGamePin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [autoJoining, setAutoJoining] = useState(false);
  const [scanning, setScanning] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Auto-fill game PIN if provided in URL and auto-join if from QR code
  useEffect(() => {
    const pinFromUrl = searchParams.get("pin");
    if (pinFromUrl) {
      setGamePin(pinFromUrl);
      // Auto-join jika PIN dari URL (QR code scan)
      setAutoJoining(true);
      // Delay sedikit untuk memastikan UI ter-render
      setTimeout(() => {
        joinGameV2(null, pinFromUrl);
      }, 500);
    }
  }, [searchParams]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopScanning();
    };
  }, []);

  const startScanning = async () => {
    try {
      setError("");
      
      // Check if getUserMedia is supported
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setError("Browser Anda tidak mendukung akses kamera. Gunakan browser modern seperti Chrome, Firefox, atau Safari.");
        return;
      }

      console.log("🎥 Requesting camera permission...");
      console.log("📱 User agent:", navigator.userAgent);
      console.log("🌐 Protocol:", window.location.protocol);
      console.log("🔒 Secure context:", window.isSecureContext);
      
      // Try different constraints for better mobile compatibility
      const constraints = {
        video: {
          facingMode: { ideal: "environment" }, // Prefer back camera
          width: { ideal: 1280, max: 1920 },
          height: { ideal: 720, max: 1080 }
        },
        audio: false
      };

      console.log("📷 Requesting with constraints:", JSON.stringify(constraints));
      
      // Request camera access - browser will show native permission dialog
      const stream = await navigator.mediaDevices.getUserMedia(constraints);

      console.log("✅ Camera permission granted!");
      console.log("📹 Stream tracks:", stream.getTracks().map(t => ({
        kind: t.kind,
        label: t.label,
        enabled: t.enabled,
        readyState: t.readyState
      })));

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        
        // Set video attributes for better mobile support
        videoRef.current.setAttribute('playsinline', 'true');
        videoRef.current.setAttribute('webkit-playsinline', 'true');
        
        setScanning(true);

        // Wait for video to be ready before starting scan
        videoRef.current.onloadedmetadata = () => {
          console.log("📹 Video loaded, starting scan...");
          console.log("📐 Video dimensions:", videoRef.current?.videoWidth, "x", videoRef.current?.videoHeight);
          
          // Play video explicitly for mobile
          videoRef.current?.play().catch(err => {
            console.error("Error playing video:", err);
          });
          
          // Start scanning loop
          scanIntervalRef.current = setInterval(() => {
            scanQRCode();
          }, 300); // Scan every 300ms
        };
      }
    } catch (err: any) {
      console.error("❌ Error accessing camera:", err);
      console.error("Error name:", err.name);
      console.error("Error message:", err.message);
      console.error("Error stack:", err.stack);
      
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setError("❌ Izin kamera ditolak. Di mobile: Buka Pengaturan Browser → Izin Situs → Izinkan Kamera untuk situs ini.");
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setError("Kamera tidak ditemukan. Pastikan perangkat Anda memiliki kamera.");
      } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
        setError("Kamera sedang digunakan oleh aplikasi lain. Tutup aplikasi tersebut dan coba lagi.");
      } else if (err.name === 'NotSupportedError' || err.name === 'TypeError') {
        setError("⚠️ Akses kamera memerlukan HTTPS. Saat ini menggunakan: " + window.location.protocol);
      } else if (err.name === 'SecurityError') {
        setError("🔒 Akses kamera diblokir karena tidak menggunakan HTTPS. Protocol: " + window.location.protocol);
      } else {
        setError("Tidak dapat mengakses kamera: " + err.message);
      }
    }
  };

  const stopScanning = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (scanIntervalRef.current) {
      clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }
    setScanning(false);
  };

  const scanQRCode = () => {
    if (
      videoRef.current &&
      canvasRef.current &&
      videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA
    ) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const context = canvas.getContext("2d");

      if (context) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        context.drawImage(video, 0, 0, canvas.width, canvas.height);

        const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);

        if (code && code.data) {
          // QR code detected
          handleQRCodeDetected(code.data);
        }
      }
    }
  };

  const handleQRCodeDetected = (data: string) => {
    // Stop scanning immediately
    stopScanning();

    // Try to extract PIN from URL or use raw data
    try {
      const url = new URL(data);
      const pin = url.searchParams.get("pin");
      if (pin) {
        setGamePin(pin);
      } else {
        // If no pin parameter, check if the pathname ends with a number
        const pathMatch = url.pathname.match(/(\d{6})$/);
        if (pathMatch) {
          setGamePin(pathMatch[1]);
        } else {
          setError("QR code tidak valid");
        }
      }
    } catch {
      // Not a URL, check if it's a 6-digit PIN
      const pinMatch = data.match(/^\d{6}$/);
      if (pinMatch) {
        setGamePin(data);
      } else {
        setError("QR code tidak valid");
      }
    }
  };

  const joinGameV2 = async (
    e: React.FormEvent | null,
    pinOverride?: string
  ) => {
    if (e) e.preventDefault();
    const currentPin = pinOverride || gamePin.trim();
    if (!currentPin) return;

    console.log("🔥🔥🔥 joinGameV2 FUNCTION STARTED 🔥🔥🔥");

    setLoading(true);
    setError("");

    try {
      // Ambil user dari session
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (!user) {
        // Redirect ke login dengan game PIN sebagai parameter
        const loginUrl = `/auth/login?redirect=/join&pin=${currentPin}`;
        router.push(loginUrl);
        return;
      }

      // Ambil username dari profile
      console.log("🔥🔥🔥 FETCHING PROFILE FOR USER:", user.id);
      let { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("id, username, email") // Include id (XID) for user_id
        .eq("auth_user_id", user.id)
        .single();

      console.log("🔥🔥🔥 PROFILE QUERY RESULT:", { profile, profileError });

      // Jika profil tidak ditemukan, coba buat profil baru
      if (profileError || !profile) {
        console.log("Profile not found, creating new profile");

        // Ekstrak username dari email
        let username = "";
        let email = "";

        if (user.email) {
          email = user.email;
          username = user.email.split("@")[0];

          // Tambahkan angka random jika username sudah ada
          const { data: usernameExists } = await supabase
            .from("profiles")
            .select("id")
            .eq("username", username)
            .single();

          if (usernameExists) {
            username = `${username}${Math.floor(Math.random() * 1000)}`;
          }
        } else {
          username = `user_${Math.floor(Math.random() * 10000)}`;
          email = `${username}@example.com`;
        }

        // Buat profil baru - NOTE: profiles.id akan di-generate otomatis oleh trigger
        // auth_user_id akan diisi dengan user.id (UUID)
        const { data: newProfile, error: insertError } = await supabase
          .from("profiles")
          .insert({
            auth_user_id: user.id, // UUID dari auth.users
            username: username,
            email: email,
            fullname: user.user_metadata?.full_name || username,
            avatar_url: user.user_metadata?.avatar_url || null,
            created_at: new Date().toISOString(),
          })
          .select("id, username, email") // Ensure we get the generated XID
          .single();

        if (insertError) {
          console.error("Error creating profile:", insertError);
          setError(t("join.errors.createProfile") + ": " + insertError.message);
          setLoading(false);
          return;
        }

        profile = newProfile;
      }

      // Cek session game
      const { data: session, error: sessionError } = await supabase
        .from("game_sessions")
        .select("id, status, quiz_id, allow_join_after_start, participants")
        .eq("game_pin", currentPin)
        .single();

      if (sessionError || !session) {
        setError(t("join.errors.invalidPin"));
        setLoading(false);
        return;
      }

      // Check if joining is allowed based on game status and settings
      if (session.status === "finished") {
        setError(t("join.errors.gameFinished"));
        setLoading(false);
        return;
      }

      if (session.status === "active" && !session.allow_join_after_start) {
        setError(t("join.errors.gameStarted"));
        setLoading(false);
        return;
      }

      // Check if user already joined this game
      const currentParticipants = session.participants || [];
      const existingParticipant = currentParticipants.find(
        (p: any) =>
          p.nickname === (profile?.username || "") || p.user_id === profile?.id
      );

      // If user already joined, redirect to the game room
      if (existingParticipant) {
        console.log("✅ User already joined this game, redirecting to room...");
        router.push(`/play/${session.id}?participant=${existingParticipant.id}`);
        return;
      }

      // Validate profile data before creating participant
      if (!profile?.id) {
        console.error("❌ Profile ID is missing:", profile);
        setError(t("join.errors.profileError") + ": Profile ID not found");
        setLoading(false);
        return;
      }

      console.log("✅ Profile data for participant:", {
        profileId: profile.id,
        profileIdType: typeof profile.id,
        profileIdLength: profile.id?.length,
        username: profile.username,
      });

      // Join game by adding to participants JSONB
      console.log("🔥🔥🔥 CREATING PARTICIPANT WITH PROFILE:", profile);
      console.log("🔥🔥🔥 PROFILE.ID VALUE:", profile.id);
      console.log("🔥🔥🔥 PROFILE.ID TYPE:", typeof profile.id);

      const newParticipant = {
        id: generateXID(),
        user_id: profile.id, // Use profile XID (validated above)
        nickname:
          profile.username || "user_" + Math.floor(Math.random() * 10000),
        score: 0,
        started: null, // Will be filled when game starts
        ended: null, // Will be filled when player submits or game ends
      };

      console.log("🔥🔥🔥 FINAL PARTICIPANT OBJECT:", newParticipant);
      console.log("🔥🔥🔥 PARTICIPANT USER_ID:", newParticipant.user_id);
      console.log(
        "🔥🔥🔥 PARTICIPANT USER_ID TYPE:",
        typeof newParticipant.user_id
      );

      const updatedParticipants = [...currentParticipants, newParticipant];

      const { error: participantError } = await supabase
        .from("game_sessions")
        .update({
          participants: updatedParticipants,
        })
        .eq("id", session.id);

      if (participantError) {
        console.error("Error joining game:", participantError);
        setError(t("join.errors.joinFailed") + ": " + participantError.message);
        setLoading(false);
        return;
      }

      router.push(`/play/${session.id}?participant=${newParticipant.id}`);
    } catch (error: any) {
      console.error("Error joining game:", error);
      let errorMessage = t("join.errors.generalError");
      if (error && error.message) {
        errorMessage += " " + t("join.errors.detail") + ": " + error.message;
      }
      setError(errorMessage);
    } finally {
      setLoading(false);
      setAutoJoining(false);
    }
  };

  // Loading state untuk auto-joining dari QR code
  if (autoJoining) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center mx-auto mb-6">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white"></div>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            {t("join.loading.title")}
          </h2>
          <p className="text-gray-600">{t("join.loading.subtitle")}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      {/* Header */}
      <header className="container mx-auto px-4 py-6">
        <nav className="flex items-center justify-start gap-4">
          <BackButton onClick={() => router.push("/dashboard")} />
          <div className="flex items-center justify-center h-10 w-auto">
            <Image
              src="/images/gameforsmartlogo.png"
              alt="GameForSmart Logo"
              width={128}
              height={128}
              className="w-full h-full object-contain"
            />
          </div>
        </nav>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 pt-10 pb-16">
        <div className="max-w-md mx-auto">
          <Card className="shadow-2xl border-0 bg-white/90 backdrop-blur-sm">
            <CardHeader className="text-center">
              <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <Users className="w-8 h-8 text-white" />
              </div>
              <CardTitle className="text-2xl text-gray-900">
                {t("join.form.title")}
              </CardTitle>
              <p className="text-gray-600">{t("join.form.subtitle")}</p>
            </CardHeader>
            <CardContent>
              <form onSubmit={joinGameV2} className="space-y-6">
                <div className="space-y-6">
                  <div className="relative">
                    <Input
                      id="gamePin"
                      type="text"
                      value={gamePin}
                      onChange={(e) =>
                        setGamePin(
                          e.target.value.replace(/\D/g, "").slice(0, 6)
                        )
                      }
                      placeholder={t("join.form.gamePinPlaceholder")}
                      className="mt-2 text-center text-2xl tracking-[0.5em] font-bold h-16 border-2 focus:border-blue-500 rounded-xl"
                      maxLength={6}
                      required
                    />
                  </div>

                  {/* Divider */}
                  <div className="relative flex items-center justify-center my-6">
                    <div className="border-t border-gray-300 flex-grow"></div>
                    <span className="px-4 text-sm text-gray-500 bg-white">
                      atau
                    </span>
                    <div className="border-t border-gray-300 flex-grow"></div>
                  </div>

                  {/* QR Scanner Section */}
                  <div className="space-y-3">
                    {!scanning ? (
                      <>
                        <Button
                          type="button"
                          onClick={startScanning}
                          variant="outline"
                          className="w-full h-12 border-2 border-blue-500 text-blue-600 hover:bg-blue-50 font-semibold rounded-xl transition-all duration-300"
                        >
                          <Camera className="w-5 h-5 mr-2" />
                          Scan QR Code
                        </Button>
                      </>
                    ) : (
                      <div className="relative">
                        <div className="bg-black rounded-xl overflow-hidden relative">
                          <video
                            ref={videoRef}
                            autoPlay
                            playsInline
                            muted
                            webkit-playsinline="true"
                            x-webkit-airplay="allow"
                            className="w-full h-64 object-cover"
                          />
                          {/* Scanning overlay */}
                          <div className="absolute inset-0 flex items-center justify-center">
                            <div className="w-48 h-48 border-4 border-white rounded-lg shadow-lg relative">
                              <div className="absolute top-0 left-0 w-6 h-6 border-t-4 border-l-4 border-blue-500"></div>
                              <div className="absolute top-0 right-0 w-6 h-6 border-t-4 border-r-4 border-blue-500"></div>
                              <div className="absolute bottom-0 left-0 w-6 h-6 border-b-4 border-l-4 border-blue-500"></div>
                              <div className="absolute bottom-0 right-0 w-6 h-6 border-b-4 border-r-4 border-blue-500"></div>
                            </div>
                          </div>
                          <canvas ref={canvasRef} className="hidden" />
                        </div>
                        <Button
                          type="button"
                          onClick={stopScanning}
                          variant="destructive"
                          className="w-full mt-3 h-10"
                        >
                          <X className="w-4 h-4 mr-2" />
                          Tutup Kamera
                        </Button>
                        <p className="text-center text-sm text-gray-600 mt-2">
                          Arahkan kamera ke QR code untuk scan
                        </p>
                      </div>
                    )}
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
                    disabled={loading || !gamePin.trim() || autoJoining}
                  >
                    {loading || autoJoining
                      ? t("join.form.joiningButton")
                      : t("join.form.joinButton")}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}

export default function JoinGamePage() {
  return (
    <PageWithLoading
      animation="slideDown"
      customLoadingMessage="Loading join page..."
      customLoadingVariant="game"
    >
      <JoinGamePageContent />
    </PageWithLoading>
  );
}

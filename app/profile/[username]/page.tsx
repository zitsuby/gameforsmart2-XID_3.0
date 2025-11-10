"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/auth-context";
import {
  Loader2,
  MapPin,
  Calendar,
  School,
  Globe,
  FileText,
  Play,
  Award,
  UserPlus,
  UserMinus,
  Building,
  Trophy,
  Star,
  Lock,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import DashboardLayout from "@/components/dashboard-layout";
import { Skeleton } from "@/components/ui/skeleton";
import "flag-icons/css/flag-icons.min.css";

// Countries list
const countries = [
  { value: "none", label: "Select Country", code: "" },
  { value: "ID", label: "Indonesia", code: "id" },
  { value: "MY", label: "Malaysia", code: "my" },
  { value: "SG", label: "Singapore", code: "sg" },
  { value: "US", label: "United States", code: "us" },
  { value: "GB", label: "United Kingdom", code: "gb" },
  { value: "JP", label: "Japan", code: "jp" },
  { value: "KR", label: "South Korea", code: "kr" },
  { value: "CN", label: "China", code: "cn" },
  { value: "AU", label: "Australia", code: "au" },
];

interface UserProfile {
  id: string;
  username: string;
  fullname: string;
  email: string;
  avatar_url: string;
  bio: string;
  country: string;
  phone: string;
  organization: string;
  date_of_birth: string;
  created_at: string;
  last_active: string;
  is_profile_public: boolean;
}

interface UserStats {
  quizzes_created: number;
  games_played: number;
  badges_earned: number;
  following_count: number;
  followers_count: number;
  friends_count: number;
}

interface FollowStatus {
  isFollowing: boolean;
  isFollower: boolean;
  isMutual: boolean;
  isBlocked: boolean;
  followId: string | null;
}

export default function UserProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { user: currentUser } = useAuth();
  const router = useRouter();
  const [username, setUsername] = useState<string>("");
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [followStatus, setFollowStatus] = useState<FollowStatus>({
    isFollowing: false,
    isFollower: false,
    isMutual: false,
    isBlocked: false,
    followId: null,
  });
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [showAvatarPreview, setShowAvatarPreview] = useState(false);

  useEffect(() => {
    params.then((resolvedParams) => {
      setUsername(resolvedParams.username);
    });
  }, [params]);

  // Fetch user profile
  useEffect(() => {
    if (!username) return;

    const fetchProfile = async () => {
      try {
        setLoading(true);

        // Fetch profile by username
        const { data: profileData, error: profileError } = await supabase
          .from("profiles")
          .select("*, is_profile_public")
          .eq("username", username)
          .single();

        if (profileError) throw profileError;

        // Check if viewing own profile
        if (currentUser && profileData.auth_user_id === currentUser.id) {
          router.push("/dashboard/profile");
          return;
        }

        setProfile(profileData);

        // Fetch stats
        await fetchUserStats(profileData.id);

        // Fetch follow status if logged in
        if (currentUser) {
          await fetchFollowStatus(profileData.id);
        }
      } catch (error) {
        console.error("Error fetching profile:", error);
        toast.error("User not found");
        router.push("/dashboard/friends");
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [username, currentUser, router]);

  const fetchUserStats = async (userId: string) => {
    try {
      // Fetch quizzes created using creator_id (XID)
      const { count: quizzesCount, error: quizzesError } = await supabase
        .from("quizzes")
        .select("*", { count: "exact", head: true })
        .eq("creator_id", userId);

      if (quizzesError) {
        console.error("Error fetching quiz count:", quizzesError);
      }

      // Fetch games where user participated using JSONB participants
      const { data: sessionsData, error: participantError } = await supabase
        .from("game_sessions")
        .select("id, participants, started_at, ended_at")
        .not("started_at", "is", null)
        .not("ended_at", "is", null);

      if (participantError) {
        console.error("Error fetching game sessions:", participantError);
      }

      // Count games where user participated (need to get auth_user_id from profile)
      const { data: targetProfile } = await supabase
        .from("profiles")
        .select("auth_user_id")
        .eq("id", userId)
        .single();

      let participantGamesCount = 0;
      if (sessionsData && targetProfile?.auth_user_id) {
        participantGamesCount = sessionsData.filter((session: any) => {
          const participants = session.participants || [];
          return participants.some((p: any) => p.user_id === targetProfile.auth_user_id);
        }).length;
      }

      // Fetch total games hosted - only count completed games
      const { count: hostedGamesCount, error: hostError } = await supabase
        .from("game_sessions")
        .select("*", { count: "exact", head: true })
        .eq("host_id", userId)
        .not("started_at", "is", null)
        .not("ended_at", "is", null);

      if (hostError) {
        console.error("Error fetching hosted games:", hostError);
      }

      // Total games = participant games + hosted games (only completed games counted)
      const totalGames = (participantGamesCount || 0) + (hostedGamesCount || 0);

      // Fetch following/followers/friends counts
      const [followingRes, followersRes, friendsRes] = await Promise.all([
        fetch(`/api/follows?userId=${userId}&type=following&page=1&limit=1`),
        fetch(`/api/follows?userId=${userId}&type=followers&page=1&limit=1`),
        fetch(`/api/follows?userId=${userId}&type=friends&page=1&limit=1`),
      ]);

      const [followingData, followersData, friendsData] = await Promise.all([
        followingRes.json(),
        followersRes.json(),
        friendsRes.json(),
      ]);

      setStats({
        quizzes_created: quizzesCount || 0,
        games_played: totalGames,
        badges_earned: 3, // Placeholder
        following_count: followingData.pagination?.total || 0,
        followers_count: followersData.pagination?.total || 0,
        friends_count: friendsData.pagination?.total || 0,
      });
    } catch (error) {
      console.error("Error fetching stats:", error);
      // Set default values on error
      setStats({
        quizzes_created: 0,
        games_played: 0,
        badges_earned: 3,
        following_count: 0,
        followers_count: 0,
        friends_count: 0,
      });
    }
  };

  const fetchFollowStatus = async (targetUserId: string) => {
    if (!currentUser) return;

    try {
      // Get current user's XID
      const { data: currentUserProfile } = await supabase
        .from("profiles")
        .select("id")
        .eq("auth_user_id", currentUser.id)
        .single();

      if (!currentUserProfile) return;

      const currentUserXid = currentUserProfile.id;

      // Check if following
      const { data: followingData } = await supabase
        .from("friendships")
        .select("id")
        .eq("requester_id", currentUserXid)
        .eq("addressee_id", targetUserId)
        .eq("status", "accepted")
        .maybeSingle();

      // Check if follower
      const { data: followerData } = await supabase
        .from("friendships")
        .select("id")
        .eq("requester_id", targetUserId)
        .eq("addressee_id", currentUserXid)
        .eq("status", "accepted")
        .maybeSingle();

      // Check if blocked
      const { data: blockedData } = await supabase
        .from("friendships")
        .select("id")
        .eq("requester_id", currentUserXid)
        .eq("addressee_id", targetUserId)
        .eq("status", "blocked")
        .maybeSingle();

      const isFollowing = !!followingData;
      const isFollower = !!followerData;
      const isMutual = isFollowing && isFollower;
      const isBlocked = !!blockedData;

      setFollowStatus({
        isFollowing,
        isFollower,
        isMutual,
        isBlocked,
        followId: followingData?.id || null,
      });
    } catch (error) {
      console.error("Error fetching follow status:", error);
    }
  };

  const handleFollow = async () => {
    if (!currentUser || !profile) return;

    try {
      setActionLoading(true);

      const response = await fetch("/api/follows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          followerId: currentUser.id,  // auth_user_id (UUID)
          followingId: profile.id,      // profile.id (XID)
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to follow");
      }

      const data = await response.json();
      toast.success(data.mutual ? "You are now friends!" : "Now following user");
      await fetchFollowStatus(profile.id);
      await fetchUserStats(profile.id);
    } catch (error) {
      console.error("Follow error:", error);
      toast.error(error instanceof Error ? error.message : "Failed to follow user");
    } finally {
      setActionLoading(false);
    }
  };

  const handleUnfollow = async () => {
    if (!currentUser || !profile || !followStatus.followId) return;

    try {
      setActionLoading(true);

      const response = await fetch(
        `/api/follows/${followStatus.followId}?userId=${currentUser.id}`,
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to unfollow");
      }

      toast.success("Unfollowed user");
      await fetchFollowStatus(profile.id);
      await fetchUserStats(profile.id);
    } catch (error) {
      console.error("Unfollow error:", error);
      toast.error(error instanceof Error ? error.message : "Failed to unfollow user");
    } finally {
      setActionLoading(false);
    }
  };

  const getCountryFlag = (countryCode: string) => {
    if (!countryCode || countryCode === "none") return null;
    const country = countries.find((c) => c.value === countryCode);
    if (!country?.code) return null;
    return <span className={`fi fi-${country.code}`} style={{ fontSize: "1.2em" }}></span>;
  };

  const getCountryLabel = (countryCode: string) => {
    const country = countries.find((c) => c.value === countryCode);
    return country?.label || countryCode;
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return "Not specified";
    const date = new Date(dateString);
    return date.toLocaleDateString("id-ID", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const calculateAge = (birthdate: string | null): number | null => {
    if (!birthdate) return null;
    const today = new Date();
    const birthDate = new Date(birthdate);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  // Show skeleton while loading
  if (loading) {
    return (
      <DashboardLayout>
        <div className="container mx-auto px-4 py-8 max-w-6xl">
          {/* Profile Header Skeleton */}
          <Card className="mb-6">
            <CardContent className="p-6">
              <div className="flex flex-col md:flex-row items-center md:items-start gap-6">
                {/* Avatar Skeleton */}
                <Skeleton className="w-32 h-32 rounded-full" />
                
                <div className="flex-1 w-full space-y-4">
                  {/* Name & Username Skeleton */}
                  <div className="text-center md:text-left space-y-2">
                    <Skeleton className="h-8 w-48 mx-auto md:mx-0" />
                    <Skeleton className="h-5 w-32 mx-auto md:mx-0" />
                  </div>
                  
                  {/* Stats Skeleton */}
                  <div className="flex justify-center md:justify-start gap-8">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="text-center space-y-1">
                        <Skeleton className="h-6 w-16 mx-auto" />
                        <Skeleton className="h-4 w-20" />
                      </div>
                    ))}
                  </div>
                  
                  {/* Action Button Skeleton */}
                  <Skeleton className="h-10 w-32" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Info Cards Skeleton */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            {[1, 2].map((i) => (
              <Card key={i}>
                <CardHeader>
                  <Skeleton className="h-6 w-32" />
                </CardHeader>
                <CardContent className="space-y-3">
                  {[1, 2, 3, 4].map((j) => (
                    <div key={j} className="flex items-center gap-3">
                      <Skeleton className="h-5 w-5 rounded" />
                      <Skeleton className="h-4 flex-1" />
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Quiz Activity Skeleton */}
          <Card>
            <CardHeader>
              <Skeleton className="h-6 w-40" />
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="border rounded-lg p-4 space-y-3">
                    <Skeleton className="h-5 w-full" />
                    <Skeleton className="h-4 w-3/4" />
                    <div className="flex gap-2">
                      <Skeleton className="h-6 w-16 rounded-full" />
                      <Skeleton className="h-6 w-20 rounded-full" />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </DashboardLayout>
    );
  }

  if (!profile) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="text-center">
            <p className="text-gray-600 mb-4">User not found</p>
            <Button onClick={() => router.push("/dashboard/friends")}>
              Go Back to Friends
            </Button>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  const age = calculateAge(profile.date_of_birth);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Profile Header - Same as own profile */}
        <Card className="border-0 shadow-lg rounded-2xl bg-gradient-to-br from-blue-50 to-purple-50">
          <CardContent className="p-8">
            <div className="flex flex-col md:flex-row items-center md:items-start space-y-6 md:space-y-0 md:space-x-8">
              {/* Avatar */}
              <div className="relative">
                <div 
                  className="w-32 h-32 rounded-full overflow-hidden border-4 border-white shadow-xl cursor-pointer hover:opacity-90 transition-opacity"
                  onClick={() => profile.avatar_url && setShowAvatarPreview(true)}
                >
                  <Avatar className="w-full h-full">
                    {profile.avatar_url ? (
                      <AvatarImage
                        src={profile.avatar_url}
                        alt={profile.username}
                        className="object-cover w-full h-full"
                      />
                    ) : (
                      <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-600 text-white text-4xl font-bold">
                        {profile.username?.charAt(0).toUpperCase() || "U"}
                      </AvatarFallback>
                    )}
                  </Avatar>
                </div>
              </div>

              {/* Profile Info */}
              <div className="flex-1 text-center md:text-left">
                <h1 className="text-3xl font-bold text-gray-900 mb-2">
                  {profile.fullname || profile.username}
                </h1>
                <div className="mb-4">
                  <p className="text-xl text-gray-600">@{profile.username}</p>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {currentUser && followStatus.isFollower && (
                      <Badge className="bg-gradient-to-r from-blue-500 to-purple-600 text-white text-xs px-2 py-1 w-fit">
                        Follow you
                      </Badge>
                    )}
                    {!profile.is_profile_public && !followStatus.isMutual && (
                      <Badge className="bg-gray-500 text-white text-xs px-2 py-1 w-fit flex items-center gap-1">
                        <Lock className="w-3 h-3" />
                        Private Profile
                      </Badge>
                    )}
                    {!profile.is_profile_public && followStatus.isMutual && (
                      <Badge className="bg-green-500 text-white text-xs px-2 py-1 w-fit flex items-center gap-1">
                        <Lock className="w-3 h-3" />
                        Private (Visible to Friends)
                      </Badge>
                    )}
                  </div>
                </div>

                {/* Location and other info */}
                {(profile.is_profile_public || followStatus.isMutual) && (
                  <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 text-sm text-gray-600">
                    {profile.country && profile.country !== "none" && (
                      <div className="flex items-center">
                        {getCountryFlag(profile.country)}
                        <span className="ml-2">{getCountryLabel(profile.country)}</span>
                      </div>
                    )}
                    {profile.organization && (
                      <div className="flex items-center">
                        <Building className="h-4 w-4 mr-1" />
                        <span>{profile.organization}</span>
                      </div>
                    )}
                    {profile.date_of_birth && age && (
                      <div className="flex items-center">
                        <Calendar className="h-4 w-4 mr-1" />
                        <span>{formatDate(profile.date_of_birth)} ({age} tahun)</span>
                      </div>
                    )}
                    {profile.created_at && (
                      <div className="flex items-center">
                        <Calendar className="h-4 w-4 mr-1" />
                        <span>Bergabung {formatDate(profile.created_at)}</span>
                      </div>
                    )}
                  </div>
                )}
                {!profile.is_profile_public && !followStatus.isMutual && (
                  <div className="text-center md:text-left">
                    <p className="text-sm text-gray-500 italic">
                      This profile is private
                    </p>
                  </div>
                )}
              </div>

              {/* Action Buttons - Only show if not own profile */}
              {currentUser && (
                <div className="flex flex-col gap-2">
                  {!followStatus.isBlocked && (
                    <>
                      {followStatus.isFollowing ? (
                        <Button
                          onClick={handleUnfollow}
                          disabled={actionLoading}
                          variant="outline"
                          size="sm"
                          className="min-w-[120px]"
                        >
                          {actionLoading ? (
                            <Loader2 className="h-4 w-4 animate-spin mr-2" />
                          ) : (
                            <UserMinus className="h-4 w-4 mr-2" />
                          )}
                          {followStatus.isMutual ? "Friends" : "Following"}
                        </Button>
                      ) : (
                        <Button
                          onClick={handleFollow}
                          disabled={actionLoading}
                          size="sm"
                          className="min-w-[120px] bg-blue-600 hover:bg-blue-700"
                        >
                          {actionLoading ? (
                            <Loader2 className="h-4 w-4 animate-spin mr-2" />
                          ) : (
                            <UserPlus className="h-4 w-4 mr-2" />
                          )}
                          Follow
                        </Button>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Stats inline - Same as own profile */}
            <div className="flex items-center justify-center md:justify-start gap-6 mt-6 pt-6 border-t border-gray-200">
              <div className="text-center">
                <div className="text-2xl font-bold text-gray-900">
                  {stats?.following_count || 0}
                </div>
                <div className="text-sm text-gray-600">Following</div>
              </div>
              <div className="w-px h-12 bg-gray-300"></div>
              <div className="text-center">
                <div className="text-2xl font-bold text-gray-900">
                  {stats?.followers_count || 0}
                </div>
                <div className="text-sm text-gray-600">Followers</div>
              </div>
              <div className="w-px h-12 bg-gray-300"></div>
              <div className="text-center">
                <div className="text-2xl font-bold text-gray-900">
                  {stats?.friends_count || 0}
                </div>
                <div className="text-sm text-gray-600">Friends</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Stats Cards */}
        {(profile.is_profile_public || followStatus.isMutual) ? (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <Card className="border-0 shadow-lg rounded-2xl bg-gradient-to-br from-blue-50 to-blue-100">
              <CardContent className="p-6 text-center">
                <FileText className="w-8 h-8 text-blue-600 mx-auto mb-2" />
                <div className="text-2xl font-bold text-blue-900">
                  {stats?.quizzes_created || 0}
                </div>
                <div className="text-sm text-blue-700">Quiz Dibuat</div>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-lg rounded-2xl bg-gradient-to-br from-purple-50 to-purple-100">
              <CardContent className="p-6 text-center">
                <Play className="w-8 h-8 text-purple-600 mx-auto mb-2" />
                <div className="text-2xl font-bold text-purple-900">
                  {stats?.games_played || 0}
                </div>
                <div className="text-sm text-purple-700">Permainan</div>
              </CardContent>
            </Card>

            {/* Badges Section */}
            <Card className="border-0 shadow-lg rounded-2xl bg-gradient-to-br from-yellow-50 to-orange-100 col-span-2 md:col-span-1">
              <CardHeader>
                <CardTitle className="flex items-center text-xl text-orange-900">
                  <Trophy className="w-6 h-6 mr-2 text-yellow-600" />
                  Badges & Achievements
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-3">
                  <Badge className="bg-gradient-to-r from-yellow-400 to-orange-500 text-white px-4 py-2 rounded-xl font-medium shadow-md">
                    <Star className="w-4 h-4 mr-1" />
                    Early Adopter
                  </Badge>
                  <Badge className="bg-gradient-to-r from-orange-400 to-red-500 text-white px-4 py-2 rounded-xl font-medium shadow-md">
                    <Star className="w-4 h-4 mr-1" />
                    Quiz Master
                  </Badge>
                  <Badge className="bg-gradient-to-r from-red-400 to-pink-500 text-white px-4 py-2 rounded-xl font-medium shadow-md">
                    <Star className="w-4 h-4 mr-1" />
                    Top Player
                  </Badge>
                </div>
              </CardContent>
            </Card>
          </div>
        ) : (
          <Card className="border-0 shadow-lg rounded-2xl bg-gradient-to-br from-gray-50 to-gray-100">
            <CardContent className="p-12 text-center">
              <Lock className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-gray-600 mb-2">
                Private Profile
              </h3>
              <p className="text-gray-500">
                This user has set their profile to private. Only friends can see their information.
              </p>
              {!currentUser && (
                <p className="text-sm text-gray-400 mt-2">
                  Log in and become friends to view this profile.
                </p>
              )}
              {currentUser && !followStatus.isMutual && (
                <p className="text-sm text-gray-400 mt-2">
                  Follow each other to become friends and view full profile.
                </p>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Avatar Preview Dialog */}
      <Dialog open={showAvatarPreview} onOpenChange={setShowAvatarPreview}>
        <DialogContent className="max-w-2xl p-0 overflow-hidden bg-black/95 border-0">
          <div className="relative w-full h-full flex items-center justify-center p-4">
            <img
              src={profile.avatar_url}
              alt={profile.username}
              className="max-w-full max-h-[80vh] object-contain rounded-lg"
            />
          </div>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}

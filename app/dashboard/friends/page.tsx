"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/auth-context";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2 } from "lucide-react";
import { FollowsList } from "@/components/follows/follows-list";
import { useFollowsCount } from "@/hooks/use-follows-count";
import { motion } from "framer-motion";
import { supabase } from "@/lib/supabase";
import { SafeComponent } from "@/components/safe-component";
import DashboardLayout from "@/components/dashboard-layout";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";

function FriendsPageContent() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const { followsCount } = useFollowsCount();
  const [followingCount, setFollowingCount] = useState(0);
  const [followersCount, setFollowersCount] = useState(0);
  const [profile, setProfile] = useState<any>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [isLoadingCounts, setIsLoadingCounts] = useState(true);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/auth/login");
      return;
    }
  }, [user, authLoading, router]);

  // Fetch user profile
  const fetchProfile = async () => {
    if (!user?.id) return;

    try {
      setIsLoadingProfile(true);
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("auth_user_id", user.id)
        .single();

      if (error) throw error;
      setProfile(data);
    } catch (error) {
      console.error("Error fetching profile:", error);
    } finally {
      setIsLoadingProfile(false);
    }
  };

  // Fetch following and followers counts
  const fetchFollowCounts = async () => {
    if (!user?.id) return;

    try {
      setIsLoadingCounts(true);
      const [followingRes, followersRes] = await Promise.all([
        fetch(`/api/follows?userId=${user.id}&type=following&page=1&limit=1`),
        fetch(`/api/follows?userId=${user.id}&type=followers&page=1&limit=1`),
      ]);

      const [followingData, followersData] = await Promise.all([
        followingRes.json(),
        followersRes.json(),
      ]);

      setFollowingCount(followingData.pagination?.total || 0);
      setFollowersCount(followersData.pagination?.total || 0);
    } catch (error) {
      console.error("Error fetching follow counts:", error);
    } finally {
      setIsLoadingCounts(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchProfile();
      fetchFollowCounts();
    }
  }, [user]);

  if (authLoading || !user) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Page Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <Card className="border-0 shadow-lg rounded-2xl bg-gradient-to-br from-blue-50 to-purple-50">
            <CardContent className="p-6 md:p-8">
              <div className="flex items-center gap-4">
                {isLoadingProfile ? (
                  <>
                    <Skeleton className="w-16 h-16 rounded-full" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-8 w-48" />
                      <Skeleton className="h-4 w-32" />
                    </div>
                  </>
                ) : (
                  <>
                    <Avatar className="w-16 h-16 ring-4 ring-white shadow-lg">
                      <AvatarImage 
                        src={profile?.avatar_url || user?.user_metadata?.avatar_url} 
                        alt={profile?.fullname || profile?.username || "User"} 
                      />
                      <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-600 text-white text-xl font-bold">
                        {profile?.fullname?.charAt(0)?.toUpperCase() || profile?.username?.charAt(0)?.toUpperCase() || "U"}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1">
                      <h1 className="text-3xl font-bold text-black">
                        {profile?.fullname || "User"}
                      </h1>
                      <p className="text-sm text-gray-600 mt-1">
                        @{profile?.username || "username"}
                      </p>
                    </div>
                  </>
                )}
              </div>

              {/* Stats Summary */}
              <div className="flex items-center justify-center md:justify-start gap-6 mt-2 pt-2 border-t border-gray-200">
                {isLoadingCounts ? (
                  <>
                    <div className="text-center space-y-2">
                      <Skeleton className="h-8 w-12 mx-auto" />
                      <Skeleton className="h-4 w-16 mx-auto" />
                    </div>
                    <div className="w-px h-12 bg-gray-300"></div>
                    <div className="text-center space-y-2">
                      <Skeleton className="h-8 w-12 mx-auto" />
                      <Skeleton className="h-4 w-16 mx-auto" />
                    </div>
                    <div className="w-px h-12 bg-gray-300"></div>
                    <div className="text-center space-y-2">
                      <Skeleton className="h-8 w-12 mx-auto" />
                      <Skeleton className="h-4 w-16 mx-auto" />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-black">
                        {followingCount}
                      </div>
                      <div className="text-sm text-black">Following</div>
                    </div>
                    <div className="w-px h-12 bg-gray-300"></div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-black">
                        {followersCount}
                      </div>
                      <div className="text-sm text-black">Followers</div>
                    </div>
                    <div className="w-px h-12 bg-gray-300"></div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-black">
                        {followsCount}
                      </div>
                      <div className="text-sm text-black">Friends</div>
                    </div>
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Friends List Component */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
        >
          <FollowsList />
        </motion.div>
      </div>
    </DashboardLayout>
  );
}

export default function FriendsPage() {
  return (
    <SafeComponent>
      <FriendsPageContent />
    </SafeComponent>
  );
}

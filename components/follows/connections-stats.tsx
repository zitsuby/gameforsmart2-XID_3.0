"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Users,
  UserPlus,
  Heart,
} from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { motion } from "framer-motion";

interface ConnectionsStatsProps {
  onFollowsChange?: () => void;
  onCountsChange?: (counts: { following: number; followers: number; friends: number }) => void;
}

export function ConnectionsStats({ onFollowsChange, onCountsChange }: ConnectionsStatsProps) {
  const { user } = useAuth();
  const [counts, setCounts] = useState({ following: 0, followers: 0, friends: 0 });
  const [countsLoading, setCountsLoading] = useState(true);
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  // Function to fetch all counts
  const fetchAllCounts = async (skipLoading = false) => {
    if (!user?.id) return;
    
    try {
      // Only show loading on initial load, not on refetch
      if (!skipLoading && isInitialLoad) {
        setCountsLoading(true);
      }
      
      // Fetch following count
      const followingResponse = await fetch(`/api/follows?userId=${user.id}&type=following&limit=1`);
      const followingData = await followingResponse.json();
      const followingCount = followingData.pagination?.total || 0;
      
      // Fetch followers count  
      const followersResponse = await fetch(`/api/follows?userId=${user.id}&type=followers&limit=1`);
      const followersData = await followersResponse.json();
      const followersCount = followersData.pagination?.total || 0;
      
      // Fetch friends count
      const friendsResponse = await fetch(`/api/follows?userId=${user.id}&type=friends&limit=1`);
      const friendsData = await friendsResponse.json();
      const friendsCount = friendsData.pagination?.total || 0;
      
      const newCounts = {
        following: followingCount,
        followers: followersCount,
        friends: friendsCount
      };
      
      setCounts(newCounts);
      
      // Notify parent component about counts change
      if (onCountsChange) {
        onCountsChange(newCounts);
      }
    } catch (error) {
      console.error('Error fetching counts:', error);
      // Don't reset counts on error to avoid blinking
      if (isInitialLoad) {
        setCounts({ following: 0, followers: 0, friends: 0 });
      }
    } finally {
      if (isInitialLoad) {
        setCountsLoading(false);
        setIsInitialLoad(false);
      }
    }
  };

  // Initial load of counts - hanya saat user ID berubah
  useEffect(() => {
    if (user?.id) {
      fetchAllCounts();
    }
  }, [user?.id]);

  // Hanya refetch saat onFollowsChange dipanggil, tidak pada setiap render
  useEffect(() => {
    if (onFollowsChange) {
      // Delay refetch to prevent rapid state changes
      const timer = setTimeout(() => {
        fetchAllCounts(true); // Skip loading state on refetch
      }, 500); // Increase delay
      return () => clearTimeout(timer);
    }
  }, [onFollowsChange]);

  return (
    <Card className="w-full border-0 shadow-lg rounded-2xl bg-white hover:shadow-xl transition-all duration-300 h-fit">
      <CardHeader className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-t-2xl border-b border-gray-100">
        <CardTitle className="flex items-center space-x-3 text-lg text-gray-800">
          <div className="h-8 w-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
            <Users className="h-4 w-4 text-white" />
          </div>
          <span className="font-bold">Friends & Connections</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        {/* Vertical Stats Layout */}
        <div className="space-y-4">
          <motion.div
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="p-4 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-between"
          >
            <div className="flex items-center space-x-3">
              <div className="h-10 w-10 bg-blue-500 rounded-lg flex items-center justify-center">
                <UserPlus className="h-5 w-5 text-white" />
              </div>
              <div>
                <div className="text-sm font-semibold text-blue-700">Following</div>
                <div className="text-xs text-blue-600">People you follow</div>
              </div>
            </div>
            <div className="text-2xl font-bold text-blue-700">
              {countsLoading && isInitialLoad ? (
                <div className="w-6 h-6 border-2 border-blue-300 border-t-transparent rounded-full animate-spin"></div>
              ) : (
                counts.following
              )}
            </div>
          </motion.div>
          
          <motion.div
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="p-4 rounded-xl bg-green-50 border border-green-200 flex items-center justify-between"
          >
            <div className="flex items-center space-x-3">
              <div className="h-10 w-10 bg-green-500 rounded-lg flex items-center justify-center">
                <Users className="h-5 w-5 text-white" />
              </div>
              <div>
                <div className="text-sm font-semibold text-green-700">Followers</div>
                <div className="text-xs text-green-600">People following you</div>
              </div>
            </div>
            <div className="text-2xl font-bold text-green-700">
              {countsLoading && isInitialLoad ? (
                <div className="w-6 h-6 border-2 border-green-300 border-t-transparent rounded-full animate-spin"></div>
              ) : (
                counts.followers
              )}
            </div>
          </motion.div>
          
          <motion.div
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="p-4 rounded-xl bg-pink-50 border border-pink-200 flex items-center justify-between"
          >
            <div className="flex items-center space-x-3">
              <div className="h-10 w-10 bg-gradient-to-br from-pink-500 to-rose-500 rounded-lg flex items-center justify-center">
                <Heart className="h-5 w-5 text-white fill-current" />
              </div>
              <div>
                <div className="text-sm font-semibold text-pink-700">Friends</div>
                <div className="text-xs text-pink-600">Mutual connections</div>
              </div>
            </div>
            <div className="text-2xl font-bold text-pink-700">
              {countsLoading && isInitialLoad ? (
                <div className="w-6 h-6 border-2 border-pink-300 border-t-transparent rounded-full animate-spin"></div>
              ) : (
                counts.friends
              )}
            </div>
          </motion.div>
        </div>
      </CardContent>
    </Card>
  );
}

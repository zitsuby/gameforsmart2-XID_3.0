"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Users,
  UserPlus,
  Heart,
  Shield,
  Eye,
  EyeOff,
} from "lucide-react";
import { useFollowsCount } from "@/hooks/use-follows-count";
import { useFollows } from "@/hooks/use-follows";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/auth-context";

interface FollowsSidebarProps {
  userId?: string;
  onFollowsChange?: () => void;
}

export function FollowsSidebar({ userId, onFollowsChange }: FollowsSidebarProps) {
  const { user } = useAuth();
  const [showFollows, setShowFollows] = useState(false);
  const [activeView, setActiveView] = useState<'following' | 'followers' | 'friends'>('following');
  const [counts, setCounts] = useState({ following: 0, followers: 0, friends: 0 });
  const [countsLoading, setCountsLoading] = useState(true);
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  // Get follows counts (only friends count available from the hook)
  const { followsCount, loading: friendsLoading, refetch: refetchCounts } = useFollowsCount();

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
      
      setCounts({
        following: followingCount,
        followers: followersCount,
        friends: friendsCount
      });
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

  // Get recent follows for preview
  const {
    data: recentFollows,
    loading: followsLoading,
  } = useFollows({
    type: activeView,
    search: "",
    page: 1,
    limit: 5,
    autoRefresh: false,
  });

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
  }, [onFollowsChange]); // Remove refetchCounts dependency

  const handleViewChange = (view: 'following' | 'followers' | 'friends') => {
    setActiveView(view);
  };

  const toggleFollowsView = () => {
    setShowFollows(!showFollows);
  };

  return (
    <Card className="w-full border-0 shadow-lg rounded-2xl bg-white hover:shadow-xl transition-all duration-300">
      <CardHeader className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-t-2xl border-b border-gray-100 pb-4">
        <CardTitle className="flex items-center justify-between text-lg">
          <div className="flex items-center space-x-3">
            <div className="h-8 w-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
              <Users className="h-4 w-4 text-white" />
            </div>
            <span className="font-bold text-gray-800">Connections</span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleFollowsView}
            className="h-9 w-9 p-0 rounded-lg hover:bg-white/50 transition-colors duration-200"
          >
            {showFollows ? <EyeOff className="h-4 w-4 text-gray-600" /> : <Eye className="h-4 w-4 text-gray-600" />}
          </Button>
        </CardTitle>
      </CardHeader>
      
      <CardContent className="space-y-6 p-6">
        {/* Stats Summary */}
        <div className="space-y-3">
          <motion.div
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="p-4 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-between"
          >
            <div className="flex items-center space-x-3">
              <div className="h-8 w-8 bg-blue-500 rounded-lg flex items-center justify-center">
                <UserPlus className="h-4 w-4 text-white" />
              </div>
              <div>
                <div className="text-sm font-semibold text-blue-700">Following</div>
                <div className="text-xs text-blue-600">People you follow</div>
              </div>
            </div>
            <div className="text-xl font-bold text-blue-700">
              {countsLoading && isInitialLoad ? (
                <div className="w-5 h-5 border-2 border-blue-300 border-t-transparent rounded-full animate-spin"></div>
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
              <div className="h-8 w-8 bg-green-500 rounded-lg flex items-center justify-center">
                <Users className="h-4 w-4 text-white" />
              </div>
              <div>
                <div className="text-sm font-semibold text-green-700">Followers</div>
                <div className="text-xs text-green-600">People following you</div>
              </div>
            </div>
            <div className="text-xl font-bold text-green-700">
              {countsLoading && isInitialLoad ? (
                <div className="w-5 h-5 border-2 border-green-300 border-t-transparent rounded-full animate-spin"></div>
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
              <div className="h-8 w-8 bg-gradient-to-br from-pink-500 to-rose-500 rounded-lg flex items-center justify-center">
                <Heart className="h-4 w-4 text-white fill-current" />
              </div>
              <div>
                <div className="text-sm font-semibold text-pink-700">Friends</div>
                <div className="text-xs text-pink-600">Mutual connections</div>
              </div>
            </div>
            <div className="text-xl font-bold text-pink-700">
              {countsLoading && isInitialLoad ? (
                <div className="w-5 h-5 border-2 border-pink-300 border-t-transparent rounded-full animate-spin"></div>
              ) : (
                counts.friends
              )}
            </div>
          </motion.div>
        </div>

        {/* Recent Follows Preview */}
        <AnimatePresence>
          {showFollows && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="space-y-3"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-gray-800">
                  Recent {activeView === 'following' ? 'Following' : activeView === 'followers' ? 'Followers' : 'Friends'}
                </h4>
                {activeView === 'friends' && (
                  <Badge className="bg-gradient-to-r from-pink-500 to-rose-500 text-white border-0 text-xs">
                    <Heart className="h-3 w-3 mr-1 fill-current" />
                    Mutual
                  </Badge>
                )}
              </div>

              <div className="space-y-2 min-h-[120px]">
                {recentFollows.length === 0 && !followsLoading ? (
                  <div className="text-center py-4">
                    <div className="text-xs text-gray-500">
                      No {activeView} yet
                    </div>
                  </div>
                ) : (
                  <>
                    {followsLoading && recentFollows.length === 0 && (
                      <div className="text-center py-4">
                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600 mx-auto"></div>
                      </div>
                    )}
                    {recentFollows.slice(0, 3).map((follow, index) => (
                      <motion.div
                        key={follow.user_id || follow.id}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.1 }}
                        className="flex items-center space-x-3 p-3 rounded-xl bg-gray-50 hover:bg-gray-100 transition-all duration-200 group"
                      >
                        <div className="relative">
                          <Avatar className="h-10 w-10 ring-2 ring-white shadow-sm">
                            <AvatarImage src={follow.avatar_url} className="object-cover" />
                            <AvatarFallback className="text-xs bg-gradient-to-br from-blue-400 to-purple-500 text-white font-bold">
                              {(follow.fullname || follow.username || "U").charAt(0).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          {follow.is_online && (
                            <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-green-500 border-2 border-white rounded-full">
                              <div className="w-full h-full bg-green-400 rounded-full animate-pulse"></div>
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-bold text-gray-900 truncate group-hover:text-blue-900 transition-colors">
                            {follow.fullname || follow.username}
                          </div>
                          <div className="text-xs text-gray-500 truncate">
                            @{follow.username}
                          </div>
                        </div>
                        {follow.is_mutual && (
                          <div className="bg-gradient-to-r from-pink-500 to-rose-500 p-1.5 rounded-full">
                            <Heart className="h-3 w-3 text-white fill-current" />
                          </div>
                        )}
                      </motion.div>
                    ))}
                  </>
                )}
              </div>

              {recentFollows.length > 3 && (
                <div className="text-center">
                  <Button variant="ghost" size="sm" className="text-xs">
                    View all {counts[activeView as keyof typeof counts] || 0}
                  </Button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Quick Actions */}
        <div className="pt-4 border-t border-gray-100">
          <Button
            variant="outline"
            size="sm"
            className="w-full h-10 bg-gradient-to-r from-purple-50 to-purple-100 border-purple-200 text-purple-700 hover:from-purple-100 hover:to-purple-200 hover:border-purple-300 rounded-xl transition-all duration-200 shadow-sm hover:shadow-md"
            onClick={() => {
              // This could open a modal or navigate to the follows page
              if (onFollowsChange) {
                onFollowsChange();
              }
            }}
          >
            <UserPlus className="h-4 w-4 mr-2" />
            Find People
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

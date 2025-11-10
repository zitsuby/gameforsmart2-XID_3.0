"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Search,
  Users,
  UserPlus,
  UserMinus,
  UserRoundPlus,
  Shield,
  ShieldCheck,
  MoreVertical,
  Heart,
  UserCheck,
  UserX,
  Clock,
  Info,
  AlertCircle,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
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
import { useFollows, useUserSearch } from "@/hooks/use-follows";
import { formatTimeAgo } from "@/lib/utils";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/lib/supabase";
import { Skeleton } from "@/components/ui/skeleton";

interface FollowsListProps {
  onClose?: () => void;
  onFollowsChange?: () => void;
}

export function FollowsList({ onClose, onFollowsChange }: FollowsListProps) {
  const { user } = useAuth();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("following");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchInputQuery, setSearchInputQuery] = useState("");
  const [userSearchQuery, setUserSearchQuery] = useState("");
  const [selectedFollow, setSelectedFollow] = useState<string | null>(null);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [showUnfollowDialog, setShowUnfollowDialog] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'unfollow' | 'block' | 'unblock' | 'accept' | 'decline'>('unfollow');
  
  // Tab counts
  const [followingCount, setFollowingCount] = useState(0);
  const [followersCount, setFollowersCount] = useState(0);
  const [friendsCount, setFriendsCount] = useState(0);

  // Fetch counts for all tabs
  const fetchCounts = useCallback(async () => {
    if (!user?.id) return;

    try {
      // Fetch all counts in parallel
      const [followingRes, followersRes, friendsRes] = await Promise.all([
        fetch(`/api/follows?userId=${user.id}&type=following&page=1&limit=1`),
        fetch(`/api/follows?userId=${user.id}&type=followers&page=1&limit=1`),
        fetch(`/api/follows?userId=${user.id}&type=friends&page=1&limit=1`),
      ]);

      const [followingData, followersData, friendsData] = await Promise.all([
        followingRes.json(),
        followersRes.json(),
        friendsRes.json(),
      ]);

      setFollowingCount(followingData.pagination?.total || 0);
      setFollowersCount(followersData.pagination?.total || 0);
      setFriendsCount(friendsData.pagination?.total || 0);
    } catch (error) {
      console.error('Error fetching counts:', error);
    }
  }, [user?.id]);

  // Fetch counts on mount and when follows change
  useEffect(() => {
    fetchCounts();
  }, [fetchCounts]);

  // Handle tab change with state cleanup
  const handleTabChange = (newTab: string) => {
    // Clear search query when switching tabs
    setSearchQuery("");
    setSearchInputQuery("");
    // Update active tab (refetch will be handled by useEffect)
    setActiveTab(newTab);
  };

  // Follows hooks - only for following/followers/friends tabs
  const {
    data: follows,
    pagination,
    loading: followsLoading,
    error: followsError,
    refetch: refetchFollows,
    unfollowUser,
    acceptRequest,
    declineRequest,
    blockUser,
    unblockUser,
    followUser,
  } = useFollows({
    type: activeTab === 'search' ? 'following' : activeTab as any, // Default to 'following' for search tab
    search: searchQuery,
    page: 1,
    limit: 20,
    autoRefresh: true, // Enable auto refresh for real-time updates
  });

  // Don't update counts from pagination to avoid flickering
  // Counts are only updated from fetchCounts() function

  // User search hook
  const {
    results: searchResults,
    loading: searchLoading,
    error: searchError,
    searchUsers,
    clearResults,
    followUser: searchFollowUser,
  } = useUserSearch();

  // Refetch data when activeTab changes (except for search tab)
  useEffect(() => {
    if (activeTab !== 'search' && user?.id) {
      refetchFollows();
    }
  }, [activeTab, user?.id, refetchFollows]);

  // Periodic refresh for real-time updates (every 30 seconds)
  useEffect(() => {
    if (!user?.id || activeTab === 'search') return;

    const interval = setInterval(() => {
      refetchFollows();
      fetchCounts();
    }, 30000); // Refresh every 30 seconds

    return () => clearInterval(interval);
  }, [activeTab, user?.id, refetchFollows, fetchCounts]);

  // Refetch data when user returns to the page/tab
  useEffect(() => {
    if (!user?.id || activeTab === 'search') return;

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        // Page became visible, refetch fresh data
        refetchFollows();
        fetchCounts();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [activeTab, user?.id, refetchFollows, fetchCounts]);

  // Real-time subscription for friendships changes
  useEffect(() => {
    if (!user?.id) return;

    // Get user's XID first
    const getUserXid = async () => {
      const { data: profileData } = await supabase
        .from('profiles')
        .select('id')
        .eq('auth_user_id', user.id)
        .single();
      
      return profileData?.id;
    };

    const setupRealtimeSubscription = async () => {
      const userXid = await getUserXid();
      if (!userXid) return;

      // Subscribe to friendships table changes
      const channel = supabase
        .channel('friendships-changes-list')
        .on(
          'postgres_changes',
          {
            event: '*', // Listen to all events (INSERT, UPDATE, DELETE)
            schema: 'public',
            table: 'friendships',
            filter: `requester_id=eq.${userXid}`,
          },
          (payload: any) => {
            console.log('Friendship change detected (requester):', payload);
            // Immediate refetch for real-time updates
            setTimeout(() => {
            refetchFollows();
            fetchCounts();
            if (onFollowsChange) onFollowsChange();
            }, 500); // Small delay to ensure DB changes are committed
          }
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'friendships',
            filter: `addressee_id=eq.${userXid}`,
          },
          (payload: any) => {
            console.log('Friendship change detected (addressee):', payload);
            // Immediate refetch for real-time updates  
            setTimeout(() => {
            refetchFollows();
            fetchCounts();
            if (onFollowsChange) onFollowsChange();
            }, 500); // Small delay to ensure DB changes are committed
          }
        )
        .subscribe();

      // Cleanup subscription on unmount
      return () => {
        supabase.removeChannel(channel);
      };
    };

    const cleanup = setupRealtimeSubscription();
    
    return () => {
      cleanup.then((cleanupFn) => cleanupFn?.());
    };
  }, [user?.id, refetchFollows, fetchCounts, onFollowsChange]);

  const handleUnfollowClick = (followId: string, userData: any) => {
    setSelectedFollow(followId);
    setSelectedUser(userData);
    setShowUnfollowDialog(true);
  };

  const handleConfirmUnfollow = async () => {
    if (!selectedFollow) return;

    try {
      setActionLoading(true);
      await unfollowUser(selectedFollow);
      toast.success("Unfollowed successfully");
      
      refetchFollows();
      fetchCounts();
      setShowUnfollowDialog(false);
      setSelectedFollow(null);
      setSelectedUser(null);
      
      if (onFollowsChange) {
        onFollowsChange();
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to unfollow");
    } finally {
      setActionLoading(false);
    }
  };

  const handleFollowAction = async (action: 'unfollow' | 'block' | 'unblock' | 'accept' | 'decline') => {
    if (!selectedFollow) return;

    try {
      setActionLoading(true);
      
      if (action === 'unfollow') {
        // Use the new unfollow dialog instead
        setShowUnfollowDialog(true);
        setActionLoading(false);
        return;
      } else if (action === 'block') {
        await blockUser(selectedFollow);
        toast.success("User blocked successfully");
      } else if (action === 'unblock') {
        await unblockUser(selectedFollow);
        toast.success("User unblocked successfully");
      } else if (action === 'accept') {
        await acceptRequest(selectedFollow);
        toast.success("Follow request accepted");
      } else if (action === 'decline') {
        await declineRequest(selectedFollow);
        toast.success("Follow request declined");
      }
      
      refetchFollows();
      fetchCounts(); // Refetch all tab counts
      setShowConfirmDialog(false);
      setSelectedFollow(null);
      
      // Trigger follow count refresh
      if (onFollowsChange) {
        onFollowsChange();
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Action failed");
    } finally {
      setActionLoading(false);
    }
  };

  const handleSearchFollow = async (userId: string) => {
    try {
      setActionLoading(true);
      await searchFollowUser(userId);
      toast.success("Now following user");
      fetchCounts(); // Refetch all tab counts
      // Refresh search results
      if (userSearchQuery) {
        searchUsers(userSearchQuery);
      }
      // Trigger follow count refresh
      if (onFollowsChange) {
        onFollowsChange();
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to follow user");
    } finally {
      setActionLoading(false);
    }
  };

  const handleUserSearchChange = (query: string) => {
    setUserSearchQuery(query);
    // Don't auto-search, only update input value
  };

  const handleUserSearchSubmit = () => {
    if (userSearchQuery.length >= 2) {
      searchUsers(userSearchQuery);
    } else {
      clearResults();
    }
  };

  const handleUserSearchKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleUserSearchSubmit();
    }
  };

  const handleFollowsSearchKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      setSearchQuery(searchInputQuery);
    }
  };

  const handleFollowsSearchSubmit = () => {
    setSearchQuery(searchInputQuery);
  };

  const openConfirmDialog = (followId: string, action: 'unfollow' | 'block' | 'unblock' | 'accept' | 'decline') => {
    setSelectedFollow(followId);
    setConfirmAction(action);
    setShowConfirmDialog(true);
  };

  const handleUserClick = (username: string) => {
    router.push(`/profile/${username}`);
  };

  const getFollowStatusBadge = (status: string) => {
    switch (status) {
      case 'mutual':
        return <Badge variant="default" className="bg-pink-600"><Heart className="h-3 w-3 mr-1" />Mutual</Badge>;
      case 'following':
        return <Badge variant="outline" className="text-blue-600">Following</Badge>;
      case 'followed_by':
        return <Badge variant="outline" className="text-green-600">Follows you</Badge>;
      case 'blocked':
        return <Badge variant="destructive">Blocked</Badge>;
      case 'blocked_by':
        return <Badge variant="secondary">Blocks you</Badge>;
      default:
        return null;
    }
  };

  const renderSkeletonCard = () => (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden h-[76px]">
      <div className="p-3 h-full">
        <div className="flex items-center justify-between gap-3 h-full">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <Skeleton className="h-12 w-12 rounded-full flex-shrink-0" />
            <div className="flex-1 min-w-0 space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <Skeleton className="h-7 w-10 rounded-lg" />
          </div>
        </div>
      </div>
    </div>
  );

  const renderFollowCard = (follow: any, type: string) => (
    <motion.div
      key={follow.user_id || follow.id}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      whileHover={{ y: -1 }}
      transition={{ duration: 0.15 }}
      className="bg-white rounded-xl border border-gray-100 hover:border-gray-300 shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden group h-[76px]"
    >
      <div className="p-3 h-full">
        <div className="flex items-center justify-between gap-3 h-full">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className="relative flex-shrink-0 cursor-pointer" onClick={() => handleUserClick(follow.username)}>
              <Avatar className="h-12 w-12 ring-1 ring-gray-200 hover:ring-2 hover:ring-blue-400 transition-all">
                <AvatarImage src={follow.avatar_url} className="object-cover" />
                <AvatarFallback className="bg-gradient-to-br from-blue-400 to-purple-500 text-white font-bold text-base">
                  {(follow.fullname || follow.username || "U").charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              {follow.is_online && (
                <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-green-500 border-2 border-white rounded-full"></div>
              )}
            </div>
            <div className="flex-1 min-w-0 cursor-pointer" onClick={() => handleUserClick(follow.username)}>
              <div className="flex items-center gap-1.5">
                <h4 className="font-semibold text-sm text-gray-900 break-words line-clamp-1 hover:underline">
                  {follow.fullname || follow.username}
                </h4>
                {follow.is_mutual && (
                  <Heart className="h-3.5 w-3.5 text-pink-500 fill-current flex-shrink-0" />
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <p className="text-xs text-gray-500 break-words line-clamp-1 hover:underline">@{follow.username}</p>
                {type === "followers" && follow.was_mutual && (
                  <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 border-pink-300 text-pink-700 bg-pink-50">
                    Was Friends
                  </Badge>
                )}
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-1.5 flex-shrink-0">
            {type === "following" && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button 
                    variant="outline" 
                    size="sm"
                    className="h-7 px-2 text-xs border-blue-200 text-blue-700 hover:bg-blue-50 rounded-lg"
                  >
                    <UserCheck className="h-3 w-3" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onClick={async () => {
                      try {
                        setActionLoading(true);
                        await unfollowUser(follow.follow_id);
                        toast.success("Unfollowed successfully");
                        refetchFollows();
                        fetchCounts();
                        if (onFollowsChange) onFollowsChange();
                      } catch (error) {
                        toast.error(error instanceof Error ? error.message : "Failed to unfollow");
                      } finally {
                        setActionLoading(false);
                      }
                    }}
                    disabled={actionLoading}
                  >
                    <UserMinus className="h-4 w-4 mr-2" />
                    Unfollow
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => openConfirmDialog(follow.follow_id, 'block')}
                    disabled={actionLoading}
                    className="text-red-600"
                  >
                    <Shield className="h-4 w-4 mr-2" />
                    Block
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {type === "followers" && (
              <>
                <Button
                  size="sm"
                  onClick={() => handleSearchFollow(follow.user_id)}
                  disabled={actionLoading}
                  className="h-7 px-2 text-xs bg-green-500 hover:bg-green-600 text-white rounded-lg"
                >
                  <UserPlus className="h-3 w-3" />
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button 
                      variant="ghost" 
                      size="sm"
                      className="h-7 w-7 p-0 hover:bg-gray-100 rounded-lg"
                    >
                      <MoreVertical className="h-3.5 w-3.5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onClick={() => openConfirmDialog(follow.follow_id, 'unfollow')}
                      disabled={actionLoading}
                    >
                      <UserMinus className="h-4 w-4 mr-2" />
                      Remove
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => openConfirmDialog(follow.follow_id, 'block')}
                      disabled={actionLoading}
                      className="text-red-600"
                    >
                      <Shield className="h-4 w-4 mr-2" />
                      Block
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            )}

            {type === "friends" && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button 
                    variant="outline" 
                    size="sm"
                    className="h-7 px-2 text-xs border-pink-200 text-pink-700 hover:bg-pink-50 rounded-lg"
                  >
                    <Heart className="h-3 w-3 fill-current" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onClick={async () => {
                      try {
                        setActionLoading(true);
                        await unfollowUser(follow.follow_id);
                        toast.success("Unfollowed successfully");
                        refetchFollows();
                        fetchCounts();
                        if (onFollowsChange) onFollowsChange();
                      } catch (error) {
                        toast.error(error instanceof Error ? error.message : "Failed to unfollow");
                      } finally {
                        setActionLoading(false);
                      }
                    }}
                    disabled={actionLoading}
                  >
                    <UserMinus className="h-4 w-4 mr-2" />
                    Unfriend
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => openConfirmDialog(follow.follow_id, 'block')}
                    disabled={actionLoading}
                    className="text-red-600"
                  >
                    <Shield className="h-4 w-4 mr-2" />
                    Block
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {type === "blocked" && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => openConfirmDialog(follow.follow_id, 'unblock')}
                disabled={actionLoading}
                className="h-7 px-2 text-xs border-gray-200 text-gray-700 hover:bg-gray-50 rounded-lg"
              >
                <ShieldCheck className="h-3 w-3" />
              </Button>
            )}

            {type === "search" && (
              <div>
                {(follow.follow_status === "none") && (
                  <Button
                    size="sm"
                    onClick={() => handleSearchFollow(follow.id)}
                    disabled={actionLoading}
                    className="h-7 px-2 text-xs bg-purple-500 hover:bg-purple-600 text-white rounded-lg"
                  >
                    <UserPlus className="h-3 w-3" />
                  </Button>
                )}
                {follow.follow_status !== "none" && getFollowStatusBadge(follow.follow_status)}
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );

  const getConfirmDialogContent = () => {
    switch (confirmAction) {
      case 'unfollow':
        return {
          title: "Unfollow User",
          description: "Are you sure you want to unfollow this user? You can always follow them again later.",
          action: "Unfollow"
        };
      case 'block':
        return {
          title: "Block User",
          description: "Are you sure you want to block this user? They won't be able to find your profile or interact with you.",
          action: "Block"
        };
      case 'unblock':
        return {
          title: "Unblock User", 
          description: "Are you sure you want to unblock this user? They will be able to interact with you again.",
          action: "Unblock"
        };
      case 'accept':
        return {
          title: "Accept Follow Request",
          description: "Accept this follow request? They will be able to see your posts and activity.",
          action: "Accept"
        };
      case 'decline':
        return {
          title: "Decline Follow Request",
          description: "Decline this follow request? You can always accept it later if they send another request.",
          action: "Decline"
        };
    }
  };

  const dialogContent = getConfirmDialogContent();

  return (
    <Card className="w-full mx-auto border-0 shadow-lg rounded-2xl bg-white hover:shadow-xl transition-all duration-300">
      <CardContent className="p-2">
        <Tabs value={activeTab} onValueChange={handleTabChange}>
            <TabsList className="flex md:grid md:grid-cols-4 bg-white/90 backdrop-blur-sm rounded-2xl p-1.5 w-full h-auto border border-gray-200/50 shadow-lg mb-2">
            <TabsTrigger 
              value="followers" 
                className="group flex-1 md:flex-none flex items-center justify-center gap-1.5 px-2 md:px-3 py-3 rounded-xl data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:to-purple-600 data-[state=active]:shadow-lg text-gray-600 hover:text-gray-900 hover:bg-white/60 transition-all duration-300 font-semibold"
            >
                <span className="text-xs sm:text-sm truncate group-data-[state=active]:text-white">Followers</span>
            </TabsTrigger>

            <TabsTrigger 
              value="following"
                className="group flex-1 md:flex-none flex items-center justify-center gap-1.5 px-2 md:px-3 py-3 rounded-xl data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:to-purple-600 data-[state=active]:shadow-lg text-gray-600 hover:text-gray-900 hover:bg-white/60 transition-all duration-300 font-semibold"
            >
                <span className="text-xs sm:text-sm truncate group-data-[state=active]:text-white">Following</span>
            </TabsTrigger>

            <TabsTrigger 
              value="friends"
                className="group flex-1 md:flex-none flex items-center justify-center gap-1.5 px-2 md:px-3 py-3 rounded-xl data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:to-purple-600 data-[state=active]:shadow-lg text-gray-600 hover:text-gray-900 hover:bg-white/60 transition-all duration-300 font-semibold"
            >
                <span className="text-xs sm:text-sm truncate group-data-[state=active]:text-white">Friends</span>
            </TabsTrigger>

            <TabsTrigger 
              value="search"
                className="group flex-shrink-0 w-12 md:flex-none md:w-auto flex items-center justify-center gap-1.5 px-2 md:px-3 py-3 rounded-xl data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:to-purple-600 data-[state=active]:shadow-lg text-gray-600 hover:text-gray-900 hover:bg-white/60 transition-all duration-300 font-semibold"
            >
                {/* Mobile: Icon only */}
                <UserRoundPlus className="h-4 w-4 md:hidden group-data-[state=active]:text-white" />
                {/* Desktop: Text only */}
                <span className="hidden md:block text-xs sm:text-sm truncate group-data-[state=active]:text-white">Find People</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="followers" className="space-y-4" key="followers-tab">
            <div className="bg-white/50 backdrop-blur-sm border border-gray-200/50 rounded-2xl p-3 md:p-4 shadow-sm">
              <div className="flex items-center gap-2 md:gap-3">
              <div className="relative flex-1">
                  <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <Input
                    placeholder="Search followers..."
                  value={searchInputQuery}
                  onChange={(e) => setSearchInputQuery(e.target.value)}
                  onKeyDown={handleFollowsSearchKeyDown}
                    className="pl-10 md:pl-11 pr-3 md:pr-4 h-10 md:h-11 text-sm rounded-xl border-gray-300/50 bg-gray-50/80 hover:bg-white focus:bg-white focus:border-purple-400 focus:ring-2 focus:ring-purple-100 transition-all duration-200 placeholder:text-gray-500"
                />
              </div>
              <Button
                onClick={handleFollowsSearchSubmit}
                disabled={searchInputQuery.length < 1}
                  className="h-10 md:h-11 px-3 md:px-4 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white rounded-xl shadow-md hover:shadow-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Search className="h-4 w-4" />
              </Button>
              </div>
            </div>
            
            {searchInputQuery && !searchQuery && (
              <div className="text-sm text-gray-500 text-center">
                Press Enter or click search button to search
              </div>
            )}

                {followsLoading ? (
                   <div className="text-center py-12">
                   <div className="relative mx-auto w-16 h-16 mb-4">
                     <div className="absolute inset-0 rounded-full border-4 border-green-100"></div>
                     <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-green-500 animate-spin"></div>
                   </div>
                   <p className="text-gray-600 font-medium">Loading followers...</p>
                   <p className="text-gray-400 text-sm mt-1">Please wait a moment</p>
                 </div>
                ) : follows.length === 0 ? (
              
                   <div className="text-center py-16">
                   <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-full w-24 h-24 flex items-center justify-center mx-auto mb-6">
                     <Users className="h-12 w-12 text-green-500" />
                   </div>
                   <h3 className="text-xl font-bold text-gray-800 mb-2">
                     {searchQuery ? "No Results Found" : "No Following Yet"}
                   </h3>
                   <p className="text-gray-500">
                     {searchQuery ? "No followers found matching your search" : "Share your profile to get followers"}
                   </p>
                 </div>
                ) : (
              <div className="space-y-2 max-h-[336px] overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-gray-100 [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-thumb]:bg-gray-300 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:hover:bg-gray-400">
                {follows.map((follow) => renderFollowCard(follow, "followers"))}
              </div>
                )}
          </TabsContent>

          <TabsContent value="following" className="space-y-4" key="following-tab">
            <div className="bg-white/50 backdrop-blur-sm border border-gray-200/50 rounded-2xl p-3 md:p-4 shadow-sm">
              <div className="flex items-center gap-2 md:gap-3">
              <div className="relative flex-1">
                  <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <Input
                    placeholder="Search following..."
                  value={searchInputQuery}
                  onChange={(e) => setSearchInputQuery(e.target.value)}
                  onKeyDown={handleFollowsSearchKeyDown}
                    className="pl-10 md:pl-11 pr-3 md:pr-4 h-10 md:h-11 text-sm rounded-xl border-gray-300/50 bg-gray-50/80 hover:bg-white focus:bg-white focus:border-purple-400 focus:ring-2 focus:ring-purple-100 transition-all duration-200 placeholder:text-gray-500"
                />
              </div>
              <Button
                onClick={handleFollowsSearchSubmit}
                disabled={searchInputQuery.length < 1}
                  className="h-10 md:h-11 px-3 md:px-4 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white rounded-xl shadow-md hover:shadow-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Search className="h-4 w-4" />
              </Button>
              </div>
            </div>
            
            {searchInputQuery && !searchQuery && (
              <div className="text-sm text-gray-500 text-center">
                Press Enter or click search button to search
              </div>
            )}

                {followsLoading ? (
                  <div className="space-y-2 max-h-[336px] overflow-y-auto pr-1">
                    {Array.from({ length: 4 }).map((_, index) => (
                      <div key={index}>
                        {renderSkeletonCard()}
                      </div>
                    ))}
                  </div>
                ) : follows.length === 0 ? (
                      <div className="text-center py-16">
                      <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-full w-24 h-24 flex items-center justify-center mx-auto mb-6">
                        <Users className="h-12 w-12 text-blue-500" />
                      </div>
                      <h3 className="text-xl font-bold text-gray-800 mb-2">
                        {searchQuery ? "No Results Found" : "Start Following People"}
                      </h3>
                      <p className="text-gray-500 mb-4">
                        {searchQuery ? "No one found matching your search" : "You're not followers anyone yet"}
                      </p>
                      {!searchQuery && (
                        <Button 
                      onClick={() => handleTabChange('search')}
                          className="bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white rounded-xl shadow-md hover:shadow-lg transition-all duration-200"
                        >
                          <Search className="h-4 w-4 mr-2" />
                          Find People
                        </Button>
                      )}
                    </div>
                ) : (
              <div className="space-y-2 max-h-[336px] overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-gray-100 [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-thumb]:bg-gray-300 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:hover:bg-gray-400">
                {follows.map((follow) => renderFollowCard(follow, "following"))}
              </div>
                )}
          </TabsContent>

          <TabsContent value="friends" className="space-y-4" key="friends-tab">
            <div className="bg-white/50 backdrop-blur-sm border border-gray-200/50 rounded-2xl p-3 md:p-4 shadow-sm">
              <div className="flex items-center gap-2 md:gap-3">
              <div className="relative flex-1">
                  <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <Input
                    placeholder="Search friends..."
                  value={searchInputQuery}
                  onChange={(e) => setSearchInputQuery(e.target.value)}
                  onKeyDown={handleFollowsSearchKeyDown}
                    className="pl-10 md:pl-11 pr-3 md:pr-4 h-10 md:h-11 text-sm rounded-xl border-gray-300/50 bg-gray-50/80 hover:bg-white focus:bg-white focus:border-purple-400 focus:ring-2 focus:ring-purple-100 transition-all duration-200 placeholder:text-gray-500"
                />
              </div>
              <Button
                onClick={handleFollowsSearchSubmit}
                disabled={searchInputQuery.length < 1}
                  className="h-10 md:h-11 px-3 md:px-4 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white rounded-xl shadow-md hover:shadow-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Search className="h-4 w-4" />
              </Button>
              </div>
            </div>
            
            {searchInputQuery && !searchQuery && (
              <div className="text-sm text-gray-500 text-center">
                Press Enter or click search button to search
              </div>
            )}

                {followsLoading ? (
                  <div className="space-y-2 max-h-[336px] overflow-y-auto pr-1">
                    {Array.from({ length: 4 }).map((_, index) => (
                      <div key={index}>
                        {renderSkeletonCard()}
                      </div>
                    ))}
                  </div>
                ) : follows.length === 0 ? (
                  <div className="text-center py-16">
                    <div className="bg-gradient-to-br from-pink-50 to-rose-100 rounded-full w-24 h-24 flex items-center justify-center mx-auto mb-6">
                      <Heart className="h-12 w-12 text-pink-500 fill-current" />
                    </div>
                    <h3 className="text-xl font-bold text-gray-800 mb-2">
                      {searchQuery ? "No Results Found" : "No Friends Yet"}
                    </h3>
                    <p className="text-gray-500 mb-2">
                      {searchQuery ? "No friends found matching your search" : "Connect with people to make friends"}
                    </p>
                    <p className="text-sm text-gray-400">
                      Friends are people who follow each other
                    </p>
                  </div>
                ) : (
              <div className="space-y-2 max-h-[336px] overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-gray-100 [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-thumb]:bg-gray-300 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:hover:bg-gray-400">
                {follows.map((follow) => renderFollowCard(follow, "friends"))}
              </div>
            )}
          </TabsContent>


          <TabsContent value="search" className="space-y-4" key="search-tab">
            <div className="bg-white/50 backdrop-blur-sm border border-gray-200/50 rounded-2xl p-3 md:p-4 shadow-sm">
              <div className="flex items-center gap-2 md:gap-3">
              <div className="relative flex-1">
                  <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <Input
                    placeholder="Search users to follow..."
                  value={userSearchQuery}
                  onChange={(e) => handleUserSearchChange(e.target.value)}
                  onKeyDown={handleUserSearchKeyDown}
                    className="pl-10 md:pl-11 pr-3 md:pr-4 h-10 md:h-11 text-sm rounded-xl border-gray-300/50 bg-gray-50/80 hover:bg-white focus:bg-white focus:border-purple-400 focus:ring-2 focus:ring-purple-100 transition-all duration-200 placeholder:text-gray-500"
                />
              </div>
              <Button
                onClick={handleUserSearchSubmit}
                disabled={userSearchQuery.length < 2}
                  className="h-10 md:h-11 px-3 md:px-4 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white rounded-xl shadow-md hover:shadow-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Search className="h-4 w-4" />
              </Button>
              </div>
            </div>

                {searchLoading ? (
                  <div className="space-y-2 max-h-[336px] overflow-y-auto pr-1">
                    {Array.from({ length: 4 }).map((_, index) => (
                      <div key={index}>
                        {renderSkeletonCard()}
                      </div>
                    ))}
                  </div>
                ) : searchResults.length === 0 ? (
                  <div className="text-center py-16">
                    <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-full w-24 h-24 flex items-center justify-center mx-auto mb-6">
                      <Search className="h-12 w-12 text-purple-500" />
                    </div>
                    <h3 className="text-xl font-bold text-gray-800 mb-2">
                      {userSearchQuery ? "No Users Found" : "Find New People"}
                    </h3>
                    <p className="text-gray-500">
                      {userSearchQuery ? "Try a different search term" : "Start typing to search for people"}
                    </p>
                  </div>
                ) : (
              <div className="space-y-2 max-h-[336px] overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-gray-100 [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-thumb]:bg-gray-300 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:hover:bg-gray-400">
                {searchResults.map((user) => renderFollowCard(user, "search"))}
              </div>
                )}
          </TabsContent>
        </Tabs>

        {/* Confirm Action Dialog */}
        {/* Unfollow Confirmation Dialog */}
        <AlertDialog open={showUnfollowDialog} onOpenChange={setShowUnfollowDialog}>
          <AlertDialogContent className="rounded-2xl">
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-orange-500" />
                Unfollow @{selectedUser?.username}?
              </AlertDialogTitle>
              <AlertDialogDescription asChild>
                <div className="space-y-2">
                  <p>Mereka tidak akan tahu bahwa kamu unfollow.</p>
                  {selectedUser?.is_mutual && (
                    <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                      <p className="text-sm text-blue-900 font-medium flex items-center gap-2">
                        <Info className="h-4 w-4" />
                        Karena mereka masih follow kamu, mereka akan pindah ke tab <strong>Followers</strong>.
                      </p>
                    </div>
                  )}
                  {selectedUser?.is_friend && (
                    <div className="mt-3 p-3 bg-pink-50 border border-pink-200 rounded-lg">
                      <p className="text-sm text-pink-900 font-medium flex items-center gap-2">
                        <Heart className="h-4 w-4" />
                        Kalian saat ini mutual friends. Setelah unfollow, status friends akan hilang.
                      </p>
                    </div>
                  )}
                </div>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={actionLoading}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleConfirmUnfollow}
                disabled={actionLoading}
                className="bg-orange-500 hover:bg-orange-600"
              >
                {actionLoading ? (
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    Unfollowing...
                  </div>
                ) : (
                  "Unfollow"
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
          <DialogContent className="rounded-2xl border-0 shadow-2xl">
            <DialogHeader className="text-center pb-4">
              <DialogTitle className="text-2xl font-bold text-gray-800">{dialogContent.title}</DialogTitle>
              <DialogDescription className="text-gray-600 text-base leading-relaxed mt-2">
                {dialogContent.description}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="flex gap-3 pt-4">
              <Button
                variant="outline"
                onClick={() => setShowConfirmDialog(false)}
                disabled={actionLoading}
                className="flex-1 h-12 rounded-xl border-gray-200 hover:bg-gray-50 transition-all duration-200"
              >
                Cancel
              </Button>
              <Button
                variant={confirmAction === 'block' || confirmAction === 'decline' ? "destructive" : "default"}
                onClick={() => handleFollowAction(confirmAction)}
                disabled={actionLoading}
                className={`flex-1 h-12 rounded-xl shadow-md hover:shadow-lg transition-all duration-200 ${
                  confirmAction === 'block' || confirmAction === 'decline' 
                    ? 'bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700' 
                    : 'bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700'
                }`}
              >
                {actionLoading ? (
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    {dialogContent.action}ing...
                  </div>
                ) : (
                  dialogContent.action
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}

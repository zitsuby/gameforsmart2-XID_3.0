"use client";

import { useState } from "react";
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
  Shield,
  ShieldCheck,
  MoreVertical,
  Heart,
  UserCheck,
  UserX,
  Clock,
} from "lucide-react";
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
import { useFollows, useUserSearch } from "@/hooks/use-follows";
import { formatTimeAgo } from "@/lib/utils";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/auth-context";

interface FollowsListProps {
  onClose?: () => void;
  onFollowsChange?: () => void;
}

export function FollowsList({ onClose, onFollowsChange }: FollowsListProps) {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState("following");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchInputQuery, setSearchInputQuery] = useState("");
  const [userSearchQuery, setUserSearchQuery] = useState("");
  const [selectedFollow, setSelectedFollow] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'unfollow' | 'block' | 'unblock' | 'accept' | 'decline'>('unfollow');

  // Follows hooks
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
    type: activeTab as any,
    search: searchQuery,
    page: 1,
    limit: 20,
    autoRefresh: false,
  });

  // User search hook
  const {
    results: searchResults,
    loading: searchLoading,
    error: searchError,
    searchUsers,
    clearResults,
    followUser: searchFollowUser,
  } = useUserSearch();

  const handleFollowAction = async (action: 'unfollow' | 'block' | 'unblock' | 'accept' | 'decline') => {
    if (!selectedFollow) return;

    try {
      setActionLoading(true);
      
      if (action === 'unfollow') {
        await unfollowUser(selectedFollow);
        toast.success("Unfollowed successfully");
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

  const renderFollowCard = (follow: any, type: string) => (
    <motion.div
      key={follow.user_id || follow.id}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      whileHover={{ y: -2, scale: 1.01 }}
      transition={{ duration: 0.2 }}
      className="bg-white rounded-2xl border border-gray-100 hover:border-gray-200 shadow-md hover:shadow-xl transition-all duration-300 overflow-hidden group"
    >
      <div className="p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="relative">
              <Avatar className="h-14 w-14 ring-2 ring-white shadow-lg">
                <AvatarImage src={follow.avatar_url} className="object-cover" />
                <AvatarFallback className="bg-gradient-to-br from-blue-400 to-purple-500 text-white font-bold text-lg">
                  {(follow.fullname || follow.username || "U").charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              {follow.is_online && (
                <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-green-500 border-3 border-white rounded-full shadow-sm">
                  <div className="w-full h-full bg-green-400 rounded-full animate-pulse"></div>
                </div>
              )}
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <h4 className="font-bold text-lg text-gray-900 group-hover:text-blue-900 transition-colors">
                  {follow.fullname || follow.username}
                </h4>
                {follow.is_mutual && (
                  <div className="flex items-center">
                    <Heart className="h-4 w-4 text-pink-500 fill-current" />
                  </div>
                )}
              </div>
              <p className="text-sm text-gray-500 mb-2">@{follow.username}</p>
              
              <div className="flex flex-wrap gap-2 mb-2">
                {follow.is_mutual && (
                  <Badge className="bg-gradient-to-r from-pink-500 to-rose-500 text-white border-0 text-xs px-2 py-1">
                    <Heart className="h-3 w-3 mr-1 fill-current" />
                    Mutual
                  </Badge>
                )}
                {follow.is_online && (
                  <Badge className="bg-gradient-to-r from-green-500 to-emerald-500 text-white border-0 text-xs px-2 py-1">
                    Online
                  </Badge>
                )}
              </div>

              <div className="text-xs text-gray-400 space-y-1">
                {follow.last_active && (
                  <p className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    Last active {formatTimeAgo(follow.last_active)}
                  </p>
                )}
                {follow.followed_at && (
                  <p className="flex items-center gap-1">
                    <UserCheck className="h-3 w-3" />
                    {type === 'following' ? 'Following since' : 'Followed since'} {formatTimeAgo(follow.followed_at)}
                  </p>
                )}
                {follow.blocked_at && (
                  <p className="flex items-center gap-1">
                    <Shield className="h-3 w-3" />
                    Blocked {formatTimeAgo(follow.blocked_at)}
                  </p>
                )}
              </div>
            </div>
          </div>
          
          <div className="flex items-center space-x-3">
            {type === "following" && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button 
                    variant="outline" 
                    size="sm"
                    className="bg-gradient-to-r from-blue-50 to-blue-100 border-blue-200 text-blue-700 hover:from-blue-100 hover:to-blue-200 hover:border-blue-300 transition-all duration-200 rounded-xl"
                  >
                    <UserMinus className="h-4 w-4 mr-2" />
                    Following
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onClick={() => openConfirmDialog(follow.follow_id, 'unfollow')}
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
                    Block User
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {type === "followers" && (
              <div className="flex space-x-2">
                <Button
                  size="sm"
                  onClick={() => handleSearchFollow(follow.user_id)}
                  disabled={actionLoading}
                  className="bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white rounded-xl shadow-md hover:shadow-lg transition-all duration-200"
                >
                  <UserPlus className="h-4 w-4 mr-2" />
                  Follow Back
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button 
                      variant="ghost" 
                      size="sm"
                      className="hover:bg-gray-100 rounded-xl transition-colors duration-200"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onClick={() => openConfirmDialog(follow.follow_id, 'unfollow')}
                      disabled={actionLoading}
                    >
                      <UserMinus className="h-4 w-4 mr-2" />
                      Remove Follower
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => openConfirmDialog(follow.follow_id, 'block')}
                      disabled={actionLoading}
                      className="text-red-600"
                    >
                      <Shield className="h-4 w-4 mr-2" />
                      Block User
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            )}

            {type === "friends" && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button 
                    variant="outline" 
                    size="sm"
                    className="bg-gradient-to-r from-pink-50 to-rose-50 border-pink-200 text-pink-700 hover:from-pink-100 hover:to-rose-100 hover:border-pink-300 transition-all duration-200 rounded-xl"
                  >
                    <Heart className="h-4 w-4 mr-2 fill-current" />
                    Friends
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onClick={() => openConfirmDialog(follow.follow_id, 'unfollow')}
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
                    Block User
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
                className="bg-gradient-to-r from-gray-50 to-gray-100 border-gray-200 text-gray-700 hover:from-gray-100 hover:to-gray-200 hover:border-gray-300 transition-all duration-200 rounded-xl"
              >
                <ShieldCheck className="h-4 w-4 mr-2" />
                Unblock
              </Button>
            )}

            {type === "search" && (
              <div>
                {(follow.follow_status === "none") && (
                  <Button
                    size="sm"
                    onClick={() => handleSearchFollow(follow.id)}
                    disabled={actionLoading}
                    className="bg-gradient-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 text-white rounded-xl shadow-md hover:shadow-lg transition-all duration-200"
                  >
                    <UserPlus className="h-4 w-4 mr-2" />
                    Follow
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
    <Card className="w-full max-w-4xl mx-auto border-0 shadow-lg rounded-2xl bg-white hover:shadow-xl transition-all duration-300">
      <CardHeader className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-t-2xl border-b border-gray-100">
        <CardTitle className="flex items-center space-x-3 text-xl text-gray-800">
          <div className="h-10 w-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center">
            <Users className="h-5 w-5 text-white" />
          </div>
          <span className="font-bold">Friends & Connections</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-5 bg-gray-50 rounded-xl p-1 mb-6">
            <TabsTrigger 
              value="following" 
              className="data-[state=active]:bg-white data-[state=active]:shadow-md data-[state=active]:text-blue-600 rounded-lg transition-all duration-200"
            >
              Following
            </TabsTrigger>
            <TabsTrigger 
              value="followers"
              className="data-[state=active]:bg-white data-[state=active]:shadow-md data-[state=active]:text-green-600 rounded-lg transition-all duration-200"
            >
              Followers
            </TabsTrigger>
            <TabsTrigger 
              value="friends"
              className="data-[state=active]:bg-white data-[state=active]:shadow-md data-[state=active]:text-pink-600 rounded-lg transition-all duration-200"
            >
              Friends
            </TabsTrigger>
            <TabsTrigger 
              value="blocked"
              className="data-[state=active]:bg-white data-[state=active]:shadow-md data-[state=active]:text-red-600 rounded-lg transition-all duration-200"
            >
              Blocked
            </TabsTrigger>
            <TabsTrigger 
              value="search"
              className="data-[state=active]:bg-white data-[state=active]:shadow-md data-[state=active]:text-purple-600 rounded-lg transition-all duration-200"
            >
              Find People
            </TabsTrigger>
          </TabsList>

          <TabsContent value="following" className="space-y-4">
            <div className="flex items-center space-x-3 mb-6">
              <div className="relative flex-1">
                <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
                <Input
                  placeholder="Search people you follow..."
                  value={searchInputQuery}
                  onChange={(e) => setSearchInputQuery(e.target.value)}
                  onKeyDown={handleFollowsSearchKeyDown}
                  className="pl-12 h-12 rounded-xl border-gray-200 bg-gray-50 focus:bg-white focus:border-blue-300 transition-all duration-200"
                />
              </div>
              <Button
                onClick={handleFollowsSearchSubmit}
                disabled={searchInputQuery.length < 1}
                className="h-12 px-6 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 rounded-xl shadow-md hover:shadow-lg transition-all duration-200"
              >
                <Search className="h-5 w-5" />
              </Button>
            </div>
            
            {searchInputQuery && !searchQuery && (
              <div className="text-sm text-gray-500 text-center">
                Press Enter or click search button to search
              </div>
            )}

            <div className="space-y-2">
              <AnimatePresence>
                {followsLoading ? (
                  <div className="text-center py-12">
                    <div className="relative mx-auto w-16 h-16 mb-4">
                      <div className="absolute inset-0 rounded-full border-4 border-blue-100"></div>
                      <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-blue-500 animate-spin"></div>
                    </div>
                    <p className="text-gray-600 font-medium">Loading following...</p>
                    <p className="text-gray-400 text-sm mt-1">Please wait a moment</p>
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
                      {searchQuery ? "No one found matching your search" : "You're not following anyone yet"}
                    </p>
                    {!searchQuery && (
                      <Button 
                        onClick={() => setActiveTab('search')}
                        className="bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white rounded-xl shadow-md hover:shadow-lg transition-all duration-200"
                      >
                        <Search className="h-4 w-4 mr-2" />
                        Find People
                      </Button>
                    )}
                  </div>
                ) : (
                  follows.map((follow) => renderFollowCard(follow, "following"))
                )}
              </AnimatePresence>
            </div>
          </TabsContent>

          <TabsContent value="followers" className="space-y-4">
            <div className="flex items-center space-x-3 mb-6">
              <div className="relative flex-1">
                <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
                <Input
                  placeholder="Search your followers..."
                  value={searchInputQuery}
                  onChange={(e) => setSearchInputQuery(e.target.value)}
                  onKeyDown={handleFollowsSearchKeyDown}
                  className="pl-12 h-12 rounded-xl border-gray-200 bg-gray-50 focus:bg-white focus:border-green-300 transition-all duration-200"
                />
              </div>
              <Button
                onClick={handleFollowsSearchSubmit}
                disabled={searchInputQuery.length < 1}
                className="h-12 px-6 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 rounded-xl shadow-md hover:shadow-lg transition-all duration-200"
              >
                <Search className="h-5 w-5" />
              </Button>
            </div>
            
            {searchInputQuery && !searchQuery && (
              <div className="text-sm text-gray-500 text-center">
                Press Enter or click search button to search
              </div>
            )}

            <div className="space-y-2">
              <AnimatePresence>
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
                      {searchQuery ? "No Results Found" : "No Followers Yet"}
                    </h3>
                    <p className="text-gray-500">
                      {searchQuery ? "No followers found matching your search" : "Share your profile to get followers"}
                    </p>
                  </div>
                ) : (
                  follows.map((follow) => renderFollowCard(follow, "followers"))
                )}
              </AnimatePresence>
            </div>
          </TabsContent>

          <TabsContent value="friends" className="space-y-4">
            <div className="flex items-center space-x-3 mb-6">
              <div className="relative flex-1">
                <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
                <Input
                  placeholder="Search friends..."
                  value={searchInputQuery}
                  onChange={(e) => setSearchInputQuery(e.target.value)}
                  onKeyDown={handleFollowsSearchKeyDown}
                  className="pl-12 h-12 rounded-xl border-gray-200 bg-gray-50 focus:bg-white focus:border-pink-300 transition-all duration-200"
                />
              </div>
              <Button
                onClick={handleFollowsSearchSubmit}
                disabled={searchInputQuery.length < 1}
                className="h-12 px-6 bg-gradient-to-r from-pink-500 to-pink-600 hover:from-pink-600 hover:to-pink-700 rounded-xl shadow-md hover:shadow-lg transition-all duration-200"
              >
                <Search className="h-5 w-5" />
              </Button>
            </div>
            
            {searchInputQuery && !searchQuery && (
              <div className="text-sm text-gray-500 text-center">
                Press Enter or click search button to search
              </div>
            )}

            <div className="space-y-2">
              <AnimatePresence>
                {followsLoading ? (
                  <div className="text-center py-12">
                    <div className="relative mx-auto w-16 h-16 mb-4">
                      <div className="absolute inset-0 rounded-full border-4 border-pink-100"></div>
                      <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-pink-500 animate-spin"></div>
                    </div>
                    <p className="text-gray-600 font-medium">Loading friends...</p>
                    <p className="text-gray-400 text-sm mt-1">Please wait a moment</p>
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
                  follows.map((follow) => renderFollowCard(follow, "friends"))
                )}
              </AnimatePresence>
            </div>
          </TabsContent>

          <TabsContent value="blocked" className="space-y-4">
            <div className="flex items-center space-x-3 mb-6">
              <div className="relative flex-1">
                <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
                <Input
                  placeholder="Search blocked users..."
                  value={searchInputQuery}
                  onChange={(e) => setSearchInputQuery(e.target.value)}
                  onKeyDown={handleFollowsSearchKeyDown}
                  className="pl-12 h-12 rounded-xl border-gray-200 bg-gray-50 focus:bg-white focus:border-red-300 transition-all duration-200"
                />
              </div>
              <Button
                onClick={handleFollowsSearchSubmit}
                disabled={searchInputQuery.length < 1}
                className="h-12 px-6 bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 rounded-xl shadow-md hover:shadow-lg transition-all duration-200"
              >
                <Search className="h-5 w-5" />
              </Button>
            </div>
            
            {searchInputQuery && !searchQuery && (
              <div className="text-sm text-gray-500 text-center">
                Press Enter or click search button to search
              </div>
            )}

            <div className="space-y-2">
              <AnimatePresence>
                {followsLoading ? (
                  <div className="text-center py-12">
                    <div className="relative mx-auto w-16 h-16 mb-4">
                      <div className="absolute inset-0 rounded-full border-4 border-red-100"></div>
                      <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-red-500 animate-spin"></div>
                    </div>
                    <p className="text-gray-600 font-medium">Loading blocked users...</p>
                    <p className="text-gray-400 text-sm mt-1">Please wait a moment</p>
                  </div>
                ) : follows.length === 0 ? (
                  <div className="text-center py-16">
                    <div className="bg-gradient-to-br from-gray-50 to-gray-100 rounded-full w-24 h-24 flex items-center justify-center mx-auto mb-6">
                      <Shield className="h-12 w-12 text-gray-500" />
                    </div>
                    <h3 className="text-xl font-bold text-gray-800 mb-2">
                      {searchQuery ? "No Results Found" : "No Blocked Users"}
                    </h3>
                    <p className="text-gray-500">
                      {searchQuery ? "No blocked users found matching your search" : "You haven't blocked anyone"}
                    </p>
                  </div>
                ) : (
                  follows.map((follow) => renderFollowCard(follow, "blocked"))
                )}
              </AnimatePresence>
            </div>
          </TabsContent>

          <TabsContent value="search" className="space-y-4">
            <div className="flex items-center space-x-3 mb-6">
              <div className="relative flex-1">
                <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
                <Input
                  placeholder="Search users by username or name..."
                  value={userSearchQuery}
                  onChange={(e) => handleUserSearchChange(e.target.value)}
                  onKeyDown={handleUserSearchKeyDown}
                  className="pl-12 h-12 rounded-xl border-gray-200 bg-gray-50 focus:bg-white focus:border-purple-300 transition-all duration-200"
                />
              </div>
              <Button
                onClick={handleUserSearchSubmit}
                disabled={userSearchQuery.length < 2}
                className="h-12 px-6 bg-gradient-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 rounded-xl shadow-md hover:shadow-lg transition-all duration-200"
              >
                <Search className="h-5 w-5" />
              </Button>
            </div>

            <div className="space-y-2">
              <AnimatePresence>
                {searchLoading ? (
                  <div className="text-center py-12">
                    <div className="relative mx-auto w-16 h-16 mb-4">
                      <div className="absolute inset-0 rounded-full border-4 border-purple-100"></div>
                      <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-purple-500 animate-spin"></div>
                    </div>
                    <p className="text-gray-600 font-medium">Searching...</p>
                    <p className="text-gray-400 text-sm mt-1">Finding people for you</p>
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
                  searchResults.map((user) => renderFollowCard(user, "search"))
                )}
              </AnimatePresence>
            </div>
          </TabsContent>
        </Tabs>

        {/* Confirm Action Dialog */}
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

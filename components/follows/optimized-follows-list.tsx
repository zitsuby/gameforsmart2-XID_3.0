"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { useAuth } from "@/contexts/auth-context";
import { useOptimizedFollows } from "@/hooks/use-optimized-follows";
import { useUserSearch } from "@/hooks/use-follows";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users,
  Search,
  UserPlus,
  UserMinus,
  Shield,
  ShieldOff,
  Check,
  X,
  MoreHorizontal,
  Heart,
  Clock,
  Loader2,
  AlertCircle,
} from "lucide-react";

interface OptimizedFollowsListProps {
  onClose?: () => void;
  onFollowsChange?: () => void;
  counts?: { following: number; followers: number; friends: number };
}

export function OptimizedFollowsList({ onClose, onFollowsChange, counts }: OptimizedFollowsListProps) {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState("following");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchInputQuery, setSearchInputQuery] = useState("");
  const [userSearchQuery, setUserSearchQuery] = useState("");
  const [selectedFollow, setSelectedFollow] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  // Get count for current tab
  const currentCount = counts?.[activeTab as keyof typeof counts] || 0;
  const hasUsers = currentCount > 0;

  // Tab state tracking

  // Optimized follows hook - only fetch if there are users and not in search mode
  const {
    data: follows,
    pagination,
    loading: followsLoading,
    error: followsError,
    refetch: refetchFollows,
  } = useOptimizedFollows({
    type: activeTab === "search" ? "following" : activeTab as any, // Default to following for search tab
    search: searchQuery,
    page: 1,
    limit: 20,
    autoRefresh: false,
    enabled: hasUsers && activeTab !== "search", // Don't fetch follows data in search mode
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

  // Handle tab change
  const handleTabChange = (value: string) => {
    setActiveTab(value);
    setSearchQuery("");
    setSearchInputQuery("");
    clearResults();
  };

  // Handle search
  const handleSearch = useCallback(() => {
    if (activeTab === "search") {
      if (userSearchQuery.trim()) {
        searchUsers(userSearchQuery.trim());
      } else {
        clearResults();
      }
    } else {
      setSearchQuery(searchInputQuery);
    }
  }, [activeTab, userSearchQuery, searchInputQuery, searchUsers, clearResults]);

  // Debounced search effect
  useEffect(() => {
    const timer = setTimeout(() => {
      handleSearch();
    }, 500);

    return () => clearTimeout(timer);
  }, [handleSearch]);

  // Follow action handler
  const handleFollowAction = async (action: string, followId: string, userId?: string) => {
    if (!user?.id) return;

    try {
      setActionLoading(true);
      setSelectedFollow(followId);

      let response;
      switch (action) {
        case 'follow':
          if (!userId) throw new Error('User ID required for follow action');
          response = await fetch('/api/follows', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              followerId: user.id,
              followingId: userId,
            }),
          });
          break;
        case 'unfollow':
          response = await fetch(`/api/follows/${followId}?userId=${user.id}`, {
            method: 'DELETE',
          });
          break;
        case 'block':
          response = await fetch(`/api/follows/${followId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId: user.id,
              action: 'block',
            }),
          });
          break;
        case 'unblock':
          response = await fetch(`/api/follows/${followId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId: user.id,
              action: 'unblock',
            }),
          });
          break;
        default:
          throw new Error('Invalid action');
      }

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `Failed to ${action} user`);
      }

      toast.success(`Successfully ${action}ed user`);
      
      // Refetch data and notify parent
      if (hasUsers) {
        await refetchFollows();
      }
      if (onFollowsChange) {
        onFollowsChange();
      }
      
    } catch (error) {
      console.error(`Error ${action}ing user:`, error);
      toast.error(error instanceof Error ? error.message : `Failed to ${action} user`);
    } finally {
      setActionLoading(false);
      setSelectedFollow(null);
    }
  };

  // Render empty state
  const renderEmptyState = (type: string, count: number) => (
    <div className="flex flex-col items-center justify-center py-12 px-4">
      <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
        <Users className="w-8 h-8 text-gray-400" />
      </div>
      <h3 className="text-lg font-semibold text-gray-900 mb-2">
        No {type} yet
      </h3>
      <p className="text-sm text-gray-500 text-center max-w-sm">
        {type === 'following' && "You're not following anyone yet. Use the search tab to find people to follow."}
        {type === 'followers' && "No one is following you yet. Share your profile to get followers."}
        {type === 'friends' && "You don't have any friends yet. Follow people who follow you back to become friends."}
        {type === 'blocked' && "You haven't blocked anyone."}
      </p>
      <div className="mt-2 text-xs text-gray-400">
        Count: {count}
      </div>
    </div>
  );

  // Render user list
  const renderUserList = () => {
    if (!hasUsers) {
      return renderEmptyState(activeTab, currentCount);
    }

    if (followsLoading) {
      return (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
          <span className="ml-2 text-gray-600">Loading {activeTab}...</span>
        </div>
      );
    }

    if (followsError) {
      return (
        <div className="flex flex-col items-center justify-center py-12">
          <AlertCircle className="w-8 h-8 text-red-500 mb-2" />
          <p className="text-red-600">{followsError}</p>
          <Button 
            onClick={refetchFollows} 
            variant="outline" 
            size="sm" 
            className="mt-2"
          >
            Retry
          </Button>
        </div>
      );
    }

    return (
      <div className="space-y-3">
        {follows.map((follow) => (
          <motion.div
            key={follow.follow_id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center justify-between p-4 rounded-xl bg-gray-50 hover:bg-gray-100 transition-all duration-200"
          >
            <div className="flex items-center space-x-3">
              <div className="relative">
                <Avatar className="h-12 w-12 ring-2 ring-white shadow-sm">
                  <AvatarImage src={follow.avatar_url} className="object-cover" />
                  <AvatarFallback className="bg-gradient-to-br from-blue-400 to-purple-500 text-white font-bold">
                    {(follow.fullname || follow.username || "U").charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                {follow.is_online && (
                  <div className="absolute -bottom-0.5 -right-0.5 w-4 h-4 bg-green-500 border-2 border-white rounded-full">
                    <div className="w-full h-full bg-green-400 rounded-full animate-pulse"></div>
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-bold text-gray-900 truncate">
                  {follow.fullname || follow.username}
                </div>
                <div className="text-xs text-gray-500 truncate">
                  @{follow.username}
                </div>
                {follow.is_mutual && (
                  <Badge className="mt-1 bg-gradient-to-r from-pink-500 to-rose-500 text-white border-0 text-xs">
                    <Heart className="h-3 w-3 mr-1 fill-current" />
                    Friends
                  </Badge>
                )}
              </div>
            </div>
            
            <div className="flex items-center space-x-2">
              {activeTab === 'following' && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleFollowAction('unfollow', follow.follow_id)}
                  disabled={actionLoading && selectedFollow === follow.follow_id}
                  className="text-red-600 border-red-200 hover:bg-red-50"
                >
                  {actionLoading && selectedFollow === follow.follow_id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <UserMinus className="h-4 w-4" />
                  )}
                </Button>
              )}
              
              {activeTab === 'blocked' && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleFollowAction('unblock', follow.follow_id)}
                  disabled={actionLoading && selectedFollow === follow.follow_id}
                  className="text-green-600 border-green-200 hover:bg-green-50"
                >
                  {actionLoading && selectedFollow === follow.follow_id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ShieldOff className="h-4 w-4" />
                  )}
                </Button>
              )}
              
              {(activeTab === 'followers' || activeTab === 'friends') && (
                <div className="flex space-x-1">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleFollowAction('block', follow.follow_id)}
                    disabled={actionLoading && selectedFollow === follow.follow_id}
                    className="text-red-600 border-red-200 hover:bg-red-50"
                  >
                    {actionLoading && selectedFollow === follow.follow_id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Shield className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              )}
            </div>
          </motion.div>
        ))}
      </div>
    );
  };

  return (
    <Card className="w-full max-w-4xl mx-auto border-0 shadow-lg rounded-2xl bg-white hover:shadow-xl transition-all duration-300">
      <CardContent className="pt-6">
        <Tabs value={activeTab} onValueChange={handleTabChange}>
          <TabsList className="grid w-full grid-cols-5 bg-gray-50 rounded-xl p-1 mb-6">
            <TabsTrigger 
              value="following" 
              className="data-[state=active]:bg-white data-[state=active]:shadow-md data-[state=active]:text-blue-600 rounded-lg transition-all duration-200"
            >
              Following
              {counts && <span className="ml-1 text-xs">({counts.following})</span>}
            </TabsTrigger>
            <TabsTrigger 
              value="followers"
              className="data-[state=active]:bg-white data-[state=active]:shadow-md data-[state=active]:text-green-600 rounded-lg transition-all duration-200"
            >
              Followers
              {counts && <span className="ml-1 text-xs">({counts.followers})</span>}
            </TabsTrigger>
            <TabsTrigger 
              value="friends"
              className="data-[state=active]:bg-white data-[state=active]:shadow-md data-[state=active]:text-pink-600 rounded-lg transition-all duration-200"
            >
              Friends
              {counts && <span className="ml-1 text-xs">({counts.friends})</span>}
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
              Search
            </TabsTrigger>
          </TabsList>

          {/* Search Bar */}
          {activeTab !== "search" && hasUsers && (
            <div className="flex items-center space-x-2 mb-6">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <Input
                  type="text"
                  placeholder={`Search ${activeTab}...`}
                  value={searchInputQuery}
                  onChange={(e) => setSearchInputQuery(e.target.value)}
                  className="pl-10 pr-4 h-10 border-2 border-gray-200 focus:border-blue-500 rounded-xl"
                />
              </div>
            </div>
          )}

          {/* Tab Contents */}
          <TabsContent value="following" className="mt-0">
            {renderUserList()}
          </TabsContent>

          <TabsContent value="followers" className="mt-0">
            {renderUserList()}
          </TabsContent>

          <TabsContent value="friends" className="mt-0">
            {renderUserList()}
          </TabsContent>

          <TabsContent value="blocked" className="mt-0">
            {renderUserList()}
          </TabsContent>

          <TabsContent value="search" className="mt-0">
            <div className="space-y-6">
              <div className="flex items-center space-x-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <Input
                    type="text"
                    placeholder="Search users by username or name..."
                    value={userSearchQuery}
                    onChange={(e) => setUserSearchQuery(e.target.value)}
                    className="pl-10 pr-4 h-12 border-2 border-gray-200 focus:border-purple-500 rounded-xl text-base"
                  />
                </div>
              </div>

              {searchLoading && (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-purple-600" />
                  <span className="ml-2 text-gray-600">Searching...</span>
                </div>
              )}

              {searchError && (
                <div className="flex items-center justify-center py-8">
                  <AlertCircle className="w-6 h-6 text-red-500 mr-2" />
                  <span className="text-red-600">{searchError}</span>
                </div>
              )}

              {searchResults.length === 0 && !searchLoading && userSearchQuery && (
                <div className="text-center py-8">
                  <p className="text-gray-500">No users found for "{userSearchQuery}"</p>
                </div>
              )}

              {searchResults.length > 0 && (
                <div className="space-y-3">
                  {searchResults.map((user) => (
                    <motion.div
                      key={user.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex items-center justify-between p-4 rounded-xl bg-gray-50 hover:bg-gray-100 transition-all duration-200"
                    >
                      <div className="flex items-center space-x-3">
                        <Avatar className="h-12 w-12 ring-2 ring-white shadow-sm">
                          <AvatarImage src={user.avatar_url} className="object-cover" />
                          <AvatarFallback className="bg-gradient-to-br from-purple-400 to-pink-500 text-white font-bold">
                            {(user.fullname || user.username || "U").charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-bold text-gray-900 truncate">
                            {user.fullname || user.username}
                          </div>
                          <div className="text-xs text-gray-500 truncate">
                            @{user.username}
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center space-x-2">
                        {!user.is_following && !user.is_blocked && (
                          <Button
                            size="sm"
                            onClick={() => handleFollowAction('follow', '', user.id)}
                            disabled={actionLoading && selectedFollow === user.id}
                            className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700"
                          >
                            {actionLoading && selectedFollow === user.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <UserPlus className="h-4 w-4" />
                            )}
                          </Button>
                        )}
                        
                        {user.is_following && (
                          <Badge className="bg-green-100 text-green-700 border-green-200">
                            Following
                          </Badge>
                        )}
                        
                        {user.is_blocked && (
                          <Badge className="bg-red-100 text-red-700 border-red-200">
                            Blocked
                          </Badge>
                        )}
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}


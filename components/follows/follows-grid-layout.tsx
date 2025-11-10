"use client";

import { useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  Heart, 
  Clock, 
  UserMinus, 
  UserPlus, 
  MoreVertical,
  Grid3x3,
  List,
  Rows
} from "lucide-react";
import { formatTimeAgo } from "@/lib/utils";
import { motion } from "framer-motion";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface FollowUser {
  user_id: string;
  username: string;
  fullname: string;
  avatar_url: string;
  last_active: string;
  is_online: boolean;
  is_mutual?: boolean;
  followed_at?: string;
}

interface FollowsGridLayoutProps {
  follows: FollowUser[];
  type: 'following' | 'followers' | 'friends';
  onUnfollow?: (followId: string) => void;
  onBlock?: (followId: string) => void;
  loading?: boolean;
}

type ViewMode = 'grid' | 'list' | 'compact';

export function FollowsGridLayout({ 
  follows, 
  type, 
  onUnfollow, 
  onBlock,
  loading = false 
}: FollowsGridLayoutProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  // Grid View (3 columns on desktop, 2 on tablet, 1 on mobile)
  const GridCard = ({ follow }: { follow: FollowUser }) => (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.2 }}
      className="bg-white rounded-xl border border-gray-100 hover:border-blue-200 hover:shadow-lg transition-all duration-300 p-4"
    >
      <div className="flex flex-col items-center text-center">
        {/* Avatar */}
        <div className="relative mb-3">
          <Avatar className="h-16 w-16 ring-2 ring-white shadow-md">
            <AvatarImage src={follow.avatar_url} className="object-cover" />
            <AvatarFallback className="bg-gradient-to-br from-blue-400 to-purple-500 text-white font-bold">
              {(follow.fullname || follow.username).charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          {follow.is_online && (
            <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-500 border-2 border-white rounded-full" />
          )}
        </div>

        {/* Name */}
        <div className="mb-2 w-full">
          <h4 className="font-semibold text-sm text-gray-900 truncate">
            {follow.fullname || follow.username}
          </h4>
          <p className="text-xs text-gray-500 truncate">@{follow.username}</p>
        </div>

        {/* Badges */}
        <div className="flex flex-wrap gap-1 justify-center mb-3">
          {follow.is_mutual && (
            <Badge className="bg-pink-500 text-white text-xs px-2 py-0.5">
              <Heart className="h-2.5 w-2.5 mr-0.5 fill-current" />
              Mutual
            </Badge>
          )}
          {follow.is_online && (
            <Badge className="bg-green-500 text-white text-xs px-2 py-0.5">
              Online
            </Badge>
          )}
        </div>

        {/* Actions */}
        <div className="flex gap-2 w-full">
          <Button 
            size="sm" 
            variant="outline"
            className="flex-1 h-8 text-xs rounded-lg"
          >
            View
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="ghost" className="h-8 w-8 p-0">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem>Unfollow</DropdownMenuItem>
              <DropdownMenuItem className="text-red-600">Block</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Last active */}
        {follow.last_active && (
          <p className="text-xs text-gray-400 mt-2 flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {formatTimeAgo(follow.last_active)}
          </p>
        )}
      </div>
    </motion.div>
  );

  // List View (full width, detailed)
  const ListCard = ({ follow }: { follow: FollowUser }) => (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="bg-white rounded-xl border border-gray-100 hover:border-blue-200 hover:shadow-md transition-all duration-300 p-4"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4 flex-1 min-w-0">
          {/* Avatar */}
          <div className="relative flex-shrink-0">
            <Avatar className="h-14 w-14 ring-2 ring-white shadow-md">
              <AvatarImage src={follow.avatar_url} className="object-cover" />
              <AvatarFallback className="bg-gradient-to-br from-blue-400 to-purple-500 text-white font-bold">
                {(follow.fullname || follow.username).charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            {follow.is_online && (
              <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-500 border-2 border-white rounded-full" />
            )}
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h4 className="font-semibold text-base text-gray-900 truncate">
                {follow.fullname || follow.username}
              </h4>
              {follow.is_mutual && (
                <Heart className="h-4 w-4 text-pink-500 fill-current flex-shrink-0" />
              )}
            </div>
            <p className="text-sm text-gray-500 mb-2">@{follow.username}</p>
            
            <div className="flex flex-wrap gap-2">
              {follow.is_mutual && (
                <Badge className="bg-pink-500 text-white text-xs">Mutual</Badge>
              )}
              {follow.is_online && (
                <Badge className="bg-green-500 text-white text-xs">Online</Badge>
              )}
              {follow.last_active && (
                <span className="text-xs text-gray-400 flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {formatTimeAgo(follow.last_active)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 flex-shrink-0 ml-4">
          <Button size="sm" variant="outline" className="rounded-lg">
            View Profile
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="ghost">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem>Unfollow</DropdownMenuItem>
              <DropdownMenuItem className="text-red-600">Block</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </motion.div>
  );

  // Compact View (very condensed, for many users)
  const CompactCard = ({ follow }: { follow: FollowUser }) => (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
      className="bg-white rounded-lg border border-gray-100 hover:border-blue-200 hover:bg-blue-50 transition-all duration-200 p-3"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3 flex-1 min-w-0">
          {/* Avatar */}
          <div className="relative flex-shrink-0">
            <Avatar className="h-10 w-10">
              <AvatarImage src={follow.avatar_url} className="object-cover" />
              <AvatarFallback className="bg-gradient-to-br from-blue-400 to-purple-500 text-white text-sm">
                {(follow.fullname || follow.username).charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            {follow.is_online && (
              <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-green-500 border-2 border-white rounded-full" />
            )}
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h4 className="font-medium text-sm text-gray-900 truncate">
                {follow.fullname || follow.username}
              </h4>
              {follow.is_mutual && (
                <Heart className="h-3 w-3 text-pink-500 fill-current flex-shrink-0" />
              )}
            </div>
            <p className="text-xs text-gray-500 truncate">@{follow.username}</p>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="flex items-center gap-1 flex-shrink-0">
          {follow.is_online && (
            <Badge className="bg-green-500 text-white text-xs px-1.5 py-0.5">●</Badge>
          )}
          <Button size="sm" variant="ghost" className="h-7 w-7 p-0">
            <MoreVertical className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </motion.div>
  );

  return (
    <div className="space-y-4">
      {/* View Mode Selector */}
      <div className="flex items-center justify-between">
        <div className="text-sm text-gray-600">
          {follows.length} {type === 'following' ? 'Following' : type === 'followers' ? 'Followers' : 'Friends'}
        </div>
        
        <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as ViewMode)}>
          <TabsList className="grid w-fit grid-cols-3">
            <TabsTrigger value="grid" className="px-3">
              <Grid3x3 className="h-4 w-4" />
            </TabsTrigger>
            <TabsTrigger value="list" className="px-3">
              <List className="h-4 w-4" />
            </TabsTrigger>
            <TabsTrigger value="compact" className="px-3">
              <Rows className="h-4 w-4" />
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="text-center py-12">
          <div className="relative mx-auto w-12 h-12 mb-4">
            <div className="absolute inset-0 rounded-full border-4 border-blue-100"></div>
            <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-blue-500 animate-spin"></div>
          </div>
          <p className="text-gray-600">Loading...</p>
        </div>
      )}

      {/* Grid View - 3 columns */}
      {!loading && viewMode === 'grid' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {follows.map((follow) => (
            <GridCard key={follow.user_id} follow={follow} />
          ))}
        </div>
      )}

      {/* List View - full width */}
      {!loading && viewMode === 'list' && (
        <div className="space-y-3">
          {follows.map((follow) => (
            <ListCard key={follow.user_id} follow={follow} />
          ))}
        </div>
      )}

      {/* Compact View - 2 columns */}
      {!loading && viewMode === 'compact' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {follows.map((follow) => (
            <CompactCard key={follow.user_id} follow={follow} />
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && follows.length === 0 && (
        <div className="text-center py-16">
          <div className="bg-gray-100 rounded-full w-20 h-20 flex items-center justify-center mx-auto mb-4">
            <UserPlus className="h-10 w-10 text-gray-400" />
          </div>
          <h3 className="text-lg font-semibold text-gray-800 mb-2">
            No {type} yet
          </h3>
          <p className="text-gray-500">
            Start connecting with people!
          </p>
        </div>
      )}
    </div>
  );
}


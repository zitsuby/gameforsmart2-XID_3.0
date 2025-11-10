"use client";

import React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Users, Globe, Lock, Calendar, Crown, Shield, User } from "lucide-react";
import { motion } from "framer-motion";

interface GroupCardProps {
  group: {
    id: string;
    name: string;
    description?: string;
    avatar_url?: string;
    member_count: number;
    max_members: number;
    is_public: boolean;
    created_at: string;
    member_role?: string;
  };
  onJoin?: (groupId: string) => void;
  onView?: (groupId: string) => void;
  isJoinable?: boolean;
  showRole?: boolean;
}

export function GroupCard({ 
  group, 
  onJoin, 
  onView, 
  isJoinable = false, 
  showRole = false 
}: GroupCardProps) {
  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'admin':
        return <Crown className="h-4 w-4 text-yellow-500" />;
      case 'moderator':
        return <Shield className="h-4 w-4 text-blue-500" />;
      default:
        return <User className="h-4 w-4 text-gray-500" />;
    }
  };

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'admin':
        return <Badge variant="default" className="bg-yellow-500 text-white text-xs">Admin</Badge>;
      case 'moderator':
        return <Badge variant="default" className="bg-blue-500 text-white text-xs">Mod</Badge>;
      default:
        return <Badge variant="secondary" className="text-xs">Member</Badge>;
    }
  };

  const isFull = group.member_count >= group.max_members;

  return (
    <motion.div
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      className="h-full"
    >
      <Card className="border-0 shadow-lg hover:shadow-xl transition-all duration-300 h-full bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm">
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3 flex-1">
              <Avatar className="h-12 w-12">
                <AvatarImage src={group.avatar_url || undefined} />
                <AvatarFallback className="text-lg font-bold bg-gradient-to-r from-blue-500 to-purple-500 text-white">
                  {group.name.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <CardTitle className="text-xl flex items-center gap-2 truncate">
                  <span className="truncate">{group.name}</span>
                  {group.is_public ? (
                    <Globe className="h-4 w-4 text-green-500 flex-shrink-0" />
                  ) : (
                    <Lock className="h-4 w-4 text-gray-500 flex-shrink-0" />
                  )}
                </CardTitle>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant="outline" className="text-xs">
                    {group.is_public ? "Public" : "Private"}
                  </Badge>
                  {showRole && group.member_role && getRoleBadge(group.member_role)}
                </div>
              </div>
            </div>
          </div>
        </CardHeader>
        
        <CardContent className="pt-0 space-y-4">
          <CardDescription className="text-sm line-clamp-2 min-h-[2.5rem]">
            {group.description || "No description provided"}
          </CardDescription>
          
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
              <Users className="h-4 w-4" />
              <span>
                {group.member_count}/{group.max_members} members
              </span>
              {isFull && (
                <Badge variant="destructive" className="text-xs">Full</Badge>
              )}
            </div>
            
            <div className="flex items-center gap-1 text-gray-500 text-xs">
              <Calendar className="h-3 w-3" />
              {new Date(group.created_at).toLocaleDateString()}
            </div>
          </div>
          
          <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
            <div 
              className="bg-gradient-to-r from-blue-500 to-purple-500 h-2 rounded-full transition-all duration-300"
              style={{ width: `${Math.min((group.member_count / group.max_members) * 100, 100)}%` }}
            />
          </div>
          
          <div className="flex gap-2 pt-2">
            {isJoinable && onJoin && (
              <Button 
                onClick={() => onJoin(group.id)}
                disabled={isFull}
                className="flex-1"
                size="sm"
              >
                {isFull ? "Full" : "Join"}
              </Button>
            )}
            
            {onView && (
              <Button 
                onClick={() => onView(group.id)}
                variant="outline"
                className="flex-1"
                size="sm"
              >
                View Details
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

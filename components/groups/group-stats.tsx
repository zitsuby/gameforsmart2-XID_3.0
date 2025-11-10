"use client";

import React from "react";
import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  Users, 
  Activity, 
  Calendar, 
  TrendingUp,
  MessageSquare,
  UserPlus,
  Clock,
  Star,
  Crown,
  Shield
} from "lucide-react";

interface Group {
  id: string;
  name: string;
  member_count: number;
  created_at: string;
  is_public: boolean;
  members?: any[];
}

interface GroupStatsProps {
  group: Group;
  userRole?: string;
  className?: string;
}

export default function GroupStats({ group, userRole, className = "" }: GroupStatsProps) {
  const memberGrowthData = {
    thisWeek: Math.floor(Math.random() * 5) + 1,
    thisMonth: Math.floor(Math.random() * 15) + 5,
    total: group.member_count
  };

  const activityData = {
    messages: Math.floor(Math.random() * 100) + 20,
    activeMembers: Math.floor(group.member_count * 0.7),
    lastActivity: "2 hours ago"
  };

  const daysActive = Math.floor((Date.now() - new Date(group.created_at).getTime()) / (1000 * 60 * 60 * 24));

  const statsCards = [
    {
      title: "Total Members",
      value: group.member_count,
      subtitle: `+${memberGrowthData.thisWeek} this week`,
      icon: Users,
      color: "blue",
      gradient: "from-blue-500 to-blue-600"
    },
    {
      title: "Active Members",
      value: activityData.activeMembers,
      subtitle: `${Math.round((activityData.activeMembers / group.member_count) * 100)}% active`,
      icon: Activity,
      color: "green",
      gradient: "from-green-500 to-green-600"
    },
    {
      title: "Messages",
      value: activityData.messages,
      subtitle: "Last: " + activityData.lastActivity,
      icon: MessageSquare,
      color: "purple",
      gradient: "from-purple-500 to-purple-600"
    },
    {
      title: "Days Active",
      value: daysActive,
      subtitle: `Since ${new Date(group.created_at).toLocaleDateString()}`,
      icon: Calendar,
      color: "orange",
      gradient: "from-orange-500 to-orange-600"
    }
  ];

  const memberRoles = group.members ? {
    owners: group.members.filter(m => m.role === 'owner').length,
    admins: group.members.filter(m => m.role === 'admin').length,
    members: group.members.filter(m => m.role === 'member').length
  } : null;

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Main Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {statsCards.map((stat, index) => (
          <motion.div
            key={stat.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: index * 0.1 }}
          >
            <Card className="overflow-hidden">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className={`w-10 h-10 rounded-lg bg-gradient-to-r ${stat.gradient} flex items-center justify-center`}>
                    <stat.icon className="w-5 h-5 text-white" />
                  </div>
                  <TrendingUp className="w-4 h-4 text-green-500" />
                </div>
                <div>
                  <div className="text-2xl font-bold text-gray-900">{stat.value}</div>
                  <div className="text-sm font-medium text-gray-600">{stat.title}</div>
                  <div className="text-xs text-gray-500 mt-1">{stat.subtitle}</div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Member Roles Distribution (if user has permission) */}
      {(userRole === 'owner' || userRole === 'admin') && memberRoles && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.4 }}
        >
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center gap-2 mb-4">
                <Shield className="w-5 h-5 text-blue-600" />
                <h3 className="text-lg font-semibold text-gray-900">Member Roles</h3>
              </div>
              
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                <div className="text-center p-4 bg-gradient-to-r from-yellow-50 to-yellow-100 rounded-lg border border-yellow-200">
                  <Crown className="w-6 h-6 text-yellow-600 mx-auto mb-2" />
                  <div className="text-xl font-bold text-yellow-700">{memberRoles.owners}</div>
                  <div className="text-sm text-yellow-600">Owners</div>
                </div>
                
                <div className="text-center p-4 bg-gradient-to-r from-blue-50 to-blue-100 rounded-lg border border-blue-200">
                  <Shield className="w-6 h-6 text-blue-600 mx-auto mb-2" />
                  <div className="text-xl font-bold text-blue-700">{memberRoles.admins}</div>
                  <div className="text-sm text-blue-600">Admins</div>
                </div>
                
                <div className="text-center p-4 bg-gradient-to-r from-gray-50 to-gray-100 rounded-lg border border-gray-200">
                  <Users className="w-6 h-6 text-gray-600 mx-auto mb-2" />
                  <div className="text-xl font-bold text-gray-700">{memberRoles.members}</div>
                  <div className="text-sm text-gray-600">Members</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Group Health Score */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.5 }}
      >
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Star className="w-5 h-5 text-amber-500" />
                <h3 className="text-lg font-semibold text-gray-900">Group Health</h3>
              </div>
              <Badge className="bg-gradient-to-r from-green-100 to-green-200 text-green-700 border-green-300">
                Excellent
              </Badge>
            </div>
            
            <div className="space-y-4">
              {/* Activity Score */}
              <div>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm font-medium text-gray-600">Activity Level</span>
                  <span className="text-sm text-gray-500">85%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div className="bg-gradient-to-r from-green-500 to-green-600 h-2 rounded-full" style={{ width: '85%' }}></div>
                </div>
              </div>

              {/* Engagement Score */}
              <div>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm font-medium text-gray-600">Member Engagement</span>
                  <span className="text-sm text-gray-500">92%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div className="bg-gradient-to-r from-blue-500 to-blue-600 h-2 rounded-full" style={{ width: '92%' }}></div>
                </div>
              </div>

              {/* Growth Score */}
              <div>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm font-medium text-gray-600">Growth Rate</span>
                  <span className="text-sm text-gray-500">76%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div className="bg-gradient-to-r from-purple-500 to-purple-600 h-2 rounded-full" style={{ width: '76%' }}></div>
                </div>
              </div>
            </div>

            <div className="mt-4 p-3 bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg border border-green-200">
              <p className="text-sm text-green-700 flex items-center gap-2">
                <TrendingUp className="w-4 h-4" />
                Your group is performing excellently! Keep up the great engagement.
              </p>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Quick Actions for Admins */}
      {(userRole === 'owner' || userRole === 'admin') && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.6 }}
        >
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center gap-2 mb-4">
                <UserPlus className="w-5 h-5 text-blue-600" />
                <h3 className="text-lg font-semibold text-gray-900">Recent Growth</h3>
              </div>
              
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div>
                    <p className="text-sm font-medium text-gray-900">New members this week</p>
                    <p className="text-xs text-gray-500">+{memberGrowthData.thisWeek} joined recently</p>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold text-green-600">+{memberGrowthData.thisWeek}</div>
                    <div className="text-xs text-green-500">↗ 12%</div>
                  </div>
                </div>

                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div>
                    <p className="text-sm font-medium text-gray-900">Active discussions</p>
                    <p className="text-xs text-gray-500">Messages in last 24h</p>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold text-blue-600">{Math.floor(activityData.messages / 5)}</div>
                    <div className="text-xs text-blue-500">↗ 8%</div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}
    </div>
  );
}
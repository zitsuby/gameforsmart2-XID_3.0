"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { useI18n } from "@/hooks/use-i18n";
import { motion, AnimatePresence } from "framer-motion";
import { generateXID } from "@/lib/id-generator";
import { formatDate } from "@/lib/utils";
import {
  Users,
  Plus,
  UserPlus,
  Search,
  Copy,
  Check,
  LogOut,
  Crown,
  Shield,
  User,
  Globe,
  Lock,
  Settings,
  Send,
  MoreVertical,
  Trash2,
  Archive,
  Info,
  Calendar,
  BookOpen,
  Star,
  Gamepad2,
  Clock,
  UserCheck,
  UserX,
  Languages,
  BarChart3,
  Edit,
  ArrowLeft,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Image from "next/image";
import Link from "next/link";
import GroupSettingsDialog from "@/components/groups/group-settings-dialog";
import InviteUserModal from "@/components/groups/invite-user-modal";
import DashboardLayout from "@/components/dashboard-layout";

// Import flag-icons CSS
import "flag-icons/css/flag-icons.min.css";
import { Toggle } from "@/components/ui/toggle";

interface Group {
  id: string;
  name: string;
  description: string;
  avatar_url: string;
  cover_url?: string;
  invite_code: string;
  member_count: number;
  member_role: string;
  created_at: string;
  creator_id?: string;
  members?: GroupMember[];
  settings: {
    members_can_invite: boolean;
    admins_approval: boolean;
    is_public: boolean;
    max_members: string;
  };
}

interface GroupMember {
  user_id: string;
  username: string;
  role: string;
}

interface GroupMemberWithProfile extends GroupMember {
  id: string;
  fullname?: string;
  avatar_url?: string;
}

interface GroupInvitation {
  id: string;
  group_id: string;
  invited_user_id: string;
  invited_by_id: string;
  status: "pending" | "accepted" | "declined";
  created_at: string;
  invited_user?: {
    id: string;
    username: string;
    fullname?: string;
    avatar_url?: string;
    email?: string;
  };
  invited_by?: {
    id: string;
    username: string;
    fullname?: string;
    avatar_url?: string;
  };
}

interface UserProfile {
  username: string;
  fullname: string;
  email: string;
  avatar_url: string | null;
  country?: string | null;
  created_at: string;
}

// Group Card Component - Ultra Modern Design with Glass Morphism
function GroupCard({
  group,
  onJoin,
  onViewDetails,
  onSettings,
  onCancelRequest,
  isJoined = false,
  hasPendingRequest = false,
  userRole = "",
  currentUser,
  activeTab = "discover",
}: {
  group: Group;
  onJoin: (groupId: string) => void;
  onViewDetails?: (group: Group) => void;
  onSettings?: (group: Group) => void;
  onCancelRequest?: (groupId: string) => void;
  isJoined?: boolean;
  hasPendingRequest?: boolean;
  userRole?: string;
  currentUser?: any;
  activeTab?: string;
}) {
  const [isHovered, setIsHovered] = useState(false);

  const getButtonConfig = () => {
    if (activeTab === "joined" || isJoined) {
      return {
        text: "View Details",
        icon: Info,
        action: () => onViewDetails?.(group),
        className:
          "bg-gradient-to-r from-blue-500 via-blue-600 to-indigo-600 hover:from-blue-600 hover:via-blue-700 hover:to-indigo-700",
      };
    } else {
      if (isJoined) {
        return {
          text: "View Details",
          icon: Info,
          action: () => onViewDetails?.(group),
          className:
            "bg-gradient-to-r from-blue-500 via-blue-600 to-indigo-600 hover:from-blue-600 hover:via-blue-700 hover:to-indigo-700",
        };
      } else {
        if (hasPendingRequest) {
          return {
            text: "Cancel Request",
            icon: UserX,
            action: () => onCancelRequest?.(group.id),
            className:
              "bg-gradient-to-r from-red-500 to-pink-600 hover:from-red-600 hover:to-pink-700",
          };
        }

        const requiresApproval = group.settings?.admins_approval === true;
        const isPublic = group.settings?.is_public === true;
        const buttonText = isPublic
          ? requiresApproval
            ? "Request to Join"
            : "Join Now"
          : "Request to Join";

        return {
          text: buttonText,
          icon: UserPlus,
          action: () => onJoin(group.id),
          className:
            isPublic && !requiresApproval
              ? "bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700"
              : "bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700",
        };
      }
    }
  };

  const buttonConfig = getButtonConfig();
  const ButtonIcon = buttonConfig.icon;

  return (
    <motion.div
      whileHover={{ y: -8, scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      transition={{ type: "spring", stiffness: 300, damping: 20 }}
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      onHoverStart={() => setIsHovered(true)}
      onHoverEnd={() => setIsHovered(false)}
      className="group"
    >
      <div className="relative h-full">
        {/* Animated gradient border */}
        <div className="absolute -inset-0.5 bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 rounded-3xl opacity-0 group-hover:opacity-100 blur transition duration-500"></div>

        <Card className="relative bg-white hover:bg-gradient-to-br hover:from-white hover:to-blue-50/30 transition-all duration-500 border border-gray-200 hover:border-transparent shadow-lg hover:shadow-2xl rounded-3xl overflow-hidden h-full flex flex-col backdrop-blur-sm">
          <CardContent className="p-0 flex flex-col h-full">
            {/* Premium Header Section */}
            <div className="relative overflow-hidden h-40">
              {/* Background with gradient overlay */}
              <div className="absolute inset-0 bg-gradient-to-br from-blue-600 via-purple-600 to-pink-600">
                {group.cover_url ? (
                  <>
                    <img
                      src={group.cover_url}
                      alt={group.name}
                      className="w-full h-full object-cover"
                      loading="lazy"
                      onError={(e) => {
                        const target = e.currentTarget;
                        target.style.display = "none";
                      }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-br from-blue-600/20 via-purple-600/15 to-pink-600/20"></div>
                  </>
                ) : (
                  <div className="absolute inset-0 opacity-20">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-white rounded-full blur-3xl"></div>
                    <div className="absolute bottom-0 left-0 w-24 h-24 bg-white rounded-full blur-2xl"></div>
                  </div>
                )}
              </div>

              {/* Animated particles effect */}
              <motion.div
                className="absolute inset-0"
                animate={
                  isHovered ? { opacity: [0.3, 0.6, 0.3] } : { opacity: 0.3 }
                }
                transition={{ duration: 2, repeat: Infinity }}
              >
                <div className="absolute top-10 left-10 w-2 h-2 bg-white rounded-full"></div>
                <div className="absolute top-20 right-16 w-1.5 h-1.5 bg-white rounded-full"></div>
                <div className="absolute bottom-12 left-20 w-1 h-1 bg-white rounded-full"></div>
              </motion.div>

              {/* Status Badge - Top Right */}
              <motion.div
                className="absolute top-4 right-4 z-10"
                whileHover={{ scale: 1.1, rotate: 5 }}
              >
                <div className="bg-white/20 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/30 flex items-center space-x-1.5 shadow-lg">
                  {group.settings?.is_public ? (
                    <>
                      <Globe className="w-3.5 h-3.5 text-white" />
                      <span className="text-xs font-semibold text-white">
                        Public
                      </span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5 text-white" />
                      <span className="text-xs font-semibold text-white">
                        Private
                      </span>
                    </>
                  )}
                </div>
              </motion.div>
            </div>

            {/* Content Section */}
            <div className="flex-1 px-6 pt-16 pb-5 flex flex-col">
              {/* Group Name & Description */}
              <div className="text-center mb-4 flex-1">
                <motion.h3
                  className="text-xl font-bold text-gray-900 mb-2 line-clamp-1"
                  whileHover={{ scale: 1.05 }}
                  transition={{ type: "spring", stiffness: 300 }}
                >
                  {group.name}
                </motion.h3>
                {group.description && (
                  <p className="text-sm text-gray-600 line-clamp-2 leading-relaxed">
                    {group.description}
                  </p>
                )}
              </div>

              {/* Stats Section */}
              <div className="flex items-center justify-center gap-6 mb-4">
                <motion.div
                  className="flex items-center space-x-2 text-gray-600"
                  whileHover={{ scale: 1.1 }}
                >
                  <div className="p-2 bg-blue-50 rounded-lg">
                    <Users className="w-4 h-4 text-blue-600" />
                  </div>
                  <div className="text-left">
                    <p className="text-xs text-gray-500">Members</p>
                    <p className="text-sm font-bold text-gray-900">
                      {group.member_count || 1}
                    </p>
                  </div>
                </motion.div>

                <div className="h-10 w-px bg-gray-200"></div>

                <motion.div
                  className="flex items-center space-x-2 text-gray-600"
                  whileHover={{ scale: 1.1 }}
                >
                  <div className="p-2 bg-purple-50 rounded-lg">
                    <Calendar className="w-4 h-4 text-purple-600" />
                  </div>
                  <div className="text-left">
                    <p className="text-xs text-gray-500">Created</p>
                    <p className="text-sm font-bold text-gray-900">
                      {formatDate(group.created_at)}
                    </p>
                  </div>
                </motion.div>
              </div>

              {/* Action Button */}
              {activeTab === "my-groups" ? (
                <motion.div
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <Button
                    className="w-full bg-gradient-to-r from-blue-500 via-blue-600 to-indigo-600 hover:from-blue-600 hover:via-blue-700 hover:to-indigo-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-xl py-6 font-semibold text-base relative overflow-hidden group"
                    onClick={(e) => {
                      e.stopPropagation();
                      onViewDetails?.(group);
                    }}
                  >
                    <div className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/20 to-white/0 transform -skew-x-12 -translate-x-full group-hover:translate-x-full transition-transform duration-700"></div>
                    <Info className="w-5 h-5 mr-2 relative z-10" />
                    <span className="relative z-10">View Details</span>
                  </Button>
                </motion.div>
              ) : (
                <motion.div
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <Button
                    className={`w-full ${buttonConfig.className} text-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-xl py-6 font-semibold text-base relative overflow-hidden group`}
                    onClick={(e) => {
                      e.stopPropagation();
                      buttonConfig.action();
                    }}
                  >
                    <div className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/20 to-white/0 transform -skew-x-12 -translate-x-full group-hover:translate-x-full transition-transform duration-700"></div>
                    <ButtonIcon className="w-5 h-5 mr-2 relative z-10" />
                    <span className="relative z-10">{buttonConfig.text}</span>
                  </Button>
                </motion.div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Avatar Section - Outside Card for Full Visibility */}
        <div className="absolute top-[112px] left-1/2 transform -translate-x-1/2 z-20">
          <motion.div
            whileHover={{ scale: 1.1, rotate: 360 }}
            transition={{ type: "spring", stiffness: 200 }}
          >
            <div className="relative">
              {/* Glowing ring effect */}
              <div className="absolute -inset-1 bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 rounded-full blur opacity-75 group-hover:opacity-100 transition duration-500"></div>

              <Avatar className="relative h-24 w-24 border-4 border-white shadow-2xl">
                {group.avatar_url ? (
                  <AvatarImage
                    src={group.avatar_url}
                    alt={group.name}
                    className="object-cover"
                  />
                ) : (
                  <AvatarFallback className="bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 text-white text-2xl font-bold">
                    {group.name.charAt(0).toUpperCase()}
                  </AvatarFallback>
                )}
              </Avatar>

              {/* Mini pulse indicator */}
              <motion.div
                className="absolute -bottom-1 -right-1 w-6 h-6 bg-gradient-to-r from-emerald-400 to-teal-500 rounded-full border-2 border-white flex items-center justify-center shadow-lg"
                animate={{ scale: [1, 1.2, 1] }}
                transition={{ duration: 2, repeat: Infinity }}
              >
                <Users className="w-3 h-3 text-white" />
              </motion.div>
            </div>
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}

// Group Detail Header Component - Enhanced with cover image and role permissions
function GroupDetailHeader({
  group,
  onBack,
  onInviteUser,
  onSettings,
  onEditCover,
  userRole,
}: {
  group: Group;
  onBack: () => void;
  onInviteUser?: () => void;
  onSettings?: () => void;
  onEditCover?: () => void;
  userRole?: string;
}) {
  return (
    <div className="relative">
      {/* Cover Photo */}
      <div className="h-48 md:h-64 relative overflow-hidden rounded-t-2xl group">
        {group.cover_url ? (
          <img
            src={group.cover_url}
            alt={`${group.name} cover`}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-r from-gray-800 via-gray-700 to-gray-900">
            {/* Abstract pattern overlay */}
            <div className="absolute inset-0 opacity-30">
              <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-blue-500/20 to-purple-600/20"></div>
              <div className="absolute top-10 left-10 w-32 h-32 bg-white/10 rounded-full blur-2xl"></div>
              <div className="absolute bottom-10 right-10 w-40 h-40 bg-blue-400/10 rounded-full blur-3xl"></div>
            </div>
          </div>
        )}

        {/* Cover Edit Button - Only for Owner */}
        {userRole === "owner" && onEditCover && (
          <button
            onClick={onEditCover}
            className="absolute top-4 right-20 bg-black/50 hover:bg-black/70 text-white px-3 py-1.5 rounded-lg text-sm font-medium transition-colors opacity-0 group-hover:opacity-100"
          >
            <Edit className="w-4 h-4 mr-1 inline" />
            Edit Cover
          </button>
        )}

        {/* Group Avatar */}
        <div className="absolute bottom-0 left-6 transform translate-y-1/2">
          <div className="w-20 h-20 md:w-28 md:h-28 rounded-full border-4 border-white shadow-xl bg-gradient-to-br from-blue-100 to-purple-100 flex items-center justify-center">
            {group.avatar_url ? (
              <img
                src={group.avatar_url}
                alt={group.name}
                className="w-full h-full rounded-full object-cover"
              />
            ) : (
              <Users className="w-8 h-8 md:w-12 md:h-12 text-blue-600" />
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="absolute bottom-4 right-6 flex items-center space-x-3">
          {/* Invite User Button - Only for Owner and Admin */}
          {(userRole === "owner" || userRole === "admin") && (
            <Button
              size="sm"
              className="bg-green-500 hover:bg-green-600 text-white shadow-lg"
              onClick={onInviteUser}
            >
              <UserPlus className="w-4 h-4 mr-2" />
              Invite User
            </Button>
          )}

          {/* Settings Dropdown Menu - Role-based permissions */}
          {userRole && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="bg-white/90 hover:bg-white/100 text-gray-700"
                >
                  <MoreVertical className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                {/* Only Owner can access group settings */}
                {userRole === "owner" && (
                  <DropdownMenuItem
                    onClick={onSettings}
                    className="cursor-pointer"
                  >
                    <Settings className="h-4 w-4 mr-2" />
                    Group Settings
                  </DropdownMenuItem>
                )}

                {/* Owner and Admin can copy invite link */}
                {(userRole === "owner" || userRole === "admin") && (
                  <DropdownMenuItem
                    onClick={() => {
                      navigator.clipboard.writeText(
                        `${window.location.origin}/groups/join/${group.invite_code}`
                      );
                    }}
                    className="cursor-pointer"
                  >
                    <Copy className="h-4 w-4 mr-2" />
                    Copy Invite Link
                  </DropdownMenuItem>
                )}

                {/* All members can view group info */}
                <DropdownMenuItem
                  onClick={() => {
                    /* TODO: View group info */
                  }}
                  className="cursor-pointer"
                >
                  <Info className="h-4 w-4 mr-2" />
                  Group Info
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        {/* Back Button */}
        <Button
          variant="ghost"
          size="sm"
          onClick={onBack}
          className="absolute top-4 left-4 bg-black/20 hover:bg-black/30 text-white backdrop-blur-sm"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Button>
      </div>

      {/* Group Info */}
      <div className="pt-12 pb-6 px-6">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">
              {group.name}
            </h1>
            <div className="flex items-center space-x-4 text-gray-600 mb-4">
              <div className="flex items-center">
                <Users className="w-4 h-4 mr-1" />
                <span>{group.member_count || 0} Members</span>
              </div>
              <Badge
                variant={group.settings?.is_public ? "secondary" : "outline"}
              >
                {group.settings?.is_public ? (
                  <>
                    <Globe className="w-3 h-3 mr-1" />
                    Public
                  </>
                ) : (
                  <>
                    <Lock className="w-3 h-3 mr-1" />
                    Private
                  </>
                )}
              </Badge>
            </div>
            {group.description && (
              <p className="text-gray-600 max-w-2xl">{group.description}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Group Detail Tabs Component

// Groups Content Component - enhanced with consistent styling

export default function GroupsPage() {
  const { user, loading: authLoading } = useAuth();
  const { t } = useI18n();
  const { toast } = useToast();
  const router = useRouter();
  const pathname = usePathname();

  const [userGroups, setUserGroups] = useState<Group[]>([]);
  const [allGroups, setAllGroups] = useState<Group[]>([]);
  const [joinedGroups, setJoinedGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [userPendingRequests, setUserPendingRequests] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState("discover");
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [joinDialogOpen, setJoinDialogOpen] = useState(false);

  // Group detail view state
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
  const [groupDetailTab, setGroupDetailTab] = useState("undangan");
  const [isInGroupDetailView, setIsInGroupDetailView] = useState(false);

  // User profile state
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  // Search state
  const [searchQuery, setSearchQuery] = useState("");
  const [filteredGroups, setFilteredGroups] = useState<Group[]>([]);

  // Group members state
  const [groupMembers, setGroupMembers] = useState<any[]>([]);

  // Group invitations state
  const [groupInvitations, setGroupInvitations] = useState<GroupInvitation[]>(
    []
  );

  // Group settings state
  const [settingsDialogOpen, setSettingsDialogOpen] = useState(false);
  const [selectedGroupForSettings, setSelectedGroupForSettings] =
    useState<Group | null>(null);

  // Invite user state
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [selectedGroupForInvite, setSelectedGroupForInvite] =
    useState<Group | null>(null);

  // Cover image editing state
  const [coverEditDialogOpen, setCoverEditDialogOpen] = useState(false);
  const [selectedGroupForCover, setSelectedGroupForCover] =
    useState<Group | null>(null);
  const [coverImageFile, setCoverImageFile] = useState<File | null>(null);
  const [coverImageUrl, setCoverImageUrl] = useState("");
  const [uploadingCover, setUploadingCover] = useState(false);

  // Form states for dialogs
  const [groupName, setGroupName] = useState("");
  const [groupDescription, setGroupDescription] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [inviteCode, setInviteCode] = useState("");
  const [creating, setCreating] = useState(false);
  const [joiningByInvite, setJoiningByInvite] = useState(false);

  // Display name for profile
  const displayName =
    userProfile?.username || user?.email?.split("@")[0] || "User";

  // Fetch user profile
  const fetchUserProfile = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("username, fullname, email, avatar_url, country, created_at")
        .eq("auth_user_id", user.id)
        .maybeSingle();

      if (error) {
        console.error("Error fetching profile:", error);
        return;
      }

      if (!data) {
        console.error("User profile not found for auth_user_id:", user.id);
        return;
      }

      setUserProfile(data);
    } catch (error) {
      console.error("Error in fetchUserProfile:", error);
    }
  };

  // Fetch group members for a specific group
  const fetchGroupMembersForGroup = async (
    groupId: string
  ): Promise<GroupMemberWithProfile[]> => {
    try {
      // First get group members
      const { data: memberData, error: memberError } = await supabase
        .from("group_members")
        .select("id, role, user_id")
        .eq("group_id", groupId);

      if (memberError) {
        console.error(
          "Error fetching group members for group:",
          groupId,
          memberError
        );
        return [];
      }

      if (!memberData || memberData.length === 0) {
        return [];
      }

      // Get user IDs
      const userIds = memberData.map((member) => member.user_id);

      // Fetch profile data for these users
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("id, username, fullname, avatar_url")
        .in("id", userIds);

      if (profileError) {
        console.error(
          "Error fetching profiles for group members:",
          groupId,
          profileError
        );
        return [];
      }

      if (!profileData) {
        return [];
      }

      // Combine member data with profile data
      return memberData.map((member: any) => {
        const profile = profileData.find((p) => p.id === member.user_id);
        return {
          user_id: member.user_id,
          id: profile?.id || member.user_id,
          username: profile?.username || "Unknown",
          fullname: profile?.fullname || "Unknown User",
          avatar_url: profile?.avatar_url || null,
          role: member.role,
        };
      });
    } catch (error) {
      console.error("Error in fetchGroupMembersForGroup:", error);
      return [];
    }
  };

  // Helper function to get user profile XID
  const getUserProfileXID = async (): Promise<string | null> => {
    if (!user) return null;

    try {
      const { data: userProfile, error: profileError } = await supabase
        .from("profiles")
        .select("id")
        .eq("auth_user_id", user.id)
        .maybeSingle(); // Use maybeSingle() instead of single() to avoid error on 0 rows

      if (profileError) {
        console.error("Error fetching user profile:", profileError);
        return null;
      }

      if (!userProfile) {
        console.error("User profile not found for auth_user_id:", user.id);
        toast({
          title: "Profile Not Found",
          description:
            "Your profile could not be found. Please try logging out and logging back in.",
          variant: "destructive",
        });
        return null;
      }

      return userProfile.id;
    } catch (error) {
      console.error("Error in getUserProfileXID:", error);
      return null;
    }
  };

  // Fetch user's groups
  const fetchUserGroups = async () => {
    if (!user) return;

    try {
      // Get user's profile XID using helper
      const userProfileId = await getUserProfileXID();
      if (!userProfileId) {
        setUserGroups([]);
        setJoinedGroups([]);
        return;
      }

      // First, get groups created by the user (My Groups) - using XID
      const { data: createdGroupsData, error: createdGroupsError } =
        await supabase
          .from("groups")
          .select(
            "id, name, description, avatar_url, cover_url, invite_code, created_at, creator_id, settings"
          )
          .eq("creator_id", userProfileId);

      console.log("🔍 Fetching groups created by user:", {
        userId: userProfileId,
        createdGroups: createdGroupsData?.length || 0,
        data: createdGroupsData,
      });

      if (createdGroupsError) {
        console.error("❌ Error fetching created groups:", createdGroupsError);
      }

      // Fetch all groups where user is a member (from JSONB members)
      const { data: allGroupsData, error: allGroupsError } = await supabase
        .from("groups")
        .select(
          "id, name, description, avatar_url, cover_url, invite_code, created_at, creator_id, members, settings"
        );

      if (allGroupsError) {
        console.error("Error fetching all groups:", allGroupsError);
        // Fallback to created groups only
        if (createdGroupsData && createdGroupsData.length > 0) {
          const createdGroups = createdGroupsData.map((group) => ({
            ...group,
            member_role: "owner",
            member_count: 0,
          }));

          setUserGroups(createdGroups);
          setJoinedGroups([]);
        } else {
          setUserGroups([]);
          setJoinedGroups([]);
        }
        return;
      }

      // Filter groups where user is a member (but not creator) from JSONB - using XID
      const joinedGroupsData = (allGroupsData || []).filter((group) => {
        // Skip groups user created (using XID)
        if (group.creator_id === userProfileId) return false;

        // Check if user is in members JSONB (using XID)
        const members = group.members || [];
        return members.some((member: any) => member.user_id === userProfileId);
      });

      // Get user roles from JSONB for joined groups (using XID)
      const joinedGroupsWithRoles = joinedGroupsData.map((group) => {
        const members = group.members || [];
        const userMember = members.find(
          (member: any) => member.user_id === userProfileId
        );
        return {
          ...group,
          member_role: userMember?.role || "member",
          member_count: members.length,
        };
      });

      // Process created groups (My Groups) - get member count from JSONB
      const myGroups = (createdGroupsData || []).map((group) => {
        // Find the group in allGroupsData to get members count
        const fullGroupData = allGroupsData?.find((g) => g.id === group.id);
        const memberCount = fullGroupData?.members?.length || 0;

        return {
          ...group,
          member_role: "owner",
          member_count: memberCount,
          members: fullGroupData?.members || [],
        };
      });

      console.log("📊 Groups processing:", {
        createdGroups: createdGroupsData?.length || 0,
        joinedGroups: joinedGroupsData.length,
        myGroups: myGroups.length,
        finalJoinedGroups: joinedGroupsWithRoles.length,
      });

      setUserGroups(myGroups);
      setJoinedGroups(joinedGroupsWithRoles);
    } catch (error) {
      console.error("Error in fetchUserGroups:", error);
      // Set empty arrays as fallback
      setUserGroups([]);
      setJoinedGroups([]);
    }
  };

  // Fetch user's pending join requests
  const fetchUserPendingRequests = async () => {
    if (!user) return;

    try {
      // Get user's profile XID using helper
      const userProfileId = await getUserProfileXID();
      if (!userProfileId) return;

      // Fetch all groups and check for user's pending requests in join_requests JSONB
      const { data: groupsData, error } = await supabase
        .from("groups")
        .select("id, join_requests");

      if (error) {
        console.error("Error fetching pending requests:", error);
        return;
      }

      const pendingGroupIds: string[] = [];

      groupsData?.forEach((group) => {
        const joinRequests = group.join_requests || [];
        const hasPendingRequest = joinRequests.some(
          (request: any) =>
            request.user_id === userProfileId && request.status === "pending"
        );

        if (hasPendingRequest) {
          pendingGroupIds.push(group.id);
        }
      });

      console.log("🔍 [PENDING-REQUESTS] User pending requests:", {
        userId: userProfileId,
        pendingGroups: pendingGroupIds,
      });

      setUserPendingRequests(pendingGroupIds);
    } catch (error) {
      console.error("Error in fetchUserPendingRequests:", error);
    }
  };

  // Fetch all public groups
  const fetchAllGroups = async () => {
    try {
      // First fetch groups with settings (filter public groups via settings)
      const { data: groupsData, error: groupsError } = await supabase
        .from("groups")
        .select("*, settings")
        .filter("settings->is_public", "eq", true)
        .order("created_at", { ascending: false });

      if (groupsError) {
        console.error("Error fetching all groups:", groupsError);
        return;
      }

      if (!groupsData || groupsData.length === 0) {
        setAllGroups([]);
        setFilteredGroups([]);
        return;
      }

      // Then fetch member counts for each group using JSONB members
      const groupsWithCount = groupsData.map((group) => ({
        ...group,
        member_count: group.members?.length || 0,
      }));

      setAllGroups(groupsWithCount);
      setFilteredGroups(groupsWithCount);
    } catch (error) {
      console.error("Error in fetchAllGroups:", error);
    } finally {
      setLoading(false);
    }
  };

  // Cancel join request function
  const cancelJoinRequest = async (groupId: string) => {
    if (!user) return;

    try {
      // Get user's profile XID using helper
      const userProfileId = await getUserProfileXID();
      if (!userProfileId) return;

      console.log("🔄 [CANCEL-REQUEST] Cancelling join request:", {
        groupId,
        userId: userProfileId,
      });

      // Get current group data
      const { data: groupData, error: groupError } = await supabase
        .from("groups")
        .select("join_requests")
        .eq("id", groupId)
        .single();

      if (groupError) {
        console.error("Error fetching group data:", groupError);
        toast({
          title: "Error",
          description: "Failed to fetch group data",
          variant: "destructive",
        });
        return;
      }

      // Find and remove user's pending request (using profiles.id XID)
      const currentJoinRequests = groupData?.join_requests || [];
      const updatedJoinRequests = currentJoinRequests.filter(
        (request: any) =>
          !(request.user_id === userProfileId && request.status === "pending")
      );

      // Update group with removed join request
      const { error: updateError } = await supabase
        .from("groups")
        .update({ join_requests: updatedJoinRequests })
        .eq("id", groupId);

      if (updateError) {
        console.error("Error cancelling join request:", updateError);
        toast({
          title: "Error",
          description: "Failed to cancel join request",
          variant: "destructive",
        });
        return;
      }

      // Update local state
      setUserPendingRequests((prev) => prev.filter((id) => id !== groupId));

      console.log("✅ [CANCEL-REQUEST] Join request cancelled successfully");

      toast({
        title: "Request Cancelled",
        description: "Your join request has been cancelled",
      });
    } catch (error) {
      console.error("Error in cancelJoinRequest:", error);
      toast({
        title: "Error",
        description: "An unexpected error occurred",
        variant: "destructive",
      });
    }
  };

  // Join group function - now creates join request for private groups
  const joinGroup = async (groupId: string) => {
    if (!user) return;

    try {
      // First check if group is public or private
      const group = allGroups.find((g) => g.id === groupId);
      if (!group) return;

      // Get current group data including settings
      const { data: groupData, error: groupError } = await supabase
        .from("groups")
        .select("members, join_requests, settings")
        .eq("id", groupId)
        .single();

      if (groupError) {
        console.error("Error fetching group data:", groupError);
        toast({
          title: "Error",
          description: "Failed to fetch group data",
          variant: "destructive",
        });
        return;
      }

      const currentMembers = groupData?.members || [];
      const groupSettings = groupData?.settings || {};

      // Get user profile for member/request data (including XID)
      const { data: userProfile, error: profileError } = await supabase
        .from("profiles")
        .select("id, username, fullname, avatar_url")
        .eq("auth_user_id", user.id)
        .maybeSingle();

      if (profileError || !userProfile) {
        console.error("Error fetching user profile:", profileError);
        toast({
          title: "Error",
          description:
            "Failed to get user profile. Please try logging out and back in.",
          variant: "destructive",
        });
        return;
      }

      // Check if user is already a member (using profiles.id XID)
      const existingMember = currentMembers.find(
        (member: any) => member.user_id === userProfile.id
      );

      if (existingMember) {
        toast({
          title: "Info",
          description: "You are already a member of this group",
          variant: "default",
        });
        return;
      }

      // Check if group requires approval (even for public groups)
      const requiresApproval = groupSettings.admins_approval === true;
      const isPublicGroup = group.settings?.is_public === true;

      if (isPublicGroup && !requiresApproval) {
        // Public group with no approval required - join directly (using profiles.id XID)
        const newMember = {
          user_id: userProfile.id,
          role: "member",
        };

        const updatedMembers = [...currentMembers, newMember];

        const { error } = await supabase
          .from("groups")
          .update({ members: updatedMembers })
          .eq("id", groupId);

        if (error) {
          console.error("Error joining group:", error);
          toast({
            title: "Error",
            description: "Failed to join group",
            variant: "destructive",
          });
          return;
        }

        toast({
          title: "Success",
          description: "Successfully joined the group!",
        });
      } else {
        // Group requires approval (private or public with approval required)
        const requestType = isPublicGroup
          ? "public group (approval required)"
          : "private group";

        try {
          console.log(
            `🔄 [JOIN-REQUEST] Creating join request for ${requestType}:`,
            {
              groupId,
              userId: user.id,
              groupName: group?.name,
              requiresApproval,
              isPublic: isPublicGroup,
            }
          );

          // Get user profile for join request (using auth_user_id to get XID)
          const { data: userProfile, error: profileError } = await supabase
            .from("profiles")
            .select("id, username, fullname, avatar_url")
            .eq("auth_user_id", user.id)
            .maybeSingle();

          if (profileError || !userProfile) {
            console.error("Error fetching user profile:", profileError);
            toast({
              title: "Error",
              description:
                "Failed to get user profile. Please try logging out and back in.",
              variant: "destructive",
            });
            return;
          }

          // Get current group data
          const { data: groupData, error: groupError } = await supabase
            .from("groups")
            .select("join_requests")
            .eq("id", groupId)
            .single();

          if (groupError) {
            console.error("Error fetching group data:", groupError);
            toast({
              title: "Error",
              description: "Failed to fetch group data",
              variant: "destructive",
            });
            return;
          }

          const currentJoinRequests = groupData?.join_requests || [];

          // Check if user already has a pending request (using profiles.id XID)
          const existingRequest = currentJoinRequests.find(
            (req: any) =>
              req.user_id === userProfile.id && req.status === "pending"
          );

          if (existingRequest) {
            toast({
              title: "Info",
              description: "You have already requested to join this group",
              variant: "default",
            });
            return;
          }

          // Create new join request (optimized structure) - using profiles.id (XID)
          const newJoinRequest = {
            id: generateXID(),
            user_id: userProfile.id,
            status: "pending",
            requested_at: new Date().toISOString(),
          };

          // Add to join requests array
          const updatedJoinRequests = [...currentJoinRequests, newJoinRequest];

          // Update group with new join request
          const { error } = await supabase
            .from("groups")
            .update({ join_requests: updatedJoinRequests })
            .eq("id", groupId);

          if (error) {
            console.error("Error updating join requests:", error);
            toast({
              title: "Error",
              description: "Failed to create join request",
              variant: "destructive",
            });
            return;
          }

          // Notify group admins about the new join request
          try {
            // Get group members from JSONB to find admins/owners
            const { data: groupMembersData, error: membersError } =
              await supabase
                .from("groups")
                .select("members")
                .eq("id", groupId)
                .single();

            if (!membersError && groupMembersData?.members) {
              const admins = groupMembersData.members.filter(
                (member: any) =>
                  member.role === "owner" || member.role === "admin"
              );

              if (admins.length > 0) {
                const notifications = admins.map((admin: any) => ({
                  user_id: admin.user_id,
                  type: "join_request",
                  title: "New Join Request",
                  message: `${
                    userProfile.username || user.email
                  } wants to join "${group?.name || "the group"}"`,
                  read: false,
                }));

                await supabase.from("notifications").insert(notifications);
              }
            }
          } catch (notifyError) {
            console.warn(
              "Could not notify admins about join request:",
              notifyError
            );
          }

          console.log(
            "✅ [JOIN-REQUEST] Join request created successfully for group:",
            groupId
          );

          // Update local state to reflect pending request
          setUserPendingRequests((prev) => [...prev, groupId]);

          const successMessage = isPublicGroup
            ? "Join request sent! This group requires admin approval before you can join."
            : "Join request sent! You'll be notified when it's reviewed.";

          toast({
            title: "Request Sent",
            description: successMessage,
          });
        } catch (joinError) {
          console.error("Error creating join request:", joinError);
          toast({
            title: "Error",
            description: "Unable to send join request. Please try again later.",
            variant: "destructive",
          });
          return;
        }
      }

      // Refresh data
      fetchUserGroups();
      fetchAllGroups();
    } catch (error) {
      console.error("Error in joinGroup:", error);
    }
  };

  // Create slug from group name
  const createSlug = (name: string) => {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  };

  // View group details function
  const viewGroupDetails = (group: Group) => {
    const slug = createSlug(group.name);
    router.push(`/groups/${group.id}/${slug}`);
  };

  // Handle search function
  const handleSearch = () => {
    // Search functionality - for now just trigger filtering
    // The search is already handled by searchQuery state change
    console.log("Searching for:", searchQuery);
  };

  // Back to groups list
  const backToGroupsList = () => {
    setSelectedGroup(null);
    setIsInGroupDetailView(false);
    setGroupMembers([]);
    setGroupInvitations([]);
  };

  // Fetch group members
  const fetchGroupMembers = async (groupId: string) => {
    try {
      // Use the same logic as fetchGroupMembersForGroup
      const members = await fetchGroupMembersForGroup(groupId);
      setGroupMembers(members);
    } catch (error) {
      console.error("Error in fetchGroupMembers:", error);
      setGroupMembers([]);
    }
  };

  // Fetch group invitations
  const fetchGroupInvitations = async (groupId: string) => {
    try {
      // First check if the group_invitations table exists and has data
      const { data, error } = await supabase
        .from("group_invitations")
        .select(
          `
          id,
          group_id,
          invited_user_id,
          invited_by_id,
          status,
          created_at,
          invited_user:profiles!group_invitations_invited_user_id_fkey (
            id,
            username,
            fullname,
            avatar_url,
            email
          ),
          invited_by:profiles!group_invitations_invited_by_id_fkey (
            id,
            username,
            fullname,
            avatar_url
          )
        `
        )
        .eq("group_id", groupId)
        .eq("status", "pending")
        .order("created_at", { ascending: false });

      if (error) {
        // Check if it's a table/constraint error
        if (
          error.code === "42P01" ||
          error.message?.includes("does not exist")
        ) {
          console.warn(
            "group_invitations table doesn't exist yet. Creating empty invitations list."
          );
          setGroupInvitations([]);
          return;
        }

        if (error.code === "23503" || error.message?.includes("foreign key")) {
          console.warn(
            "Foreign key constraint issue. Fetching invitations without profile joins."
          );

          // Fallback: fetch without joins
          const { data: simpleData, error: simpleError } = await supabase
            .from("group_invitations")
            .select(
              "id, group_id, invited_user_id, invited_by_id, status, created_at"
            )
            .eq("group_id", groupId)
            .eq("status", "pending")
            .order("created_at", { ascending: false });

          if (simpleError) {
            console.error(
              "Error fetching simple group invitations:",
              simpleError
            );
            setGroupInvitations([]);
            return;
          }

          // Manually fetch profile data for each invitation
          const invitationsWithProfiles = await Promise.all(
            (simpleData || []).map(async (invitation) => {
              const [invitedUser, invitedBy] = await Promise.all([
                supabase
                  .from("profiles")
                  .select("id, username, fullname, avatar_url, email")
                  .eq("id", invitation.invited_user_id)
                  .single(),
                supabase
                  .from("profiles")
                  .select("id, username, fullname, avatar_url")
                  .eq("id", invitation.invited_by_id)
                  .single(),
              ]);

              return {
                ...invitation,
                invited_user: invitedUser.data || undefined,
                invited_by: invitedBy.data || undefined,
              } as GroupInvitation;
            })
          );

          setGroupInvitations(invitationsWithProfiles);
          return;
        }

        console.error("Error fetching group invitations:", error);
        toast({
          title: "Warning",
          description: "Could not load pending invitations",
          variant: "default",
        });
        setGroupInvitations([]);
        return;
      }

      const formattedInvitations =
        data?.map((item: any) => ({
          ...item,
          invited_user: Array.isArray(item.invited_user)
            ? item.invited_user[0]
            : item.invited_user,
          invited_by: Array.isArray(item.invited_by)
            ? item.invited_by[0]
            : item.invited_by,
        })) || [];

      setGroupInvitations(formattedInvitations);
    } catch (error: any) {
      console.error("Error in fetchGroupInvitations:", error);
      toast({
        title: "Warning",
        description: `Could not load invitations: ${
          error.message || "Unknown error"
        }`,
        variant: "default",
      });
      setGroupInvitations([]);
    }
  };

  // Accept invitation
  const acceptInvitation = async (invitationId: string) => {
    try {
      const { error } = await supabase
        .from("group_invitations")
        .update({ status: "accepted" })
        .eq("id", invitationId);

      if (error) {
        console.error("Error accepting invitation:", error);
        toast({
          title: "Error",
          description: "Failed to accept invitation",
          variant: "destructive",
        });
        return;
      }

      // Find the invitation to get user data
      const invitation = groupInvitations.find(
        (inv) => inv.id === invitationId
      );
      if (invitation && selectedGroup) {
        // Add user to group members
        const { error: memberError } = await supabase
          .from("group_members")
          .insert([
            {
              group_id: selectedGroup.id,
              user_id: invitation.invited_user_id,
              role: "member",
            },
          ]);

        if (memberError) {
          console.error("Error adding member to group:", memberError);
        }
      }

      toast({
        title: "Success",
        description: "Invitation accepted successfully!",
      });

      // Refresh data
      if (selectedGroup) {
        fetchGroupInvitations(selectedGroup.id);
        fetchGroupMembers(selectedGroup.id);
      }
    } catch (error) {
      console.error("Error in acceptInvitation:", error);
    }
  };

  // Decline invitation
  const declineInvitation = async (invitationId: string) => {
    try {
      const { error } = await supabase
        .from("group_invitations")
        .update({ status: "declined" })
        .eq("id", invitationId);

      if (error) {
        console.error("Error declining invitation:", error);
        toast({
          title: "Error",
          description: "Failed to decline invitation",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Success",
        description: "Invitation declined",
      });

      // Refresh invitations
      if (selectedGroup) {
        fetchGroupInvitations(selectedGroup.id);
      }
    } catch (error) {
      console.error("Error in declineInvitation:", error);
    }
  };

  // Check if user is member of a group
  const isUserMemberOfGroup = (groupId: string) => {
    return (
      userGroups.some((group) => group.id === groupId) ||
      joinedGroups.some((group) => group.id === groupId)
    );
  };

  // Get user role in a specific group
  const getUserRoleInGroup = (groupId: string) => {
    // Check in userGroups first (these are groups where user has some role)
    const userGroup = userGroups.find((group) => group.id === groupId);
    if (userGroup) {
      return userGroup.member_role; // This comes from group_members table
    }

    // Check in joinedGroups
    const joinedGroup = joinedGroups.find((group) => group.id === groupId);
    if (joinedGroup) {
      return joinedGroup.member_role || "member";
    }

    return "";
  };

  // Role-based permission helpers
  const canManageGroup = (groupId: string) => {
    const role = getUserRoleInGroup(groupId);
    return role === "owner" || role === "admin";
  };

  const canEditGroupSettings = (groupId: string) => {
    const role = getUserRoleInGroup(groupId);
    return role === "owner";
  };

  const canInviteUsers = (groupId: string) => {
    const role = getUserRoleInGroup(groupId);
    return role === "owner" || role === "admin";
  };

  const canManageMembers = (groupId: string) => {
    const role = getUserRoleInGroup(groupId);
    return role === "owner" || role === "admin";
  };

  const isGroupOwner = (groupId: string) => {
    const role = getUserRoleInGroup(groupId);
    return role === "owner";
  };

  // Normalize group settings to ensure all required fields have default values
  const normalizeGroupSettings = (group: Group): Group => {
    return {
      ...group,
      settings: {
        members_can_invite: group.settings?.members_can_invite ?? false,
        admins_approval: group.settings?.admins_approval ?? true,
        is_public: group.settings?.is_public ?? false,
        max_members: group.settings?.max_members ?? "50",
      },
    };
  };

  // Handle opening group settings
  const handleGroupSettings = (group: Group) => {
    setSelectedGroupForSettings(normalizeGroupSettings(group));
    setSettingsDialogOpen(true);
  };

  // Handle group update from settings
  const handleGroupUpdate = (updatedGroup?: Group) => {
    if (!updatedGroup) {
      // Just refresh data if no specific group provided
      fetchUserGroups();
      fetchAllGroups();
      return;
    }

    // Update the group in relevant states
    setUserGroups((prev) =>
      prev.map((g) => (g.id === updatedGroup.id ? updatedGroup : g))
    );
    setAllGroups((prev) =>
      prev.map((g) => (g.id === updatedGroup.id ? updatedGroup : g))
    );
    setJoinedGroups((prev) =>
      prev.map((g) => (g.id === updatedGroup.id ? updatedGroup : g))
    );

    if (selectedGroup?.id === updatedGroup.id) {
      setSelectedGroup(updatedGroup);
    }
  };

  // Handle invite user
  const handleInviteUser = (group: Group) => {
    setSelectedGroupForInvite(group);
    setInviteDialogOpen(true);
  };

  // Handle edit cover
  const handleEditCover = (group: Group) => {
    setSelectedGroupForCover(group);
    setCoverImageUrl(group.cover_url || "");
    setCoverEditDialogOpen(true);
  };

  // Upload cover image
  const uploadCoverImage = async (file: File, groupId: string) => {
    try {
      setUploadingCover(true);

      // Create a unique filename
      const fileExt = file.name.split(".").pop();
      const fileName = `${groupId}-cover-${Date.now()}.${fileExt}`;

      // First, ensure the bucket exists by trying to create it
      const { error: bucketError } = await supabase.storage.createBucket(
        "group-covers",
        {
          public: true,
          allowedMimeTypes: ["image/*"],
          fileSizeLimit: 5242880, // 5MB
        }
      );

      // Ignore error if bucket already exists
      if (bucketError && !bucketError.message?.includes("already exists")) {
        console.warn(
          "Note: Using existing storage bucket or alternative approach"
        );
      }

      // Try uploading to group-covers first, fallback to quiz_images if it fails
      let uploadResult = await supabase.storage
        .from("group-covers")
        .upload(fileName, file);

      // If group-covers fails, try quiz_images bucket
      if (uploadResult.error) {
        console.log("Fallback: Using quiz_images bucket for group cover");
        const fallbackPath = `groups/${fileName}`;
        uploadResult = await supabase.storage
          .from("quiz_images")
          .upload(fallbackPath, file);

        if (uploadResult.error) {
          console.error("Error uploading cover:", uploadResult.error);
          toast({
            title: "Error",
            description: `Failed to upload cover image: ${uploadResult.error.message}`,
            variant: "destructive",
          });
          return null;
        }

        // Get public URL from quiz_images bucket
        const {
          data: { publicUrl },
        } = supabase.storage.from("quiz_images").getPublicUrl(fallbackPath);

        return publicUrl;
      }

      // Get public URL from group-covers bucket
      const {
        data: { publicUrl },
      } = supabase.storage.from("group-covers").getPublicUrl(fileName);

      return publicUrl;
    } catch (error: any) {
      console.error("Error in uploadCoverImage:", error);
      toast({
        title: "Error",
        description: `Failed to upload cover image: ${
          error.message || "Unknown error"
        }`,
        variant: "destructive",
      });
      return null;
    } finally {
      setUploadingCover(false);
    }
  };

  // Update group cover
  const updateGroupCover = async () => {
    if (!selectedGroupForCover || !user) return;

    try {
      setUploadingCover(true);

      let newCoverUrl = coverImageUrl;

      // If a new file is selected, upload it
      if (coverImageFile) {
        const uploadedUrl = await uploadCoverImage(
          coverImageFile,
          selectedGroupForCover.id
        );
        if (!uploadedUrl) return;
        newCoverUrl = uploadedUrl;
      }

      // Update group in database
      const { error } = await supabase
        .from("groups")
        .update({ cover_url: newCoverUrl })
        .eq("id", selectedGroupForCover.id);

      if (error) {
        console.error("Error updating group cover:", error);
        toast({
          title: "Error",
          description: "Failed to update group cover",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Success",
        description: "Group cover updated successfully!",
      });

      // Update local state
      const updatedGroup = { ...selectedGroupForCover, cover_url: newCoverUrl };
      setUserGroups((prev) =>
        prev.map((g) => (g.id === updatedGroup.id ? updatedGroup : g))
      );
      setAllGroups((prev) =>
        prev.map((g) => (g.id === updatedGroup.id ? updatedGroup : g))
      );
      setJoinedGroups((prev) =>
        prev.map((g) => (g.id === updatedGroup.id ? updatedGroup : g))
      );

      if (selectedGroup?.id === updatedGroup.id) {
        setSelectedGroup(updatedGroup);
      }

      // Close dialog
      setCoverEditDialogOpen(false);
      setCoverImageFile(null);
      setCoverImageUrl("");
      setSelectedGroupForCover(null);
    } catch (error) {
      console.error("Error in updateGroupCover:", error);
      toast({
        title: "Error",
        description: "Failed to update group cover",
        variant: "destructive",
      });
    } finally {
      setUploadingCover(false);
    }
  };

  // Create group function
  const createGroup = async () => {
    if (!user || !groupName.trim()) {
      toast({
        title: "Validation Error",
        description: "Please enter a group name",
        variant: "destructive",
      });
      return;
    }

    // Additional validation
    if (groupName.trim().length < 3) {
      toast({
        title: "Validation Error",
        description: "Group name must be at least 3 characters long",
        variant: "destructive",
      });
      return;
    }

    if (groupName.trim().length > 50) {
      toast({
        title: "Validation Error",
        description: "Group name must be less than 50 characters",
        variant: "destructive",
      });
      return;
    }

    try {
      setCreating(true);

      // Get user profile ID (XID) first
      const { data: userProfile, error: profileError } = await supabase
        .from("profiles")
        .select("id")
        .eq("auth_user_id", user.id)
        .maybeSingle();

      if (profileError || !userProfile) {
        console.error("Error fetching user profile:", profileError);
        toast({
          title: "Error",
          description:
            "Failed to get user profile. Please try logging out and back in.",
          variant: "destructive",
        });
        setCreating(false);
        return;
      }

      // Generate unique invite code
      const generateInviteCode = async () => {
        let attempts = 0;
        const maxAttempts = 10;

        while (attempts < maxAttempts) {
          const code = Math.random()
            .toString(36)
            .substring(2, 10)
            .toUpperCase();

          // Check if code already exists
          const { data: existingGroup } = await supabase
            .from("groups")
            .select("id")
            .eq("invite_code", code)
            .maybeSingle();

          if (!existingGroup) {
            return code;
          }

          attempts++;
        }

        // Fallback with timestamp if all attempts fail
        return (
          Math.random().toString(36).substring(2, 6).toUpperCase() +
          Date.now().toString().slice(-4)
        );
      };

      const inviteCodeGenerated = await generateInviteCode();
      console.log("Generated invite code:", inviteCodeGenerated);

      // Prepare creator member data (normalized structure) - using profiles.id (XID)
      // Only store user_id and role
      // Username, fullname, avatar_url will be fetched from profiles table via JOIN
      const creatorMember = {
        user_id: userProfile.id,
        role: "owner",
      };

      // Prepare default settings for new group that matches database structure
      const defaultSettings = {
        members_can_invite: false,
        admins_approval: isPublic ? false : true, // Public groups don't require approval by default, private groups do
        is_public: isPublic,
        max_members: "50", // Must be string as per constraint
      };

      // Log the data being inserted for debugging
      const insertData = {
        name: groupName.trim(),
        description: groupDescription.trim(),
        invite_code: inviteCodeGenerated,
        creator_id: userProfile.id,
        members: [creatorMember], // Add creator as owner immediately
        settings: defaultSettings, // Add default settings (includes is_public and max_members)
      };

      console.log("🔍 [CREATE-GROUP] Debug info:", {
        user: user,
        userId: user?.id,
        userEmail: user?.email,
        insertData: insertData,
        groupName: groupName.trim(),
        isPublic: isPublic,
        creatorMember: creatorMember,
        defaultSettings: defaultSettings,
      });

      // Verify user is authenticated
      if (!user?.id) {
        console.error("User not authenticated or user.id is missing");
        toast({
          title: "Authentication Error",
          description: "You must be logged in to create a group",
          variant: "destructive",
        });
        return;
      }

      const { data: groupData, error: groupError } = await supabase
        .from("groups")
        .insert([insertData])
        .select()
        .single();

      if (groupError) {
        console.error("❌ [CREATE-GROUP] Full error details:", {
          error: groupError,
          message: groupError.message,
          details: groupError.details,
          hint: groupError.hint,
          code: groupError.code,
          insertData: JSON.stringify(insertData, null, 2),
          userAuth: {
            userId: user?.id,
            userEmail: user?.email,
            isAuthenticated: !!user,
          },
        });

        // Handle specific error codes
        let errorMessage = "Failed to create group";
        if (groupError.code === "23505") {
          if (groupError.message?.includes("invite_code")) {
            errorMessage = "Invite code already exists. Please try again.";
          } else {
            errorMessage = "A group with this name already exists.";
          }
        } else if (groupError.code === "42501") {
          errorMessage =
            "Permission denied. Please make sure you are logged in.";
        } else if (groupError.code === "23503") {
          errorMessage = "Invalid user reference. Please log in again.";
        } else if (groupError.message) {
          errorMessage = groupError.message;
        }

        toast({
          title: "Error",
          description: errorMessage,
          variant: "destructive",
        });
        return;
      }

      console.log(
        "✅ [CREATE-GROUP] Group created successfully with creator as owner:",
        {
          groupId: groupData.id,
          groupName: groupData.name,
          creatorAdded: groupData.members?.length > 0,
        }
      );

      toast({
        title: "Success",
        description: "Group created successfully!",
      });

      // Reset form
      setGroupName("");
      setGroupDescription("");
      setIsPublic(false);
      setCreateDialogOpen(false);

      // Refresh data
      fetchUserGroups();
      fetchAllGroups();
    } catch (error) {
      console.error("Error in createGroup:", {
        error,
        message: error instanceof Error ? error.message : "Unknown error",
        stack: error instanceof Error ? error.stack : undefined,
      });
      toast({
        title: "Error",
        description: "An unexpected error occurred while creating the group",
        variant: "destructive",
      });
    } finally {
      setCreating(false);
    }
  };

  // Join group by invite code - now creates join request
  const joinGroupByInvite = async () => {
    if (!user || !inviteCode.trim()) return;

    setJoiningByInvite(true);

    try {
      // Find group by invite code
      const { data: groupData, error: findError } = await supabase
        .from("groups")
        .select("id, name, settings")
        .eq("invite_code", inviteCode.trim().toUpperCase())
        .single();

      if (findError || !groupData) {
        toast({
          title: "Error",
          description: "Invalid invite code",
          variant: "destructive",
        });
        return;
      }

      // Check if user is already a member (from JSONB) and get settings
      const { data: groupCheckData, error: checkError } = await supabase
        .from("groups")
        .select("members, join_requests, settings")
        .eq("id", groupData.id)
        .single();

      if (checkError) {
        console.error("Error checking membership:", checkError);
        toast({
          title: "Error",
          description: "Failed to check membership status",
          variant: "destructive",
        });
        return;
      }

      // Get user profile for member/request data (including XID)
      const { data: userProfile, error: profileError } = await supabase
        .from("profiles")
        .select("id, username, fullname, avatar_url")
        .eq("auth_user_id", user.id)
        .maybeSingle();

      if (profileError || !userProfile) {
        console.error("Error fetching user profile:", profileError);
        toast({
          title: "Error",
          description:
            "Failed to get user profile. Please try logging out and back in.",
          variant: "destructive",
        });
        return;
      }

      // Check if already a member (using profiles.id XID)
      const existingMember = (groupCheckData?.members || []).find(
        (member: any) => member.user_id === userProfile.id
      );

      if (existingMember) {
        toast({
          title: "Info",
          description: "You are already a member of this group",
          variant: "default",
        });
        setInviteCode("");
        setJoinDialogOpen(false);
        return;
      }

      // Check if there's already a pending request (using profiles.id XID)
      const existingRequest = (groupCheckData?.join_requests || []).find(
        (req: any) => req.user_id === userProfile.id
      );

      if (existingRequest) {
        if (existingRequest.status === "pending") {
          toast({
            title: "Info",
            description:
              "You have already requested to join this group. Please wait for approval.",
            variant: "default",
          });
        } else if (existingRequest.status === "rejected") {
          toast({
            title: "Info",
            description:
              "Your previous request to join this group was rejected.",
            variant: "default",
          });
        }
        setInviteCode("");
        setJoinDialogOpen(false);
        return;
      }

      // Get group settings
      const groupSettings = groupCheckData?.settings || {};

      // Always create join request when joining by invite code
      {
        // Create join request for all invites
        try {
          console.log(
            "🔄 [JOIN-BY-INVITE] Creating join request for private group:",
            {
              groupId: groupData.id,
              userId: userProfile.id,
              groupName: groupData.name,
            }
          );

          // Get current group data
          const { data: groupJoinData, error: joinError } = await supabase
            .from("groups")
            .select("join_requests")
            .eq("id", groupData.id)
            .single();

          if (joinError) {
            console.error("Error fetching group data:", joinError);
            toast({
              title: "Error",
              description: "Failed to fetch group data",
              variant: "destructive",
            });
            return;
          }

          const currentJoinRequests = groupJoinData?.join_requests || [];

          // Check if user already has a pending request (using profiles.id XID)
          const existingRequest = currentJoinRequests.find(
            (req: any) =>
              req.user_id === userProfile.id && req.status === "pending"
          );

          if (existingRequest) {
            toast({
              title: "Info",
              description:
                "You have already requested to join this group. Please wait for approval.",
              variant: "default",
            });
            setInviteCode("");
            setJoinDialogOpen(false);
            return;
          }

          // Create new join request (optimized structure) - using profiles.id (XID)
          const newJoinRequest = {
            id: generateXID(),
            user_id: userProfile.id,
            status: "pending",
            requested_at: new Date().toISOString(),
          };

          // Add to join requests array
          const updatedJoinRequests = [...currentJoinRequests, newJoinRequest];

          // Update group with new join request
          const { error: requestError } = await supabase
            .from("groups")
            .update({ join_requests: updatedJoinRequests })
            .eq("id", groupData.id);

          if (requestError) {
            console.error("Error creating join request:", requestError);
            toast({
              title: "Error",
              description: "Failed to send join request",
              variant: "destructive",
            });
            return;
          }

          // Notify group admins about the new join request
          try {
            // Get group members from JSONB to find admins/owners
            const { data: groupMembersData, error: membersError } =
              await supabase
                .from("groups")
                .select("members")
                .eq("id", groupData.id)
                .single();

            if (!membersError && groupMembersData?.members) {
              const admins = groupMembersData.members.filter(
                (member: any) =>
                  member.role === "owner" || member.role === "admin"
              );

              if (admins.length > 0) {
                const notifications = admins.map((admin: any) => ({
                  user_id: admin.user_id,
                  type: "join_request",
                  title: "New Join Request",
                  message: `${
                    userProfile.username || user.email
                  } wants to join "${groupData.name}" via invite code`,
                  read: false,
                }));

                await supabase.from("notifications").insert(notifications);
              }
            }
          } catch (notifyError) {
            console.warn(
              "Could not notify admins about join request:",
              notifyError
            );
          }

          console.log(
            "✅ [JOIN-BY-INVITE] Join request created successfully for group:",
            groupData.id
          );

          // Update local state to reflect pending request
          setUserPendingRequests((prev) => [...prev, groupData.id]);

          toast({
            title: "Request Sent",
            description: `Your request to join "${groupData.name}" has been sent. You'll receive a notification when the owner/admin reviews your request.`,
            duration: 5000,
          });
        } catch (joinError) {
          console.error("Error creating join request:", joinError);
          toast({
            title: "Error",
            description: "Unable to send join request. Please try again later.",
            variant: "destructive",
          });
          return;
        }
      }

      // Refresh data and close dialog
      fetchUserGroups();
      fetchAllGroups();
      setInviteCode("");
      setJoinDialogOpen(false);
    } catch (error) {
      console.error("Error in joinGroupByInvite:", error);
      toast({
        title: "Error",
        description: "An unexpected error occurred",
        variant: "destructive",
      });
    } finally {
      setJoiningByInvite(false);
    }
  };

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/auth/login");
      return;
    }
    if (user) {
      fetchUserProfile();
      fetchUserGroups();
      fetchAllGroups();
      fetchUserPendingRequests();
    }
  }, [user, authLoading]);

  // Filter groups based on search query
  useEffect(() => {
    if (!searchQuery.trim()) {
      setFilteredGroups(allGroups);
    } else {
      const filtered = allGroups.filter(
        (group) =>
          group.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (group.description || "")
            .toLowerCase()
            .includes(searchQuery.toLowerCase())
      );
      setFilteredGroups(filtered);
    }
  }, [searchQuery, allGroups]);

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 flex items-center justify-center">
        <motion.div
          className="text-center"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
        >
          <div className="relative inline-block mb-6">
            <motion.div
              className="absolute inset-0 bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 rounded-full blur-xl opacity-50"
              animate={{ scale: [1, 1.3, 1], rotate: [0, 180, 360] }}
              transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
            />
            <div className="relative w-20 h-20 border-4 border-transparent border-t-blue-600 border-r-purple-600 border-b-pink-600 rounded-full animate-spin mx-auto"></div>
          </div>
          <motion.p
            className="text-lg font-semibold bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent"
            animate={{ opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 1.5, repeat: Infinity }}
          >
            {authLoading
              ? "Loading authentication..."
              : "Loading amazing groups..."}
          </motion.p>
        </motion.div>
      </div>
    );
  }

  // Helper function to get translated text with fallback
  const getTranslated = (key: string, fallback: string) => {
    try {
      return t(key);
    } catch {
      return fallback;
    }
  };

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50/30 to-purple-50/30 w-full">
        <div className="relative">
          {/* Ultra Modern Hero Section with Animated Gradient */}
          <section className="relative bg-gradient-to-br from-blue-600 via-purple-600 to-pink-600 text-white pt-2 overflow-hidden">
            {/* Animated background elements */}
    
            <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20 pt-2">
              <div className="text-center">
                {/* Title with animated gradient */}
                <motion.div
                  initial={{ opacity: 0, y: -20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6 }}
                >
                  <h1 className="text-5xl md:text-6xl font-extrabold mb-10 bg-clip-text text-transparent bg-gradient-to-r from-white via-blue-100 to-white">
                    Discover Groups
                  </h1>
                </motion.div>

                {/* Modern Search Bar with Glass Morphism */}
                <motion.div
                  className="max-w-3xl mx-auto"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.6, delay: 0.4 }}
                >
                  <div className="relative">
                    <div className="absolute -inset-0.5 bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 rounded-2xl blur opacity-60"></div>
                    <div className="relative flex items-center bg-white/10 backdrop-blur-md rounded-2xl border border-white/20 shadow-2xl overflow-hidden">
                      <div className="relative flex-1">
                        <Search className="absolute left-5 top-1/2 transform -translate-y-1/2 h-6 w-6 text-white/70" />
                        <Input
                          type="text"
                          placeholder="Search for amazing groups..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          onKeyPress={(e) =>
                            e.key === "Enter" && handleSearch()
                          }
                          className="pl-14 pr-4 py-7 text-lg bg-transparent border-0 text-white placeholder:text-white/60 font-medium"
                        />
                      </div>
                      <motion.div
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                      >
                        <Button
                          onClick={handleSearch}
                          className="m-2 px-8 py-6 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white rounded-xl font-semibold text-base shadow-lg hover:shadow-xl transition-all duration-300 border-0"
                        >
                          <Search className="w-5 h-5 mr-2" />
                          Search
                        </Button>
                      </motion.div>
                    </div>
                  </div>
                </motion.div>

                {/* Mobile: Join Group and Create Group Buttons */}
                <motion.div
                  className="flex md:hidden items-center justify-center gap-3 mt-6 max-w-3xl mx-auto px-4"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.6 }}
                >
                  {/* Join Group Button - Mobile Only */}
                  <motion.div
                    className="flex-1"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <Button
                      onClick={() => setJoinDialogOpen(true)}
                      variant="outline"
                      className="w-full border-2 border-white/30 bg-white/10 backdrop-blur-md text-white hover:bg-white/20 hover:border-white/50 shadow-lg transition-all duration-300 rounded-xl px-4 py-6 font-semibold"
                    >
                      <UserPlus className="w-5 h-5 mr-2" />
                      Join with Code
                    </Button>
                  </motion.div>

                  {/* Create Group Button - Mobile Only */}
                  <motion.div
                    className="flex-1"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <Button
                      onClick={() => setCreateDialogOpen(true)}
                      className="w-full bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 px-4 py-6 rounded-xl font-semibold relative overflow-hidden group"
                    >
                      <Plus className="w-5 h-5 mr-2 relative z-10" />
                      <span className="relative z-10">Create Group</span>
                    </Button>
                  </motion.div>
                </motion.div>
              </div>
            </div>

            {/* Wave separator */}
            <div className="absolute bottom-0 left-0 right-0">
              <svg
                className="w-full h-16 md:h-24 text-white"
                viewBox="0 0 1440 120"
                preserveAspectRatio="none"
                fill="currentColor"
              >
                <path d="M0,64L48,69.3C96,75,192,85,288,80C384,75,480,53,576,48C672,43,768,53,864,58.7C960,64,1056,64,1152,58.7C1248,53,1344,43,1392,37.3L1440,32L1440,120L1392,120C1344,120,1248,120,1152,120C1056,120,960,120,864,120C768,120,672,120,576,120C480,120,384,120,288,120C192,120,96,120,48,120L0,120Z"></path>
              </svg>
            </div>
          </section>

          {/* Modern Tabs Section with Glass Morphism */}
          <div className="bg-transparent absolute bottom-[-5%] left-0 right-0 z-20">
            <div className="px-4 sm:px-8 max-w-7xl mx-auto">
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.8 }}
              >
                <div className="relative">
                  {/* Glowing border effect */}
                  <div className="absolute -inset-0.5 bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 rounded-2xl blur opacity-40"></div>

                  <div className="relative bg-white/90 backdrop-blur-xl rounded-2xl shadow-2xl border border-white/50 overflow-hidden">
                    <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between p-2 gap-2">
                      {/* Left side - Modern Tabs */}
                      <Tabs
                        value={activeTab}
                        onValueChange={setActiveTab}
                        className="flex-1"
                      >
                        <TabsList className="bg-gray-100/50 backdrop-blur-sm p-1 h-auto w-full md:w-auto rounded-xl border border-gray-200/50">
                          <TabsTrigger
                            value="discover"
                            className="rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:to-purple-600 data-[state=active]:!text-white data-[state=active]:shadow-lg text-gray-600 py-3 px-4 sm:px-6 font-semibold transition-all duration-300 text-xs sm:text-sm md:text-base flex-1 md:flex-none data-[state=active]:[&>svg]:text-white"
                          >
                            <Search className="w-4 h-4 mr-2" />
                            Discover
                          </TabsTrigger>
                          <TabsTrigger
                            value="joined"
                            className="rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:to-purple-600 data-[state=active]:!text-white data-[state=active]:shadow-lg text-gray-600 py-3 px-4 sm:px-6 font-semibold transition-all duration-300 text-xs sm:text-sm md:text-base flex-1 md:flex-none data-[state=active]:[&>svg]:text-white"
                          >
                            <UserCheck className="w-4 h-4 mr-2" />
                            <span className="hidden sm:inline">
                              Joined Groups
                            </span>
                            <span className="inline sm:hidden">Joined</span>
                          </TabsTrigger>
                          <TabsTrigger
                            value="my-groups"
                            className="rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:to-purple-600 data-[state=active]:!text-white data-[state=active]:shadow-lg text-gray-600 py-3 px-4 sm:px-6 font-semibold transition-all duration-300 text-xs sm:text-sm md:text-base flex-1 md:flex-none data-[state=active]:[&>svg]:text-white"
                          >
                            <Crown className="w-4 h-4 mr-2" />
                            <span className="hidden sm:inline">My Groups</span>
                            <span className="inline sm:hidden">Mine</span>
                          </TabsTrigger>
                        </TabsList>
                      </Tabs>

                      {/* Right side - Action Buttons (Desktop Only) */}
                      <div className="hidden md:flex items-center space-x-3">
                        {/* Join group via code button */}
                        <motion.div
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                        >
                          <Button
                            onClick={() => setJoinDialogOpen(true)}
                            variant="outline"
                            className="border-2 border-blue-500 text-blue-600 hover:bg-blue-50 hover:border-blue-600 shadow-md hover:shadow-lg transition-all duration-300 rounded-xl px-4 py-2.5 font-semibold"
                          >
                            <UserPlus className="w-4 h-4 mr-2" />
                            <span>Join with Code</span>
                          </Button>
                        </motion.div>

                        {/* Create Group Button */}
                        <motion.div
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                        >
                          <Button
                            onClick={() => setCreateDialogOpen(true)}
                            className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 px-6 py-2.5 rounded-xl font-semibold relative overflow-hidden group"
                          >
                            <Plus className="w-5 h-5 mr-2 relative z-10" />
                            <span className="relative z-10">Create Group</span>
                          </Button>
                        </motion.div>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <main className="px-4 sm:px-8 pt-10 pb-12">
          {/* Groups List View */}
          <motion.div
            className="space-y-6"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            <div className="flex gap-6">
              {/* Main Content Area */}
              <div className="flex-1">
                <div className="space-y-6">
                  <Tabs
                    value={activeTab}
                    onValueChange={setActiveTab}
                    className="w-full"
                  >
                    {/* Discover Tab */}
                    <TabsContent value="discover" className="space-y-6">
                      <div>
                        <h2 className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent mb-2">
                          Discover
                        </h2>
                      </div>

                      {loading && filteredGroups.length === 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
                          {[...Array(6)].map((_, i) => (
                            <motion.div
                              key={i}
                              initial={{ opacity: 0, y: 20 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ duration: 0.3, delay: i * 0.1 }}
                              className="relative h-80 bg-white rounded-3xl overflow-hidden border border-gray-200 shadow-lg"
                            >
                              <div className="absolute inset-0 bg-gradient-to-r from-gray-100 via-gray-200 to-gray-100 animate-pulse">
                                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent animate-shimmer"></div>
                              </div>
                              {/* Header skeleton */}
                              <div className="h-40 bg-gradient-to-br from-blue-200 to-purple-200 animate-pulse"></div>
                              {/* Avatar skeleton */}
                              <div className="absolute top-28 left-1/2 transform -translate-x-1/2 w-24 h-24 bg-gray-300 rounded-full border-4 border-white animate-pulse z-20"></div>
                              {/* Content skeleton */}
                              <div className="pt-16 px-6 space-y-3">
                                <div className="h-6 bg-gray-200 rounded-lg w-3/4 mx-auto animate-pulse"></div>
                                <div className="h-4 bg-gray-200 rounded-lg w-full animate-pulse"></div>
                                <div className="h-4 bg-gray-200 rounded-lg w-5/6 mx-auto animate-pulse"></div>
                                <div className="pt-4 space-y-2">
                                  <div className="h-10 bg-gray-200 rounded-xl animate-pulse"></div>
                                </div>
                              </div>
                            </motion.div>
                          ))}
                        </div>
                      ) : filteredGroups.length === 0 ? (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.9, y: 20 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          transition={{ duration: 0.5 }}
                          className="text-center py-20"
                        >
                          <div className="relative inline-block mb-8">
                            <motion.div
                              className="absolute inset-0 bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 rounded-full blur-2xl opacity-30"
                              animate={{ scale: [1, 1.2, 1] }}
                              transition={{ duration: 3, repeat: Infinity }}
                            />
                            <div className="relative w-32 h-32 bg-gradient-to-br from-blue-100 to-purple-100 rounded-full mx-auto flex items-center justify-center border-4 border-white shadow-xl">
                              <Search className="w-16 h-16 text-gray-400" />
                            </div>
                          </div>
                          <motion.h3
                            className="text-2xl font-bold text-gray-800 mb-3"
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.2 }}
                          >
                            No groups found
                          </motion.h3>
                          <motion.p
                            className="text-gray-600 text-lg mb-6"
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.3 }}
                          >
                            Try adjusting your search or create a new group
                          </motion.p>
                          <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.4 }}
                          >
                            <Button
                              onClick={() => setCreateDialogOpen(true)}
                              className="bg-gradient-to-r from-blue-500 via-purple-600 to-pink-600 hover:from-blue-600 hover:via-purple-700 hover:to-pink-700 text-white shadow-lg hover:shadow-xl px-8 py-6 text-lg rounded-xl font-semibold"
                            >
                              <Plus className="w-5 h-5 mr-2" />
                              Create Your First Group
                            </Button>
                          </motion.div>
                        </motion.div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
                          {filteredGroups.map((group, index) => (
                            <motion.div
                              key={group.id}
                              initial={{ opacity: 0, y: 20 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{
                                duration: 0.3,
                                delay: index * 0.1,
                              }}
                            >
                              <GroupCard
                                group={group}
                                onJoin={joinGroup}
                                onViewDetails={viewGroupDetails}
                                onSettings={handleGroupSettings}
                                onCancelRequest={cancelJoinRequest}
                                isJoined={isUserMemberOfGroup(group.id)}
                                hasPendingRequest={userPendingRequests.includes(
                                  group.id
                                )}
                                currentUser={user}
                                userRole={getUserRoleInGroup(group.id)}
                                activeTab={activeTab}
                              />
                            </motion.div>
                          ))}
                        </div>
                      )}
                    </TabsContent>

                    {/* Joined Groups Tab */}
                    <TabsContent value="joined" className="space-y-6">
                      <div>
                        <h2 className="text-2xl font-bold bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent mb-2">
                          Joined Groups
                        </h2>
                      </div>

                      {joinedGroups.length === 0 ? (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.9, y: 20 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          transition={{ duration: 0.5 }}
                          className="text-center py-20"
                        >
                          <div className="relative inline-block mb-8">
                            <motion.div
                              className="absolute inset-0 bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 rounded-full blur-2xl opacity-30"
                              animate={{ scale: [1, 1.2, 1] }}
                              transition={{ duration: 3, repeat: Infinity }}
                            />
                            <div className="relative w-32 h-32 bg-gradient-to-br from-emerald-100 to-teal-100 rounded-full mx-auto flex items-center justify-center border-4 border-white shadow-xl">
                              <Users className="w-16 h-16 text-emerald-500" />
                            </div>
                          </div>
                          <motion.h3
                            className="text-2xl font-bold text-gray-800 mb-3"
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.2 }}
                          >
                            No joined groups yet
                          </motion.h3>
                          <motion.p
                            className="text-gray-600 text-lg mb-6 max-w-md mx-auto"
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.3 }}
                          >
                            Discover amazing communities and join groups that
                            match your interests
                          </motion.p>
                          <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.4 }}
                          >
                            <Button
                              onClick={() => setActiveTab("discover")}
                              className="bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white shadow-lg hover:shadow-xl px-8 py-6 text-lg rounded-xl font-semibold"
                            >
                              <Search className="w-5 h-5 mr-2" />
                              Discover Groups
                            </Button>
                          </motion.div>
                        </motion.div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
                          {joinedGroups.map((group, index) => (
                            <motion.div
                              key={group.id}
                              initial={{ opacity: 0, y: 20 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{
                                duration: 0.3,
                                delay: index * 0.1,
                              }}
                            >
                              <GroupCard
                                group={group}
                                onJoin={joinGroup}
                                onViewDetails={viewGroupDetails}
                                onSettings={handleGroupSettings}
                                onCancelRequest={cancelJoinRequest}
                                isJoined={true}
                                hasPendingRequest={false}
                                currentUser={user}
                                userRole={getUserRoleInGroup(group.id)}
                                activeTab={activeTab}
                              />
                            </motion.div>
                          ))}
                        </div>
                      )}
                    </TabsContent>

                    {/* My Groups Tab */}
                    <TabsContent value="my-groups" className="space-y-6">
                      <div>
                        <h2 className="text-2xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent mb-2">
                          My Groups
                        </h2>
                      </div>

                      {userGroups.length === 0 ? (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.9, y: 20 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          transition={{ duration: 0.5 }}
                          className="text-center py-20"
                        >
                          <div className="relative inline-block mb-8">
                            <motion.div
                              className="absolute inset-0 bg-gradient-to-r from-purple-400 via-pink-400 to-rose-400 rounded-full blur-2xl opacity-30"
                              animate={{ scale: [1, 1.2, 1] }}
                              transition={{ duration: 3, repeat: Infinity }}
                            />
                            <div className="relative w-32 h-32 bg-gradient-to-br from-purple-100 to-pink-100 rounded-full mx-auto flex items-center justify-center border-4 border-white shadow-xl">
                              <Crown className="w-16 h-16 text-purple-500" />
                            </div>
                          </div>
                          <motion.h3
                            className="text-2xl font-bold text-gray-800 mb-3"
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.2 }}
                          >
                            No groups created yet
                          </motion.h3>
                          <motion.p
                            className="text-gray-600 text-lg mb-6 max-w-md mx-auto"
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.3 }}
                          >
                            Create your first group and start building an
                            amazing community
                          </motion.p>
                          <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.4 }}
                          >
                            <Button
                              onClick={() => setCreateDialogOpen(true)}
                              className="bg-gradient-to-r from-purple-500 via-pink-600 to-rose-600 hover:from-purple-600 hover:via-pink-700 hover:to-rose-700 text-white shadow-lg hover:shadow-xl px-8 py-6 text-lg rounded-xl font-semibold"
                            >
                              <Plus className="w-5 h-5 mr-2" />
                              Create Your First Group
                            </Button>
                          </motion.div>
                        </motion.div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
                          {userGroups.map((group, index) => (
                            <motion.div
                              key={group.id}
                              initial={{ opacity: 0, y: 20 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{
                                duration: 0.3,
                                delay: index * 0.1,
                              }}
                            >
                              <GroupCard
                                group={group}
                                onJoin={joinGroup}
                                onViewDetails={viewGroupDetails}
                                onSettings={handleGroupSettings}
                                onCancelRequest={cancelJoinRequest}
                                isJoined={true}
                                hasPendingRequest={false}
                                currentUser={user}
                                userRole={getUserRoleInGroup(group.id)}
                                activeTab={activeTab}
                              />
                            </motion.div>
                          ))}
                        </div>
                      )}
                    </TabsContent>
                  </Tabs>
                </div>
              </div>
            </div>
          </motion.div>
        </main>

        {/* Create Group Dialog */}
        <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New Group</DialogTitle>
            </DialogHeader>

            <div className="space-y-2">
              <div>
                <Label htmlFor="groupName">Group Name</Label>
                <Input
                  id="groupName"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="Enter group name"
                />
              </div>

              <div>
                <Label htmlFor="groupDescription">Description</Label>
                <Textarea
                  id="groupDescription"
                  value={groupDescription}
                  onChange={(e) => setGroupDescription(e.target.value)}
                  placeholder="Describe your group"
                  rows={3}
                />
              </div>

              <div className="flex items-center space-x-2">
                <Toggle
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  size="large"
                >
                  <Label htmlFor="isPublic">Make group public</Label>
                </Toggle>
              </div>
            </div>

            <div className="flex justify-end space-x-2 mt-6">
              <Button
                variant="outline"
                onClick={() => setCreateDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                onClick={createGroup}
                className="bg-gradient-to-r from-blue-500 via-purple-500 to-indigo-600 hover:from-blue-600 hover:via-purple-600 hover:to-indigo-700"
                disabled={creating || !groupName.trim()}
              >
                {creating ? "Creating..." : "Create"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Join Group Dialog */}
        <Dialog open={joinDialogOpen} onOpenChange={setJoinDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Join Group</DialogTitle>
            </DialogHeader>

            <div className="space-y-2">
              <div>
                <Label htmlFor="inviteCode">Invite Code</Label>
                <Input
                  id="inviteCode"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder="Enter invite code"
                />
              </div>
            </div>

            <div className="flex justify-end space-x-2 mt-6">
              <Button
                variant="outline"
                onClick={() => setJoinDialogOpen(false)}
                disabled={joiningByInvite}
              >
                Cancel
              </Button>
              <Button
                onClick={joinGroupByInvite}
                className="bg-gradient-to-r from-blue-500 via-purple-500 to-indigo-600 hover:from-blue-600 hover:via-purple-600 hover:to-indigo-700"
                disabled={joiningByInvite || !inviteCode.trim()}
              >
                {joiningByInvite ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2" />
                    Processing...
                  </>
                ) : (
                  "Join Group"
                )}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Group Settings Modal */}
        {selectedGroupForSettings && (
          <GroupSettingsDialog
            open={settingsDialogOpen}
            onOpenChange={(open) => {
              if (!open) {
                setSettingsDialogOpen(false);
                setSelectedGroupForSettings(null);
              }
            }}
            group={selectedGroupForSettings}
            onGroupUpdate={handleGroupUpdate}
            onGroupDeleted={() => {
              // Close dialog and refresh groups list after deletion
              setSettingsDialogOpen(false);
              setSelectedGroupForSettings(null);
              setSelectedGroup(null);
              // Refresh all groups data
              fetchUserGroups();
              fetchAllGroups();
            }}
          />
        )}

        {/* Invite User Modal */}
        {selectedGroupForInvite && (
          <InviteUserModal
            isOpen={inviteDialogOpen}
            onClose={() => {
              setInviteDialogOpen(false);
              setSelectedGroupForInvite(null);
            }}
            group={selectedGroupForInvite}
            currentUser={user}
          />
        )}

        {/* Cover Edit Dialog */}
        <Dialog
          open={coverEditDialogOpen}
          onOpenChange={setCoverEditDialogOpen}
        >
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Edit Group Cover</DialogTitle>
              <DialogDescription>
                Upload a new cover image for your group
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              {/* Current/Preview Cover */}
              <div className="space-y-2">
                <Label>Current Cover</Label>
                <div className="w-full h-32 rounded-lg overflow-hidden border">
                  {coverImageFile ? (
                    <img
                      src={URL.createObjectURL(coverImageFile)}
                      alt="Preview"
                      className="w-full h-full object-cover"
                    />
                  ) : coverImageUrl ? (
                    <img
                      src={coverImageUrl}
                      alt="Current cover"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-r from-gray-200 to-gray-300 flex items-center justify-center">
                      <span className="text-gray-500">No cover image</span>
                    </div>
                  )}
                </div>
              </div>

              {/* File Upload */}
              <div className="space-y-2">
                <Label htmlFor="cover-upload">Upload New Cover</Label>
                <Input
                  id="cover-upload"
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setCoverImageFile(file);
                    }
                  }}
                  className="cursor-pointer"
                />
                <p className="text-xs text-gray-500">
                  Recommended size: 1200x400px. Maximum file size: 5MB
                </p>
              </div>

              {/* Cover URL Input */}
              <div className="space-y-2">
                <Label htmlFor="cover-url">Or Enter Image URL</Label>
                <Input
                  id="cover-url"
                  type="url"
                  placeholder="https://example.com/image.jpg"
                  value={coverImageUrl}
                  onChange={(e) => {
                    setCoverImageUrl(e.target.value);
                    setCoverImageFile(null); // Clear file if URL is entered
                  }}
                />
              </div>
            </div>

            <div className="flex justify-end space-x-2 mt-6">
              <Button
                variant="outline"
                onClick={() => setCoverEditDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                onClick={updateGroupCover}
                disabled={uploadingCover || (!coverImageFile && !coverImageUrl)}
              >
                {uploadingCover ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2" />
                    Updating...
                  </>
                ) : (
                  "Update Cover"
                )}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}

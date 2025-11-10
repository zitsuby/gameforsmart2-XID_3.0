"use client";

import React, { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users,
  UserPlus,
  Copy,
  Check,
  LogOut,
  Crown,
  Shield,
  User,
  Globe,
  Lock,
  Settings,
  ArrowLeft,
  Send,
  MoreVertical,
  Edit,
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
  UserMinus,
  ShieldCheck,
  ShieldX,
  Plus,
  Clock as ClockIcon,
  CheckCircle,
  XCircle,
  Bell,
  Camera,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Image from "next/image";
import Link from "next/link";
import NotificationBell from "@/components/notifications/notification-bell";
import GroupSettingsDialog from "@/components/groups/group-settings-dialog";

// Types
interface Group {
  id: string;
  name: string;
  description: string;
  avatar_url: string;
  cover_url?: string;
  created_at: string;
  member_count: number;
  invite_code: string;
  member_role: string;
  settings: {
    is_public: boolean;
    members_can_invite: boolean;
    admins_approval: boolean;
    max_members: string;
  };
}

interface GroupMember {
  id: string;
  username: string;
  fullname?: string;
  avatar_url?: string;
  role: string;
}

interface GroupActivity {
  id: string;
  description: string;
  type: string;
  created_at: string;
  user: {
    username: string;
    avatar_url?: string;
  };
}

interface JoinRequest {
  id: string;
  user_id: string;
  created_at: string;
  user?: {
    username: string;
    fullname?: string;
    avatar_url?: string;
    email?: string;
  };
}

function GroupDetailPageContent({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();

  const [group, setGroup] = useState<Group | null>(null);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [activities, setActivities] = useState<GroupActivity[]>([]);
  const [joinRequests, setJoinRequests] = useState<JoinRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("timeline");
  const [inviteCodeCopied, setInviteCodeCopied] = useState(false);

  // Member management states
  const [addUserDialogOpen, setAddUserDialogOpen] = useState(false);
  const [usernameToAdd, setUsernameToAdd] = useState("");
  const [addingUser, setAddingUser] = useState(false);
  const [searchingUser, setSearchingUser] = useState(false);
  const [foundUser, setFoundUser] = useState<any>(null);
  const [sendingInvitation, setSendingInvitation] = useState(false);

  // Role management states
  const [roleChangeDialogOpen, setRoleChangeDialogOpen] = useState(false);
  const [selectedMemberForRole, setSelectedMemberForRole] = useState<GroupMember | null>(null);
  const [newRole, setNewRole] = useState<string>("");
  const [changingRole, setChangingRole] = useState(false);

  // Kick member states
  const [kickDialogOpen, setKickDialogOpen] = useState(false);
  const [selectedMemberForKick, setSelectedMemberForKick] = useState<GroupMember | null>(null);
  const [kickingMember, setKickingMember] = useState(false);

  // Current user's role in the group
  const [currentUserRole, setCurrentUserRole] = useState<string>("");

  // Join request management states
  const [processingRequestId, setProcessingRequestId] = useState<string | null>(null);

  // User profile state
  const [userProfile, setUserProfile] = useState<any>(null);

  // Group settings dialog state
  const [settingsDialogOpen, setSettingsDialogOpen] = useState(false);

  const groupId = resolvedParams.id;

  // Mock data for demonstration
  useEffect(() => {
    // Simulate loading group data
    setTimeout(() => {
      setGroup({
        id: "1",
        name: "belajar bersama 11 SIJA",
        description: "Group untuk belajar bersama siswa 11 SIJA",
        avatar_url: "",
        cover_url: "",
        created_at: "2025-09-24",
        member_count: 4,
        invite_code: "INV-GROUP-001",
        member_role: "owner",
        settings: {
          is_public: true,
          members_can_invite: true,
          admins_approval: true,
          max_members: "50"
        }
      });
      
      setMembers([
        { id: "1", username: "john_doe", fullname: "John Doe", avatar_url: undefined, role: "owner" },
        { id: "2", username: "jane_smith", fullname: "Jane Smith", avatar_url: undefined, role: "admin" },
        { id: "3", username: "bob_wilson", fullname: "Bob Wilson", avatar_url: undefined, role: "member" },
        { id: "4", username: "alice_johnson", fullname: "Alice Johnson", avatar_url: undefined, role: "member" },
      ]);

      setJoinRequests([
        {
          id: "1",
          user_id: "5",
          created_at: "2025-09-24",
          user: {
            username: "new_user",
            fullname: "New User",
            avatar_url: undefined,
            email: "newuser@example.com"
          }
        }
      ]);

      setCurrentUserRole("owner");
      setLoading(false);
    }, 1000);
  }, []);

  // Helper functions
  const canManageMembers = () => {
    return currentUserRole === "owner" || currentUserRole === "admin";
  };

  const canViewInviteCode = () => {
    return canManageMembers();
  };

  const canPromoteToAdmin = () => {
    return currentUserRole === "owner";
  };

  const canKickMember = (memberRole: string) => {
    if (currentUserRole === "owner") return memberRole !== "owner";
    if (currentUserRole === "admin") return memberRole === "member";
    return false;
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case "owner":
        return <Crown className="w-3 h-3 text-yellow-500" />;
      case "admin":
        return <Shield className="w-3 h-3 text-blue-500" />;
      default:
        return <User className="w-3 h-3 text-gray-400" />;
    }
  };

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case "owner":
        return "text-yellow-700 border-yellow-300 bg-yellow-50";
      case "admin":
        return "text-blue-700 border-blue-300 bg-blue-50";
      default:
        return "text-gray-700 border-gray-300 bg-gray-50";
    }
  };

  const copyInviteCode = () => {
    navigator.clipboard.writeText(`INV-${group?.id}`);
    setInviteCodeCopied(true);
    toast({
      title: "Invite code copied",
      description: "The invite code has been copied to your clipboard.",
    });
    setTimeout(() => setInviteCodeCopied(false), 2000);
  };

  const handleRoleChange = (member: GroupMember, role: string) => {
    setSelectedMemberForRole(member);
    setNewRole(role);
    setRoleChangeDialogOpen(true);
  };

  const handleKickMember = (member: GroupMember) => {
    setSelectedMemberForKick(member);
    setKickDialogOpen(true);
  };

  if (loading || authLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading group details...</p>
        </div>
      </div>
    );
  }

  if (!group) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            Group Not Found
          </h2>
          <p className="text-gray-600 mb-4">
            The group you're looking for doesn't exist.
          </p>
          <Button onClick={() => router.push("/groups")}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Groups
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      {/* Facebook-style Group Header */}
      <div className="relative">
        {/* Cover Photo */}
        <div className="h-80 relative overflow-hidden bg-gradient-to-r from-gray-300 to-gray-400">
          {group.cover_url && group.cover_url.trim() !== '' ? (
            <img
              src={group.cover_url}
              alt={`${group.name} cover`}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-r from-blue-600 via-blue-700 to-blue-800">
              <div className="absolute inset-0 opacity-30">
                <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-blue-500/20 to-purple-600/20"></div>
                <div className="absolute top-10 left-10 w-32 h-32 bg-white/10 rounded-full blur-2xl"></div>
                <div className="absolute bottom-10 right-10 w-40 h-40 bg-blue-400/10 rounded-full blur-3xl"></div>
              </div>
            </div>
          )}
        </div>

        {/* Group Info Section */}
        <div className="bg-white">
          <div className="max-w-7xl mx-auto px-6">
            <div className="flex items-end pb-4" style={{ marginTop: '-80px' }}>
              {/* Group Avatar */}
              <div className="flex-shrink-0 mr-6">
                <div className="w-40 h-40 bg-white rounded-full p-1 shadow-lg">
                  <div className="w-full h-full bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
                    {group.avatar_url && group.avatar_url.trim() !== '' ? (
                      <img
                        src={group.avatar_url}
                        alt={group.name}
                        className="w-full h-full rounded-full object-cover"
                      />
                    ) : (
                      <Users className="w-16 h-16 text-white" />
                    )}
                  </div>
                </div>
              </div>

              {/* Group Info and Actions */}
              <div className="flex-1 pb-4">
                <div className="flex items-end justify-between">
                  <div>
                    <h1 className="text-4xl font-bold text-gray-900 mb-2">
                      {group.name}
                    </h1>
                    <div className="flex items-center space-x-2 text-gray-600 mb-2">
                      <Badge
                        variant="outline"
                        className={`${
                          group.settings?.is_public
                            ? "border-green-300 text-green-700 bg-green-50"
                            : "border-yellow-300 text-yellow-700 bg-yellow-50"
                        }`}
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
                    <div className="flex items-center text-gray-600">
                      <Users className="w-4 h-4 mr-2" />
                      <span className="font-medium">{group.member_count || 0} members</span>
                      {group.created_at && (
                        <>
                          <span className="mx-2">•</span>
                          <Calendar className="w-4 h-4 mr-1" />
                          <span>Created {new Date(group.created_at).toLocaleDateString()}</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center space-x-3">
                    {!members.some(m => m.id === user?.id) ? (
                      <Button 
                        className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-md font-medium"
                        onClick={() => {
                          toast({
                            title: "Join Request Sent",
                            description: "Your request to join the group has been sent."
                          });
                        }}
                      >
                        <UserPlus className="w-4 h-4 mr-2" />
                        Join
                      </Button>
                    ) : (
                      <Button 
                        variant="outline"
                        className="border-blue-600 text-blue-600 hover:bg-blue-50 px-6 py-2 rounded-md font-medium"
                      >
                        <Star className="w-4 h-4 mr-2" />
                        Review
                      </Button>
                    )}
                    
                    {(currentUserRole === "owner" || currentUserRole === "admin") && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="outline" size="sm" className="rounded-full p-2">
                            <MoreVertical className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setSettingsDialogOpen(true)}>
                            <Settings className="w-4 h-4 mr-2" />
                            Settings
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setAddUserDialogOpen(true)}>
                            <UserPlus className="w-4 h-4 mr-2" />
                            Invite Members
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Navigation Tabs */}
            <div className="border-b border-gray-200">
              <nav className="flex space-x-8">
                <button
                  onClick={() => setActiveTab("timeline")}
                  className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                    activeTab === "timeline"
                      ? "border-blue-600 text-blue-600"
                      : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                  }`}
                >
                  <div className="flex items-center">
                    <BookOpen className="w-4 h-4 mr-2" />
                    Timeline
                  </div>
                </button>
                <button
                  onClick={() => setActiveTab("photos")}
                  className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                    activeTab === "photos"
                      ? "border-blue-600 text-blue-600"
                      : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                  }`}
                >
                  <div className="flex items-center">
                    <Camera className="w-4 h-4 mr-2" />
                    Photos
                  </div>
                </button>
                <button
                  onClick={() => setActiveTab("videos")}
                  className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                    activeTab === "videos"
                      ? "border-blue-600 text-blue-600"
                      : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                  }`}
                >
                  <div className="flex items-center">
                    <Gamepad2 className="w-4 h-4 mr-2" />
                    Videos
                  </div>
                </button>
                <button
                  onClick={() => setActiveTab("store")}
                  className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                    activeTab === "store"
                      ? "border-blue-600 text-blue-600"
                      : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                  }`}
                >
                  <div className="flex items-center">
                    <Archive className="w-4 h-4 mr-2" />
                    Store
                  </div>
                </button>
                <button
                  onClick={() => setActiveTab("reviews")}
                  className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                    activeTab === "reviews"
                      ? "border-blue-600 text-blue-600"
                      : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                  }`}
                >
                  <div className="flex items-center">
                    <Star className="w-4 h-4 mr-2" />
                    Reviews
                  </div>
                </button>
                <button
                  onClick={() => setActiveTab("members")}
                  className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                    activeTab === "members"
                      ? "border-blue-600 text-blue-600"
                      : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                  }`}
                >
                  <div className="flex items-center">
                    <Users className="w-4 h-4 mr-2" />
                    Members
                  </div>
                </button>
              </nav>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="bg-gray-50">
        <div className="max-w-7xl mx-auto px-6 py-6">
          {/* Timeline Tab Content */}
          {activeTab === "timeline" && (
            <div className="space-y-6">
              {/* Group Description Card */}
              {group.description && (
                <Card className="p-6">
                  <h3 className="text-lg font-semibold mb-3">About this group</h3>
                  <p className="text-gray-600">{group.description}</p>
                </Card>
              )}
              
              {/* Recent Activities */}
              <Card className="p-6">
                <h3 className="text-lg font-semibold mb-4">Recent Activity</h3>
                <div className="space-y-4">
                  {activities.length > 0 ? (
                    activities.slice(0, 5).map((activity, index) => (
                      <div key={index} className="flex items-start space-x-3 p-3 bg-gray-50 rounded-lg">
                        <div className="w-2 h-2 bg-blue-500 rounded-full mt-2"></div>
                        <div>
                          <p className="text-sm text-gray-800">{activity.description}</p>
                          <p className="text-xs text-gray-500 mt-1">
                            {new Date(activity.created_at).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-gray-500 text-center py-8">No recent activities</p>
                  )}
                </div>
              </Card>
            </div>
          )}

          {/* Photos Tab Content */}
          {activeTab === "photos" && (
            <Card className="p-6">
              <h3 className="text-lg font-semibold mb-4">Photos</h3>
              <div className="text-center py-12">
                <Camera className="w-16 h-16 mx-auto text-gray-400 mb-4" />
                <p className="text-gray-500">No photos uploaded yet</p>
              </div>
            </Card>
          )}

          {/* Videos Tab Content */}
          {activeTab === "videos" && (
            <Card className="p-6">
              <h3 className="text-lg font-semibold mb-4">Videos</h3>
              <div className="text-center py-12">
                <Gamepad2 className="w-16 h-16 mx-auto text-gray-400 mb-4" />
                <p className="text-gray-500">No videos uploaded yet</p>
              </div>
            </Card>
          )}

          {/* Store Tab Content */}
          {activeTab === "store" && (
            <Card className="p-6">
              <h3 className="text-lg font-semibold mb-4">Store</h3>
              <div className="text-center py-12">
                <Archive className="w-16 h-16 mx-auto text-gray-400 mb-4" />
                <p className="text-gray-500">No items in store yet</p>
              </div>
            </Card>
          )}

          {/* Reviews Tab Content */}
          {activeTab === "reviews" && (
            <Card className="p-6">
              <h3 className="text-lg font-semibold mb-4">Reviews</h3>
              <div className="text-center py-12">
                <Star className="w-16 h-16 mx-auto text-gray-400 mb-4" />
                <p className="text-gray-500">No reviews yet</p>
              </div>
            </Card>
          )}

          {/* Members Tab Content */}
          {activeTab === "members" && (
            <Card className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-semibold">
                  Members ({members.length})
                </h3>
                {canManageMembers() && (
                  <div className="flex space-x-2">
                    {canViewInviteCode() && (
                      <Button
                        onClick={copyInviteCode}
                        variant="outline"
                        size="sm"
                      >
                        {inviteCodeCopied ? (
                          <Check className="w-4 h-4 mr-2 text-green-500" />
                        ) : (
                          <Copy className="w-4 h-4 mr-2" />
                        )}
                        Invite Code
                      </Button>
                    )}
                    <Button
                      size="sm"
                      onClick={() => setAddUserDialogOpen(true)}
                    >
                      <UserPlus className="w-4 h-4 mr-2" />
                      Add Member
                    </Button>
                  </div>
                )}
              </div>

              {/* Pending Requests Section */}
              {canManageMembers() && joinRequests.length > 0 && (
                <div className="mb-6">
                  <h4 className="text-md font-medium mb-3 text-gray-700">
                    Pending Requests ({joinRequests.length})
                  </h4>
                  <div className="space-y-3">
                    {joinRequests.map((request) => (
                      <div key={request.id} className="flex items-center justify-between p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                        <div className="flex items-center space-x-3">
                          <Avatar className="h-10 w-10">
                            {request.user?.avatar_url ? (
                              <AvatarImage
                                src={request.user.avatar_url}
                                alt={request.user.username}
                              />
                            ) : (
                              <AvatarFallback>
                                {request.user?.username?.charAt(0).toUpperCase() || 'U'}
                              </AvatarFallback>
                            )}
                          </Avatar>
                          <div>
                            <p className="font-medium text-gray-900">
                              {request.user?.fullname || request.user?.username}
                            </p>
                            <p className="text-sm text-gray-500">
                              Requested {new Date(request.created_at).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        <div className="flex space-x-2">
                          <Button
                            size="sm"
                            onClick={() => {
                              setProcessingRequestId(request.id);
                              setTimeout(() => {
                                setProcessingRequestId(null);
                                toast({
                                  title: "Request Approved",
                                  description: "User has been added to the group."
                                });
                              }, 1000);
                            }}
                            disabled={processingRequestId === request.id}
                            className="bg-green-600 hover:bg-green-700"
                          >
                            <CheckCircle className="w-4 h-4 mr-1" />
                            Accept
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setProcessingRequestId(request.id);
                              setTimeout(() => {
                                setProcessingRequestId(null);
                                toast({
                                  title: "Request Rejected",
                                  description: "User request has been declined."
                                });
                              }, 1000);
                            }}
                            disabled={processingRequestId === request.id}
                            className="border-red-300 text-red-600 hover:bg-red-50"
                          >
                            <XCircle className="w-4 h-4 mr-1" />
                            Decline
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Members Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {members.map((member) => (
                  <Card key={member.id} className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <Avatar className="h-10 w-10">
                          {member.avatar_url ? (
                            <AvatarImage
                              src={member.avatar_url}
                              alt={member.username}
                            />
                          ) : (
                            <AvatarFallback>
                              {member.username.charAt(0).toUpperCase()}
                            </AvatarFallback>
                          )}
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate">
                            {member.fullname || member.username}
                          </p>
                          <div className="flex items-center space-x-2">
                            {getRoleIcon(member.role)}
                            <Badge
                              variant="outline"
                              className={`text-xs ${getRoleBadgeColor(member.role)}`}
                            >
                              {member.role}
                            </Badge>
                          </div>
                        </div>
                      </div>

                      {/* Management Actions */}
                      {member.id !== user?.id &&
                        canManageMembers() &&
                        member.role !== "owner" && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="sm">
                                <MoreVertical className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {canPromoteToAdmin() &&
                                member.role === "member" && (
                                  <DropdownMenuItem
                                    onClick={() =>
                                      handleRoleChange(member, "admin")
                                    }
                                    className="cursor-pointer"
                                  >
                                    <ShieldCheck className="h-4 w-4 mr-2 text-green-600" />
                                    Promote to Admin
                                  </DropdownMenuItem>
                                )}

                              {canPromoteToAdmin() &&
                                member.role === "admin" && (
                                  <DropdownMenuItem
                                    onClick={() =>
                                      handleRoleChange(member, "member")
                                    }
                                    className="cursor-pointer"
                                  >
                                    <ShieldX className="h-4 w-4 mr-2 text-yellow-600" />
                                    Demote to Member
                                  </DropdownMenuItem>
                                )}

                              {canKickMember(member.role) &&
                                member.role !== "owner" && (
                                  <DropdownMenuItem
                                    onClick={() => handleKickMember(member)}
                                    className="cursor-pointer text-red-600 hover:text-red-700 hover:bg-red-50"
                                  >
                                    <UserMinus className="h-4 w-4 mr-2" />
                                    Remove from Group
                                  </DropdownMenuItem>
                                )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}

                      {/* Show "You" indicator for current user */}
                      {member.id === user?.id && (
                        <Badge
                          variant="outline"
                          className="text-xs bg-blue-50 text-blue-600 border-blue-200"
                        >
                          You
                        </Badge>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            </Card>
          )}
        </div>
      </main>

      {/* Dialogs and Modals */}
      
      {/* Add User Dialog */}
      <Dialog
        open={addUserDialogOpen}
        onOpenChange={(open) => {
          setAddUserDialogOpen(open);
          if (!open) {
            setUsernameToAdd("");
            setFoundUser(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Member</DialogTitle>
            <DialogDescription>
              Search and add a new member to {group?.name}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                placeholder="Enter username"
                value={usernameToAdd}
                onChange={(e) => setUsernameToAdd(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setSearchingUser(true);
                    setTimeout(() => {
                      setFoundUser({
                        id: '1',
                        username: usernameToAdd,
                        fullname: 'Test User',
                        avatar_url: undefined
                      });
                      setSearchingUser(false);
                    }, 1000);
                  }
                }}
              />
            </div>
            
            <div className="flex space-x-2">
              <Button 
                onClick={() => {
                  setSearchingUser(true);
                  setTimeout(() => {
                    setFoundUser({
                      id: '1',
                      username: usernameToAdd,
                      fullname: 'Test User',
                      avatar_url: undefined
                    });
                    setSearchingUser(false);
                  }, 1000);
                }}
                disabled={!usernameToAdd.trim() || searchingUser}
                className="flex-1"
              >
                {searchingUser ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2" />
                ) : (
                  <Users className="w-4 h-4 mr-2" />
                )}
                Search
              </Button>
            </div>

            {foundUser && (
              <Card className="p-4">
                <div className="flex items-center space-x-3">
                  <Avatar>
                    {foundUser.avatar_url ? (
                      <AvatarImage src={foundUser.avatar_url} alt={foundUser.username} />
                    ) : (
                      <AvatarFallback>
                        {foundUser.username.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    )}
                  </Avatar>
                  <div className="flex-1">
                    <p className="font-medium">{foundUser.fullname || foundUser.username}</p>
                    <p className="text-sm text-gray-500">@{foundUser.username}</p>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => {
                      setSendingInvitation(true);
                      setTimeout(() => {
                        setSendingInvitation(false);
                        setFoundUser(null);
                        setUsernameToAdd("");
                        toast({
                          title: "Invitation Sent",
                          description: "User has been invited to the group."
                        });
                      }, 1000);
                    }}
                    disabled={sendingInvitation}
                  >
                    {sendingInvitation ? (
                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                  </Button>
                </div>
              </Card>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Group Settings Dialog */}
      {settingsDialogOpen && group && (
        <GroupSettingsDialog
          group={group}
          open={settingsDialogOpen}
          onOpenChange={setSettingsDialogOpen}
          onGroupUpdate={(updatedGroup: any) => {
            if (updatedGroup) {
              setGroup(updatedGroup);
              toast({
                title: "Success",
                description: "Group settings updated successfully",
              });
            }
          }}
        />
      )}

      {/* Role Change Dialog */}
      <Dialog open={roleChangeDialogOpen} onOpenChange={setRoleChangeDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change Member Role</DialogTitle>
            <DialogDescription>
              Change the role of {selectedMemberForRole?.fullname || selectedMemberForRole?.username}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>New Role</Label>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
                className="w-full p-2 border rounded-md"
              >
                <option value="">Select role...</option>
                <option value="member">Member</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div className="flex justify-end space-x-2">
              <Button
                variant="outline"
                onClick={() => setRoleChangeDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                onClick={() => {
                  setChangingRole(true);
                  setTimeout(() => {
                    setChangingRole(false);
                    setRoleChangeDialogOpen(false);
                    setSelectedMemberForRole(null);
                    setNewRole("");
                    toast({
                      title: "Role Changed",
                      description: "Member role has been updated successfully."
                    });
                  }, 1000);
                }}
                disabled={!newRole || changingRole}
              >
                {changingRole ? "Changing..." : "Change Role"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Kick Member Dialog */}
      <AlertDialog open={kickDialogOpen} onOpenChange={setKickDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Member</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove {selectedMemberForKick?.fullname || selectedMemberForKick?.username} from this group?
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setKickingMember(true);
                setTimeout(() => {
                  setKickingMember(false);
                  setKickDialogOpen(false);
                  setSelectedMemberForKick(null);
                  toast({
                    title: "Member Removed",
                    description: "Member has been removed from the group."
                  });
                }, 1000);
              }}
              disabled={kickingMember}
              className="bg-red-600 hover:bg-red-700"
            >
              {kickingMember ? "Removing..." : "Remove Member"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default function GroupDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return <GroupDetailPageContent params={params} />;
}


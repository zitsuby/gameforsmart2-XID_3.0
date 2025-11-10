"use client";

import React, { useState, useEffect, useRef } from "react";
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
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { useI18n } from "@/hooks/use-i18n";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import {
  Users,
  Plus,
  UserPlus,
  Search,
  Copy,
  Check,
  LogOut,
  MessageCircle,
  Crown,
  Shield,
  User,
  Globe,
  Lock,
  Settings,
  ArrowLeft,
  Send,
  Smile,
  Paperclip,
  Phone,
  Video,
  MoreVertical,
  Pin,
  X,
  Volume2,
  Bell,
  Hash,
  Edit,
  Trash2,
  Archive,
  Info,
  MapPin,
  Trophy,
  Calendar,
  BookOpen,
  Star,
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
import { Switch } from "@/components/ui/switch";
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

interface Group {
  id: string;
  name: string;
  description: string;
  avatar_url: string;
  invite_code: string;
  max_members: number;
  is_public: boolean;
  member_count: number;
  member_role: string;
  created_at: string;
}

interface UserProfile {
  username: string;
  fullname: string;
  email: string;
  avatar_url: string | null;
  country?: string | null;
  created_at: string;
}

// Profile Sidebar Component
function ProfileSidebar({
  userProfile,
  userGroups,
}: {
  userProfile: UserProfile | null;
  userGroups: Group[];
}) {
  if (!userProfile) return null;

  const joinedDate = new Date(userProfile.created_at).toLocaleDateString();

  return (
    <Card className="sticky top-8">
      <CardContent className="p-0">
        {/* Cover Photo */}
        <div className="h-24 bg-gradient-to-r from-blue-500 to-purple-600 relative">
          <div className="absolute inset-0 bg-black/20"></div>
        </div>

        {/* Profile Info */}
        <div className="px-6 pb-6">
          {/* Avatar */}
          <div className="flex justify-center -mt-12 mb-4">
            <Avatar className="w-24 h-24 border-4 border-white shadow-lg">
              <AvatarImage src={userProfile.avatar_url || ""} />
              <AvatarFallback className="bg-blue-500 text-white text-2xl">
                {userProfile.username.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
          </div>

          {/* User Info */}
          <div className="text-center mb-6">
            <h2 className="text-xl font-bold text-gray-900 mb-1">
              {userProfile.fullname || userProfile.username}
            </h2>
            <p className="text-gray-600 text-sm">@{userProfile.username}</p>

            {userProfile.country && userProfile.country !== "none" && (
              <div className="flex items-center justify-center mt-2">
                <MapPin className="w-4 h-4 text-gray-500 mr-1" />
                <span className="text-sm text-gray-600 capitalize">
                  {userProfile.country}
                </span>
              </div>
            )}
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div className="text-center p-3 bg-gray-50 rounded-lg">
              <div className="text-2xl font-bold text-blue-600">
                {userGroups.length}
              </div>
              <div className="text-sm text-gray-600">Groups</div>
            </div>
            <div className="text-center p-3 bg-gray-50 rounded-lg">
              <div className="text-2xl font-bold text-green-600">
                {userGroups.filter((g) => g.member_role === "admin").length}
              </div>
              <div className="text-sm text-gray-600">Admin</div>
            </div>
          </div>

          {/* Member Since */}
          <div className="flex items-center justify-center text-sm text-gray-500">
            <Calendar className="w-4 h-4 mr-2" />
            Member since {joinedDate}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Group Card Component
function GroupCard({
  group,
  onJoin,
}: {
  group: Group;
  onJoin: (groupId: string) => void;
}) {
  return (
    <Card className="hover:shadow-md transition-shadow cursor-pointer">
      <CardContent className="p-4">
        <div className="flex items-center space-x-4">
          {/* Group Avatar */}
          <div className="w-12 h-12 bg-gray-400 rounded-full flex items-center justify-center">
            {group.avatar_url ? (
              <img
                src={group.avatar_url}
                alt={group.name}
                className="w-12 h-12 rounded-full object-cover"
              />
            ) : (
              <Users className="w-6 h-6 text-white" />
            )}
          </div>

          {/* Group Info */}
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-gray-900 truncate">
              {group.name}
            </h3>
            <p className="text-sm text-gray-500 mb-2">
              {group.member_count || 0} Members
            </p>
            <div className="flex items-center space-x-2">
              <Badge variant="secondary" className="text-xs">
                {group.is_public ? (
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
          </div>

          {/* Join Button */}
          <Button
            size="sm"
            className="bg-green-500 hover:bg-green-600 text-white"
            onClick={() => onJoin(group.id)}
          >
            <UserPlus className="w-4 h-4 mr-1" />
            Join
          </Button>
        </div>

        {/* Description */}
        {group.description && (
          <p className="mt-3 text-sm text-gray-600 line-clamp-2">
            {group.description}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

// Groups Content Component
function GroupsContent({
  activeTab,
  setActiveTab,
  filteredGroups,
  userGroups,
  joinedGroups,
  onJoinGroup,
  loading,
}: {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  filteredGroups: Group[];
  userGroups: Group[];
  joinedGroups: Group[];
  onJoinGroup: (groupId: string) => void;
  loading: boolean;
}) {
  return (
    <div className="space-y-6">
      {/* Navigation Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="discover">Discover</TabsTrigger>
          <TabsTrigger value="joined">Joined Groups</TabsTrigger>
          <TabsTrigger value="my-groups">My Groups</TabsTrigger>
        </TabsList>

        {/* Discover Tab */}
        <TabsContent value="discover" className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-2xl font-bold">Discover</h2>
            <div className="flex items-center space-x-2">
              <Button variant="outline" size="sm">
                <Globe className="w-4 h-4 mr-2" />
                All Countries
              </Button>
              <Button variant="outline" size="sm">
                All Languages
              </Button>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[...Array(6)].map((_, i) => (
                <div
                  key={i}
                  className="h-32 bg-gray-200 rounded-lg animate-pulse"
                ></div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredGroups.map((group) => (
                <GroupCard key={group.id} group={group} onJoin={onJoinGroup} />
              ))}
            </div>
          )}
        </TabsContent>

        {/* Joined Groups Tab */}
        <TabsContent value="joined" className="space-y-4">
          <h2 className="text-2xl font-bold">Joined Groups</h2>

          {joinedGroups.length === 0 ? (
            <div className="text-center py-12">
              <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">
                You haven't joined any groups yet.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {joinedGroups.map((group) => (
                <GroupCard key={group.id} group={group} onJoin={onJoinGroup} />
              ))}
            </div>
          )}
        </TabsContent>

        {/* My Groups Tab */}
        <TabsContent value="my-groups" className="space-y-4">
          <h2 className="text-2xl font-bold">My Groups</h2>

          {userGroups.length === 0 ? (
            <div className="text-center py-12">
              <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">
                You haven't created any groups yet.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {userGroups.map((group) => (
                <GroupCard key={group.id} group={group} onJoin={onJoinGroup} />
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function GroupsPage() {
  const { user, loading: authLoading } = useAuth();
  const { t } = useI18n();
  const { toast } = useToast();
  const router = useRouter();

  const [userGroups, setUserGroups] = useState<Group[]>([]);
  const [allGroups, setAllGroups] = useState<Group[]>([]);
  const [joinedGroups, setJoinedGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("discover");
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [joinDialogOpen, setJoinDialogOpen] = useState(false);

  // User profile state
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  // Search state
  const [searchQuery, setSearchQuery] = useState("");
  const [filteredGroups, setFilteredGroups] = useState<Group[]>([]);

  // Form states for dialogs
  const [groupName, setGroupName] = useState("");
  const [groupDescription, setGroupDescription] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [inviteCode, setInviteCode] = useState("");
  const [creating, setCreating] = useState(false);

  // Fetch user profile
  const fetchUserProfile = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("username, fullname, email, avatar_url, country, created_at")
        .eq("auth_user_id", user.id)
        .single();

      if (error) {
        console.error("Error fetching profile:", error);
        return;
      }

      setUserProfile(data);
    } catch (error) {
      console.error("Error in fetchUserProfile:", error);
    }
  };

  // Fetch user's groups
  const fetchUserGroups = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from("group_members")
        .select(
          `
          group_id,
          role,
          groups (
            id,
            name,
            description,
            avatar_url,
            invite_code,
            max_members,
            is_public,
            created_at
          )
        `
        )
        .eq("user_id", user.id);

      if (error) {
        console.error("Error fetching user groups:", error);
        return;
      }

      const groups =
        data?.map((item: any) => ({
          ...item.groups,
          member_role: item.role,
          member_count: 0, // Will be updated separately if needed
        })) || [];

      setUserGroups(groups);
      setJoinedGroups(groups.filter((g) => g.member_role !== "admin"));
    } catch (error) {
      console.error("Error in fetchUserGroups:", error);
    }
  };

  // Fetch all public groups
  const fetchAllGroups = async () => {
    try {
      const { data, error } = await supabase
        .from("groups")
        .select(
          `
          *,
          group_members(count)
        `
        )
        .eq("is_public", true)
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching all groups:", error);
        return;
      }

      const groupsWithCount =
        data?.map((group) => ({
          ...group,
          member_count: group.group_members?.[0]?.count || 0,
        })) || [];

      setAllGroups(groupsWithCount);
      setFilteredGroups(groupsWithCount);
    } catch (error) {
      console.error("Error in fetchAllGroups:", error);
    } finally {
      setLoading(false);
    }
  };

  // Join group function
  const joinGroup = async (groupId: string) => {
    if (!user) return;

    try {
      const { error } = await supabase.from("group_members").insert([
        {
          group_id: groupId,
          user_id: user.id,
          role: "member",
        },
      ]);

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

      // Refresh data
      fetchUserGroups();
      fetchAllGroups();
    } catch (error) {
      console.error("Error in joinGroup:", error);
    }
  };

  // Create group function
  const createGroup = async () => {
    if (!user || !groupName.trim()) return;

    try {
      setCreating(true);

      // Generate invite code
      const generateInviteCode = () => {
        return Math.random().toString(36).substring(2, 10).toUpperCase();
      };

      const inviteCodeGenerated = generateInviteCode();

      const { data: groupData, error: groupError } = await supabase
        .from("groups")
        .insert([
          {
            name: groupName.trim(),
            description: groupDescription.trim(),
            is_public: isPublic,
            invite_code: inviteCodeGenerated,
            max_members: 50,
            created_by: user.id,
          },
        ])
        .select()
        .single();

      if (groupError) {
        console.error("Error creating group:", groupError);
        toast({
          title: "Error",
          description: "Failed to create group",
          variant: "destructive",
        });
        return;
      }

      // Add creator as admin
      const { error: memberError } = await supabase
        .from("group_members")
        .insert([
          {
            group_id: groupData.id,
            user_id: user.id,
            role: "admin",
          },
        ]);

      if (memberError) {
        console.error("Error adding creator as admin:", memberError);
      }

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
      console.error("Error in createGroup:", error);
    } finally {
      setCreating(false);
    }
  };

  // Join group by invite code
  const joinGroupByInvite = async () => {
    if (!user || !inviteCode.trim()) return;

    try {
      // Find group by invite code
      const { data: groupData, error: findError } = await supabase
        .from("groups")
        .select("id")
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

      await joinGroup(groupData.id);
      setInviteCode("");
      setJoinDialogOpen(false);
    } catch (error) {
      console.error("Error in joinGroupByInvite:", error);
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
          group.description.toLowerCase().includes(searchQuery.toLowerCase())
      );
      setFilteredGroups(filtered);
    }
  }, [searchQuery, allGroups]);

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">
            {authLoading ? "Loading authentication..." : "Loading groups..."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            {/* Logo */}
            <div className="flex items-center">
              <Image
                src="/images/gameforsmartlogo.png"
                alt="GameForSmart Logo"
                width={40}
                height={40}
                className="w-10 h-10 object-contain"
              />
              <span className="ml-2 text-xl font-semibold text-gray-900">
                Gameforsmart
              </span>
            </div>

            {/* Search Bar */}
            <div className="flex-1 max-w-md mx-8">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="Search for groups"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 bg-gray-100 border-none focus:bg-white focus:ring-2 focus:ring-blue-500"
                />
                <Button
                  size="sm"
                  className="absolute right-2 top-1/2 transform -translate-y-1/2 h-6 px-3 bg-blue-600 hover:bg-blue-700"
                >
                  Search
                </Button>
              </div>
            </div>

            {/* User Menu */}
            <div className="flex items-center space-x-4">
              <Button
                onClick={() => setCreateDialogOpen(true)}
                className="bg-blue-600 hover:bg-blue-700 text-white"
              >
                <Plus className="w-4 h-4 mr-2" />
                Create Group
              </Button>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Avatar className="cursor-pointer">
                    <AvatarImage src={userProfile?.avatar_url || ""} />
                    <AvatarFallback>
                      {userProfile?.username?.charAt(0).toUpperCase() || "U"}
                    </AvatarFallback>
                  </Avatar>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => router.push("/dashboard")}>
                    <User className="w-4 h-4 mr-2" />
                    Profile
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => router.push("/dashboard")}>
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Dashboard
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex gap-8">
          {/* Left Sidebar - Profile */}
          <div className="w-80 flex-shrink-0">
            <ProfileSidebar userProfile={userProfile} userGroups={userGroups} />
          </div>

          {/* Main Content Area */}
          <div className="flex-1">
            <GroupsContent
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              filteredGroups={filteredGroups}
              userGroups={userGroups}
              joinedGroups={joinedGroups}
              onJoinGroup={joinGroup}
              loading={loading}
            />
          </div>
        </div>
      </div>

      {/* Create Group Dialog */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Group</DialogTitle>
            <DialogDescription>
              Create a new group to connect with other users
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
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
              <Switch
                id="isPublic"
                checked={isPublic}
                onCheckedChange={setIsPublic}
              />
              <Label htmlFor="isPublic">Make group public</Label>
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
              disabled={creating || !groupName.trim()}
            >
              {creating ? "Creating..." : "Create Group"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Join Group Dialog */}
      <Dialog open={joinDialogOpen} onOpenChange={setJoinDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Join Group</DialogTitle>
            <DialogDescription>
              Enter the invite code to join a group
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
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
            <Button variant="outline" onClick={() => setJoinDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={joinGroupByInvite} disabled={!inviteCode.trim()}>
              Join Group
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

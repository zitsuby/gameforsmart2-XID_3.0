"use client";

import React, { useState, useEffect, useCallback, useRef, use } from "react";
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
  Search,
  AlertTriangle,
  UserSearch,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import PendingMembersTab from "@/components/groups/pending-members-tab";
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
import GroupSettingsDialog from "@/components/groups/group-settings-dialog";
import { generateId } from "@/lib/id-generator";
import BackButton from "@/components/back-button";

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
  id: string;
  user_id?: string; // auth_user_id (UUID)
  username: string;
  fullname?: string;
  avatar_url?: string;
  role: string;
}

interface GroupActivity {
  id: string;
  type: string;
  description: string;
  created_at: string;
  user: {
    username: string;
    avatar_url?: string;
  };
}

interface JoinRequest {
  id: string;
  user_id: string;
  group_id: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  user: {
    id: string;
    username: string;
    fullname?: string;
    avatar_url?: string;
    email?: string;
  };
}

function GroupDetailPageContent({
  params,
}: {
  params: Promise<{ id: string; slug: string }>;
}) {
  const resolvedParams = use(params);
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();

  const [group, setGroup] = useState<Group | null>(null);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [activities, setActivities] = useState<GroupActivity[]>([]);
  const [joinRequests, setJoinRequests] = useState<JoinRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("members");
  const [inviteCodeCopied, setInviteCodeCopied] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);

  // Member management states
  const [addUserDialogOpen, setAddUserDialogOpen] = useState(false);
  const [usernameToAdd, setUsernameToAdd] = useState("");
  const [addingUser, setAddingUser] = useState(false);
  const [searchingUser, setSearchingUser] = useState(false);
  const [foundUsers, setFoundUsers] = useState<any[]>([]);
  const [userNotFound, setUserNotFound] = useState(false);
  const [sendingInvitation, setSendingInvitation] = useState(false);
  const [sendingInvitationToUserId, setSendingInvitationToUserId] = useState<string | null>(null);

  // Role management states
  const [roleChangeDialogOpen, setRoleChangeDialogOpen] = useState(false);
  const [selectedMemberForRole, setSelectedMemberForRole] =
    useState<GroupMember | null>(null);
  const [newRole, setNewRole] = useState<string>("");
  const [changingRole, setChangingRole] = useState(false);

  // Kick member states
  const [kickDialogOpen, setKickDialogOpen] = useState(false);
  const [selectedMemberForKick, setSelectedMemberForKick] =
    useState<GroupMember | null>(null);
  const [kickingMember, setKickingMember] = useState(false);

  // Current user's role in the group
  const [currentUserRole, setCurrentUserRole] = useState<string>("");

  // Join request management states
  const [processingRequestId, setProcessingRequestId] = useState<string | null>(
    null
  );

  // User profile state
  const [userProfile, setUserProfile] = useState<any>(null);

  // Group settings dialog state
  const [settingsDialogOpen, setSettingsDialogOpen] = useState(false);

  // Leave group states
  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false);
  const [leavingGroup, setLeavingGroup] = useState(false);

  // Refs to prevent multiple simultaneous calls
  const fetchingMembers = useRef(false);
  const fetchingActivities = useRef(false);
  const membersFetched = useRef(false); // Track if members already fetched

  const groupId = resolvedParams.id;

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/auth/login");
      return;
    }

    if (user && groupId) {
      fetchUserProfile();
      fetchGroupDetails();
      fetchGroupActivities();
      fetchCurrentUserRole();
    }
  }, [user, authLoading, groupId, router]);

  // Fetch members AFTER userProfile is loaded to prevent duplicates
  useEffect(() => {
    if (userProfile && groupId && !isRedirecting && !membersFetched.current) {
      console.log(
        "🔄 [USEEFFECT] Fetching members after userProfile loaded (FIRST TIME)",
        {
          userProfileId: userProfile.id,
          groupId: groupId,
          membersFetched: membersFetched.current,
        }
      );
      fetchGroupMembers();
      membersFetched.current = true; // Mark as fetched
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userProfile?.id, groupId, isRedirecting]);

  // Fetch join requests after currentUserRole is set
  useEffect(() => {
    if (currentUserRole && groupId) {
      console.log(
        "🔄 [JOIN-REQUESTS] useEffect triggered with role:",
        currentUserRole
      );
      if (canManageMembers()) {
        console.log(
          "✅ [JOIN-REQUESTS] User can manage members, fetching requests"
        );
        fetchJoinRequests();

        // Setup real-time subscription for join_requests changes
        const channel = supabase
          .channel(`group-join-requests-detail-${groupId}`)
          .on(
            "postgres_changes",
            {
              event: "UPDATE",
              schema: "public",
              table: "groups",
              filter: `id=eq.${groupId}`,
            },
            (payload) => {
              console.log(
                "🔔 [REALTIME] Group updated, refreshing join requests...",
                payload
              );
              // Refetch join requests when group is updated
              fetchJoinRequests();
            }
          )
          .subscribe();

        // Cleanup subscription on unmount
        return () => {
          supabase.removeChannel(channel);
        };
      } else {
        console.log(
          "❌ [JOIN-REQUESTS] User cannot manage members, clearing requests"
        );
        setJoinRequests([]);
      }
    }
  }, [currentUserRole, groupId]);

  // Fetch user profile
  const fetchUserProfile = useCallback(async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from("profiles")
        .select(
          "id, username, fullname, email, avatar_url, country, created_at"
        )
        .eq("auth_user_id", user.id)
        .single();

      if (error) {
        console.error("Error fetching profile:", error);
        return;
      }

      setUserProfile(data);
      console.log("✅ [USER-PROFILE] Profile loaded:", {
        id: data?.id,
        username: data?.username,
        fullname: data?.fullname,
        avatar_url: data?.avatar_url,
      });
    } catch (error) {
      console.error("Error in fetchUserProfile:", error);
    }
  }, [user]);

  const fetchGroupDetails = useCallback(async () => {
    if (!groupId || isRedirecting) return;

    try {
      const { data, error } = await supabase
        .from("groups")
        .select("*")
        .eq("id", groupId)
        .single();

      if (error) throw error;

      setGroup(data);
    } catch (error) {
      if (!isRedirecting) {
        console.error("Error fetching group details:", error);
        toast({
          title: "Error",
          description: "Failed to load group details",
          variant: "destructive",
        });
      }
    }
  }, [groupId, isRedirecting]);

  const fetchGroupMembers = useCallback(async () => {
    console.log("🎯 [FETCH-MEMBERS-CALLED] Function called", {
      groupId,
      isRedirecting,
      fetchingMembersRef: fetchingMembers.current,
      userProfileExists: !!userProfile,
      membersFetchedFlag: membersFetched.current,
    });

    if (!groupId || isRedirecting || fetchingMembers.current) {
      console.log("⛔ [FETCH-MEMBERS] BLOCKED - Early return");
      return;
    }

    // IMPORTANT: Wait for userProfile to be loaded to avoid duplicate processing
    if (!userProfile) {
      console.log("⏳ [FETCH-MEMBERS] Waiting for userProfile to load...");
      return;
    }

    console.log(
      "🔄 [FETCH-MEMBERS] Starting fetchGroupMembers for group:",
      groupId
    );
    console.log("🔄 [FETCH-MEMBERS] Current members count:", members.length);
    console.log("🔄 [FETCH-MEMBERS] User profile XID:", userProfile?.id);

    fetchingMembers.current = true;

    // Clear existing members to prevent accumulation/duplicates
    setMembers([]);

    try {
      // Get members from JSONB
      const { data: groupData, error: groupError } = await supabase
        .from("groups")
        .select("members, creator_id")
        .eq("id", groupId)
        .single();

      if (groupError) {
        console.error("Error fetching group data:", groupError);
        return;
      }

      // Get user IDs to fetch profile data (can be auth UUIDs or profile XIDs)
      const userIds = (groupData?.members || []).map(
        (member: any) => member.user_id
      );

      console.log(
        "👥 [FETCH-MEMBERS] Raw members from database:",
        groupData?.members
      );
      console.log("👥 [FETCH-MEMBERS] User IDs to fetch:", userIds);
      console.log(
        "👥 [FETCH-MEMBERS] Total members in DB:",
        groupData?.members?.length
      );

      // Initialize profilesData
      let profilesData: any[] = [];

      // Only fetch profiles if we have userIds
      if (userIds && userIds.length > 0) {
        // Separate UUIDs from XIDs (UUIDs have dashes, XIDs don't)
        const uuidPattern =
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        const authUserIds = userIds.filter((id: string) =>
          uuidPattern.test(id)
        );
        const profileIds = userIds.filter(
          (id: string) => !uuidPattern.test(id)
        );

        console.log("🔑 [FETCH-MEMBERS] Separated IDs:", {
          authUserIds,
          profileIds,
        });

        // Fetch profiles by auth_user_id (UUID format)
        let profilesByAuthId: any[] = [];
        if (authUserIds.length > 0) {
          const { data, error: authIdError } = await supabase
            .from("profiles")
            .select("id, username, fullname, avatar_url, auth_user_id")
            .in("auth_user_id", authUserIds);

          if (authIdError) {
            console.error(
              "Error fetching profiles by auth_user_id:",
              authIdError
            );
          } else {
            profilesByAuthId = data || [];
          }
        }

        // Fetch profiles by id (XID format)
        let profilesById: any[] = [];
        if (profileIds.length > 0) {
          const { data, error: idError } = await supabase
            .from("profiles")
            .select("id, username, fullname, avatar_url, auth_user_id")
            .in("id", profileIds);

          if (idError) {
            console.error("Error fetching profiles by id:", idError);
          } else {
            profilesById = data || [];
          }
        }

        // Combine results and remove duplicates
        const combinedProfiles = [...profilesByAuthId, ...profilesById];
        const uniqueProfiles = combinedProfiles.filter(
          (profile, index, self) =>
            index === self.findIndex((p) => p.id === profile.id)
        );

        profilesData = uniqueProfiles;
      }

      console.log("📊 [FETCH-MEMBERS] Profiles data:", profilesData);

      const formattedMembers = (groupData?.members || []).map((member: any) => {
        let role = member.role;

        // Backward compatibility: support both 'user' and 'user_id'
        const userId = member.user ?? member.user_id;

        // Find profile data for this member - handle both auth UUID and profile XID
        const profile = profilesData?.find(
          (p) => p.auth_user_id === userId || p.id === userId
        );

        // Ensure creator is always marked as owner (compare profile XID with creator_id)
        if (profile && groupData?.creator_id === profile.id) {
          role = "owner";
        }

        console.log("🔍 [FETCH-MEMBERS] Matching member:", {
          member_user_id: userId,
          profile_id: profile?.id,
          profile_auth_user_id: profile?.auth_user_id,
          creator_id: groupData?.creator_id,
          is_owner: profile && groupData?.creator_id === profile.id,
          profile_found: !!profile,
          profile_username: profile?.username,
        });

        // IMPORTANT: Use profile.id (XID) as canonical ID to prevent duplicates
        // If profile not found, fallback to userId
        const canonicalId = profile?.id || userId;

        return {
          id: canonicalId, // Use XID instead of mixed UUID/XID
          user_id: userId, // Keep original for reference
          username: profile?.username || member.username || "Unknown User",
          fullname:
            profile?.fullname ||
            member.fullname ||
            profile?.username ||
            "Unknown User",
          avatar_url: profile?.avatar_url || member.avatar_url || null,
          role: role,
        };
      });

      console.log(
        "📋 [FETCH-MEMBERS] Formatted members BEFORE deduplication:",
        formattedMembers.map((m: GroupMember) => ({
          id: m.id,
          username: m.username,
          role: m.role,
        }))
      );

      // Remove duplicates based on user ID (keep the one with owner role if duplicated)
      const uniqueMembers = formattedMembers.reduce(
        (acc: GroupMember[], current: GroupMember) => {
          const existingIndex = acc.findIndex(
            (member) => member.id === current.id
          );

          if (existingIndex === -1) {
            // Not a duplicate, add it
            acc.push(current);
            console.log(
              "✅ [DEDUP] Added:",
              current.username,
              "with role:",
              current.role,
              "ID:",
              current.id
            );
          } else {
            // Duplicate found, keep the one with owner role
            if (
              current.role === "owner" &&
              acc[existingIndex].role !== "owner"
            ) {
              console.log(
                "🔄 [DEDUP] Replacing:",
                acc[existingIndex].username,
                "with owner version"
              );
              acc[existingIndex] = current;
            } else {
              console.log("⚠️ [DEDUP] Duplicate REMOVED:", {
                id: current.id,
                username: current.username,
                removed_role: current.role,
                kept_role: acc[existingIndex].role,
              });
            }
          }

          return acc;
        },
        []
      );

      console.log("🔧 [FETCH-MEMBERS] After deduplication:", {
        before: formattedMembers.length,
        after: uniqueMembers.length,
        members: uniqueMembers.map((m: GroupMember) => ({
          id: m.id,
          username: m.username,
          role: m.role,
        })),
      });

      // Sort members according to the specified order:
      // 1. Current user (you)
      // 2. Owner
      // 3. Admin (alphabetically by name)
      // 4. Member (alphabetically by name)
      const sortedMembers = uniqueMembers.sort(
        (a: GroupMember, b: GroupMember) => {
          // 1. Current user comes first (compare with userProfile.id since we now use XID)
          const currentUserXid = userProfile?.id;
          if (a.id === currentUserXid) return -1;
          if (b.id === currentUserXid) return 1;

          // 2. Define role priority (lower number = higher priority)
          const rolePriority = { owner: 1, admin: 2, member: 3 };
          const aPriority =
            rolePriority[a.role as keyof typeof rolePriority] || 4;
          const bPriority =
            rolePriority[b.role as keyof typeof rolePriority] || 4;

          // 3. Sort by role priority first
          if (aPriority !== bPriority) {
            return aPriority - bPriority;
          }

          // 4. If same role (except current user), sort alphabetically by fullname/username
          const aName = (a.fullname || a.username || "").toLowerCase();
          const bName = (b.fullname || b.username || "").toLowerCase();
          return aName.localeCompare(bName);
        }
      );

      console.log("✅ [FETCH-MEMBERS] FINAL - About to set members:", {
        count: sortedMembers.length,
        members: sortedMembers.map((m: GroupMember) => ({
          id: m.id,
          username: m.username,
          role: m.role,
          fullname: m.fullname,
        })),
      });

      // CRITICAL: Set members state - this triggers UI update
      setMembers(sortedMembers);

      console.log("✅ [FETCH-MEMBERS] Members state updated successfully");
    } catch (error) {
      if (!isRedirecting) {
        console.error("Error fetching group members:", error);
      }
      // Clear members on error to prevent showing stale data
      setMembers([]);
    } finally {
      setLoading(false);
      fetchingMembers.current = false;
    }
  }, [groupId, isRedirecting, userProfile]);

  // Helper function to refetch members (resets flag)
  const refetchMembers = useCallback(() => {
    console.log("🔄 [REFETCH-MEMBERS] Manually refetching members...");
    membersFetched.current = false; // Reset flag to allow refetch
    fetchGroupMembers();
  }, [fetchGroupMembers]);

  // Reset membersFetched flag when component unmounts or groupId changes
  useEffect(() => {
    console.log("🔄 [MOUNT] Resetting membersFetched flag for group:", groupId);
    membersFetched.current = false;

    return () => {
      console.log("🧹 [UNMOUNT] Cleaning up members for group:", groupId);
      membersFetched.current = false;
    };
  }, [groupId]);

  const fetchGroupActivities = useCallback(async () => {
    if (!groupId || isRedirecting || fetchingActivities.current) return;

    console.log(
      "🔄 [FETCH-ACTIVITIES] Starting fetchGroupActivities for group:",
      groupId
    );
    fetchingActivities.current = true;

    try {
      // Fetch from groups.activities JSONB column
      const { data: groupData, error } = await supabase
        .from("groups")
        .select("activities")
        .eq("id", groupId)
        .single();

      if (error) {
        if (!isRedirecting) {
          console.error("Error fetching group activities:", error);
        }
        setActivities([]);
        return;
      }

      // Parse activities from JSONB
      const activitiesJson = groupData?.activities || [];

      if (Array.isArray(activitiesJson) && activitiesJson.length > 0) {
        // Sort by created_at (newest first) and format
        const formattedActivities = activitiesJson
          .sort(
            (a: any, b: any) =>
              new Date(b.created_at).getTime() -
              new Date(a.created_at).getTime()
          )
          .slice(0, 20) // Limit to 20 most recent
          .map((activity: any) => ({
            id: activity.id,
            // Backward compatibility: support both 'type' and 'activity_type'
            type: activity.type ?? activity.activity_type,
            // Backward compatibility: support both 'desc' and 'description'
            description: activity.desc ?? activity.description,
            // Backward compatibility: support both 'created' and 'created_at'
            created_at: activity.created ?? activity.created_at,
            user: {
              username: activity.username || "Unknown User",
              avatar_url: activity.avatar_url || undefined,
            },
            metadata: activity.metadata || {},
          }));

        setActivities(formattedActivities);
      } else {
        // No activities yet
        setActivities([]);
      }
    } catch (error) {
      if (!isRedirecting) {
        console.error("Error fetching group activities:", error);
      }
      setActivities([]);
    } finally {
      fetchingActivities.current = false;
    }
  }, [groupId, isRedirecting]);

  const copyInviteCode = async () => {
    if (!group?.invite_code) return;

    try {
      // Modern Clipboard API (works on most browsers)
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(group.invite_code);
        setInviteCodeCopied(true);
        toast({
          title: "Success",
          description: "Invite code copied to clipboard",
        });
        setTimeout(() => setInviteCodeCopied(false), 2000);
      } else {
        // Fallback for mobile browsers that don't support Clipboard API
        // Create a temporary textarea element
        const textArea = document.createElement("textarea");
        textArea.value = group.invite_code;

        // Make it invisible and non-interactive
        textArea.style.position = "fixed";
        textArea.style.top = "0";
        textArea.style.left = "0";
        textArea.style.width = "2em";
        textArea.style.height = "2em";
        textArea.style.padding = "0";
        textArea.style.border = "none";
        textArea.style.outline = "none";
        textArea.style.boxShadow = "none";
        textArea.style.background = "transparent";
        textArea.style.opacity = "0";

        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();

        try {
          // Execute copy command
          const successful = document.execCommand("copy");
          document.body.removeChild(textArea);

          if (successful) {
            setInviteCodeCopied(true);
            toast({
              title: "Success",
              description: "Invite code copied to clipboard",
            });
            setTimeout(() => setInviteCodeCopied(false), 2000);
          } else {
            throw new Error("Copy command failed");
          }
        } catch (err) {
          document.body.removeChild(textArea);
          throw err;
        }
      }
    } catch (error) {
      console.error("Error copying invite code:", error);
      toast({
        title: "Error",
        description: "Failed to copy invite code. Please try again.",
        variant: "destructive",
      });
    }
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case "owner":
        return <Crown className="w-4 h-4 text-purple-500" />;
      case "admin":
        return <Shield className="w-4 h-4 text-yellow-500" />;
      case "moderator":
        return <Shield className="w-4 h-4 text-blue-500" />;
      default:
        return <User className="w-4 h-4 text-gray-500" />;
    }
  };

  const getActivityIcon = (type: string) => {
    switch (type) {
      case "member_joined":
        return <UserPlus className="w-5 h-5 text-green-500" />;
      case "member_left":
        return <UserX className="w-5 h-5 text-red-500" />;
      case "member_kicked":
        return <UserMinus className="w-5 h-5 text-red-600" />;
      case "member_promoted":
        return <ShieldCheck className="w-5 h-5 text-green-600" />;
      case "member_demoted":
        return <ShieldX className="w-5 h-5 text-orange-600" />;
      case "quiz_created":
        return <BookOpen className="w-5 h-5 text-blue-500" />;
      case "quiz_completed":
        return <Star className="w-5 h-5 text-yellow-500" />;
      case "game_played":
        return <Gamepad2 className="w-5 h-5 text-purple-500" />;
      case "settings_changed":
        return <Settings className="w-5 h-5 text-gray-500" />;
      default:
        return <Info className="w-5 h-5 text-blue-400" />;
    }
  };

  const getActivityColor = (type: string) => {
    switch (type) {
      case "member_joined":
        return "border-l-green-500 bg-green-50";
      case "member_left":
        return "border-l-red-500 bg-red-50";
      case "member_kicked":
        return "border-l-red-600 bg-red-50";
      case "member_promoted":
        return "border-l-green-600 bg-green-50";
      case "member_demoted":
        return "border-l-orange-600 bg-orange-50";
      case "quiz_created":
        return "border-l-blue-500 bg-blue-50";
      case "quiz_completed":
        return "border-l-yellow-500 bg-yellow-50";
      case "game_played":
        return "border-l-purple-500 bg-purple-50";
      case "settings_changed":
        return "border-l-gray-500 bg-gray-50";
      default:
        return "border-l-blue-400 bg-blue-50";
    }
  };

  const formatTimeAgo = (dateString: string) => {
    const now = new Date();
    const date = new Date(dateString);
    const diffInMs = now.getTime() - date.getTime();
    const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
    const diffInHours = Math.floor(diffInMinutes / 60);
    const diffInDays = Math.floor(diffInHours / 24);

    if (diffInMinutes < 1) return "Baru saja";
    if (diffInMinutes < 60) return `${diffInMinutes} menit yang lalu`;
    if (diffInHours < 24) return `${diffInHours} jam yang lalu`;
    if (diffInDays < 7) return `${diffInDays} hari yang lalu`;

    return date.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case "owner":
        return "bg-purple-100 text-purple-800 border-purple-200 hover:bg-purple-100 hover:text-purple-800 hover:border-purple-200";
      case "admin":
        return "bg-yellow-100 text-yellow-800 border-yellow-200 hover:bg-yellow-100 hover:text-yellow-800 hover:border-yellow-200";
      case "moderator":
        return "bg-blue-100 text-blue-800 border-blue-200 hover:bg-blue-100 hover:text-blue-800 hover:border-blue-200";
      default:
        return "bg-gray-100 text-gray-800 border-gray-200 hover:bg-gray-100 hover:text-gray-800 hover:border-gray-200";
    }
  };

  const getActivityTypeLabel = (type: string) => {
    switch (type) {
      case "member_joined":
        return "Bergabung";
      case "member_left":
        return "Keluar";
      case "member_kicked":
        return "Dikeluarkan";
      case "member_promoted":
        return "Dipromosikan";
      case "member_demoted":
        return "Diturunkan";
      case "quiz_created":
        return "Quiz Dibuat";
      case "quiz_completed":
        return "Quiz Selesai";
      case "game_played":
        return "Game Dimainkan";
      case "settings_changed":
        return "Pengaturan Diubah";
      default:
        return type.replace("_", " ");
    }
  };

  // Fetch current user's role in the group
  const fetchCurrentUserRole = useCallback(async () => {
    if (!user || !groupId || isRedirecting) return;

    try {
      // First get user's profile ID
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("id")
        .eq("auth_user_id", user.id)
        .single();

      if (profileError || !profileData) {
        console.error("Error fetching user profile:", profileError);
        return;
      }

      // Get group data with members and creator info
      const { data: groupData, error: groupError } = await supabase
        .from("groups")
        .select("creator_id, members")
        .eq("id", groupId)
        .single();

      if (groupError) {
        console.error("Error fetching group data:", groupError);
        return;
      }

      // If user is the creator, set role as owner
      if (groupData?.creator_id === profileData.id) {
        setCurrentUserRole("owner");
        console.log("🔧 [DetailPage] User role set as owner (creator):", {
          userId: user.id,
          profileId: profileData.id,
          creatorId: groupData.creator_id,
        });
        return;
      }

      // Find user in members JSONB
      const members = groupData?.members || [];
      const userMember = members.find(
        (member: any) => member.user_id === profileData.id
      );

      if (userMember) {
        const role = userMember.role || "member";
        setCurrentUserRole(role);
        console.log("🔧 [DetailPage] User role set from members JSONB:", {
          userId: user.id,
          userMember,
          role,
          allMembers: members,
        });
      } else {
        setCurrentUserRole("");
        console.log("🔧 [DetailPage] User not found in members JSONB:", {
          userId: user.id,
          allMembers: members,
        });
      }
    } catch (error) {
      console.error("Error in fetchCurrentUserRole:", error);
    }
  }, [user, groupId, isRedirecting]);

  // Permission check functions
  const canManageMembers = () => {
    return currentUserRole === "admin" || currentUserRole === "owner";
  };

  const canPromoteToAdmin = () => {
    return currentUserRole === "owner";
  };

  const canKickMember = (memberRole: string) => {
    if (currentUserRole === "owner") return true;
    if (currentUserRole === "admin" && memberRole === "member") return true;
    return false;
  };

  const canChangeRole = (memberRole: string) => {
    if (currentUserRole === "owner") return true;
    return false;
  };

  const canEditGroupSettings = () => {
    return currentUserRole === "admin" || currentUserRole === "owner";
  };

  const canViewInviteCode = () => {
    // Owner and admin can always see invite code
    if (currentUserRole === "owner" || currentUserRole === "admin") {
      return true;
    }

    // Members can see invite code if members_can_invite is true
    if (
      currentUserRole === "member" &&
      group?.settings?.members_can_invite === true
    ) {
      return true;
    }

    return false;
  };

  // Search for user by username (partial match)
  const searchUserByUsername = async () => {
    if (!usernameToAdd.trim()) return;

    try {
      setSearchingUser(true);
      setFoundUsers([]);
      setUserNotFound(false);

      console.log("🔍 [SEARCH] Searching for username:", usernameToAdd.trim());

      // Search for users by username with partial match (case-insensitive)
      const { data: usersData, error: userError } = await supabase
        .from("profiles")
        .select("id, username, fullname, avatar_url, email, auth_user_id")
        .ilike("username", `%${usernameToAdd.trim()}%`)
        .limit(20); // Limit to 20 results

      if (userError || !usersData || usersData.length === 0) {
        console.log("❌ [SEARCH] No users found:", usernameToAdd.trim());
        setUserNotFound(true);
        toast({
          title: "No users found",
          description: `No users found matching "${usernameToAdd.trim()}"`,
          variant: "destructive",
        });
        return;
      }

      console.log("✅ [SEARCH] Found users:", usersData.length);
      setUserNotFound(false);

      // Get group data once for all checks
      const { data: groupData, error: groupError } = await supabase
        .from("groups")
        .select("members, join_requests")
        .eq("id", groupId)
        .single();

      if (groupError) {
        console.error("Error fetching group data:", groupError);
        toast({
          title: "Error",
          description: "Failed to check group membership",
          variant: "destructive",
        });
        return;
      }

      // Filter out users who are already members or have pending requests
      const filteredUsers = [];
      
      for (const userData of usersData) {
        // Check if user is already a member
        const existingMember = (groupData?.members || []).find(
          (member: any) => member.user_id === userData.id
        );

        if (existingMember) {
          console.log("⚠️ [SEARCH] Skipping (already member):", userData.username);
          continue;
        }

        // Check if there's already a pending request
        const existingRequest = (groupData?.join_requests || []).find(
          (req: any) => req.user_id === userData.id && req.status === "pending"
        );

        if (existingRequest) {
          console.log("⚠️ [SEARCH] Skipping (pending request):", userData.username);
          continue;
        }

        // Check if user already has a pending invitation
        const { data: existingInvitations } = await supabase
          .from("notifications")
          .select("id")
          .eq("to_user_id", userData.id)
          .eq("type", "group_invitation")
          .eq("is_read", false)
          .not("metadata->>group_id", "is", null)
          .eq("metadata->>group_id", groupId);

        if (existingInvitations && existingInvitations.length > 0) {
          console.log("⚠️ [SEARCH] Skipping (pending invitation):", userData.username);
          continue;
        }

        filteredUsers.push(userData);
      }

      if (filteredUsers.length === 0) {
        console.log("❌ [SEARCH] All found users are already members or invited");
        setUserNotFound(true);
        toast({
          title: "No available users",
          description: "All matching users are already members or have pending invitations",
          variant: "destructive",
        });
        return;
      }

      console.log("🎉 [SEARCH] Users ready to be invited:", filteredUsers.length);
      setFoundUsers(filteredUsers);
    } catch (error) {
      console.error("Error searching for user:", error);
      toast({
        title: "Error",
        description: "Failed to search for user",
        variant: "destructive",
      });
    } finally {
      setSearchingUser(false);
    }
  };

  // Send invitation to user
  const sendInvitationToUser = async (selectedUser: any) => {
    if (!selectedUser || !user || !groupId) return;

    try {
      setSendingInvitation(true);
      setSendingInvitationToUserId(selectedUser.id);

      // Admin/owner invite directly - NO join request created
      // User will become member when they accept the notification

      // Log the invitation activity
      try {
        const { data: profileData } = await supabase
          .from("profiles")
          .select("id")
          .eq("auth_user_id", user.id)
          .single();

        if (profileData) {
          await supabase.rpc("add_group_activity", {
            p_group_id: groupId,
            p_user_id: selectedUser.id, // XID from profiles (not auth_user_id)
            p_username: selectedUser.username,
            p_activity_type: "member_joined",
            p_description: `${selectedUser.username} diundang ke grup`,
            p_metadata: {
              invited_by: {
                id: profileData.id,
                username: userProfile?.username || user.email,
                role: currentUserRole,
              },
              type: "invitation",
            },
          });
        }
      } catch (activityError) {
        console.warn("Could not log invitation activity:", activityError);
      }

      // Create notification for the invited user with inviter details
      // No invitation_id needed since there's no join request
      try {
        const inviterData = {
          group_id: groupId,
          group_name: group?.name,
          group_avatar: group?.avatar_url,
          inviter_id: userProfile?.id,
          inviter_username: userProfile?.username,
          inviter_fullname: userProfile?.fullname,
          inviter_avatar: userProfile?.avatar_url,
          invited_user_id: selectedUser.id,
          invited_user_auth_id: selectedUser.auth_user_id, // Store auth_user_id for adding to group
        };

        await createNotification(
          selectedUser.id,
          "group_invitation",
          `${
            userProfile?.fullname || userProfile?.username || user.email
          } invited you to join "${
            group?.name
          }". Check your notifications to accept or decline.`,
          inviterData
        );
      } catch (notificationError) {
        console.warn(
          "Could not send invitation notification:",
          notificationError
        );
      }

      toast({
        title: "Invitation Sent",
        description: `Invitation sent to ${selectedUser.username}! They will receive a notification to accept or decline.`,
        duration: 5000,
      });

      // Remove the invited user from the found users list
      setFoundUsers(foundUsers.filter((u) => u.id !== selectedUser.id));

      // Refresh members list to show any changes
      refetchMembers();
    } catch (error) {
      console.error("Error in sendInvitationToUser:", error);
      toast({
        title: "Error",
        description: "An unexpected error occurred",
        variant: "destructive",
      });
    } finally {
      setSendingInvitation(false);
      setSendingInvitationToUserId(null);
    }
  };

  // Handle Enter key press in search input
  const handleSearchKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      searchUserByUsername();
    }
  };

  // Change user role
  const changeUserRole = async () => {
    if (!selectedMemberForRole || !newRole || !user) return;

    try {
      setChangingRole(true);
      const oldRole = selectedMemberForRole.role;

      // First get user's profile ID for action_by
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("id")
        .eq("auth_user_id", user.id)
        .single();

      if (profileError || !profileData) {
        console.error("Error fetching user profile:", profileError);
        toast({
          title: "Error",
          description: "Could not find user profile",
          variant: "destructive",
        });
        return;
      }

      // Get current group data
      const { data: groupData, error: groupError } = await supabase
        .from("groups")
        .select("members")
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

      // Update member role in members JSONB
      const currentMembers = groupData?.members || [];
      const updatedMembers = currentMembers.map((member: any) => {
        if (member.user_id === selectedMemberForRole.id) {
          return { ...member, role: newRole };
        }
        return member;
      });

      // Update group with new member role
      const { error } = await supabase
        .from("groups")
        .update({ members: updatedMembers })
        .eq("id", groupId);

      if (error) {
        console.error("Error changing user role:", error);
        toast({
          title: "Error",
          description: "Failed to change user role",
          variant: "destructive",
        });
        return;
      }

      const actionText =
        newRole === "admin"
          ? "promoted to admin"
          : newRole === "member"
          ? "demoted to member"
          : `role changed to ${newRole}`;

      // Log the role change activity
      try {
        const activityType =
          newRole === "admin" ? "member_promoted" : "member_demoted";
        const actionTextIndo =
          newRole === "admin"
            ? "dipromosikan menjadi admin"
            : newRole === "member"
            ? "diturunkan menjadi member"
            : `peran diubah menjadi ${newRole}`;
        // Get auth_user_id if not available
        const targetUserId = selectedMemberForRole.user_id || user.id;

        await supabase.rpc("add_group_activity", {
          p_group_id: groupId,
          p_user_id: targetUserId, // auth_user_id (UUID)
          p_username: selectedMemberForRole.username,
          p_activity_type: activityType,
          p_description: `${selectedMemberForRole.username} ${actionTextIndo}`,
          p_metadata: {
            old_role: oldRole,
            new_role: newRole,
            action_by: {
              id: profileData.id,
              username: userProfile?.username || user.email,
              role: currentUserRole,
            },
          },
        });
      } catch (activityError) {
        console.warn("Could not log role change activity:", activityError);
      }

      // Create notification for the user whose role changed
      try {
        await createNotification(
          selectedMemberForRole.id,
          newRole === "admin" ? "member_promoted" : "member_demoted",
          `Your role in "${group?.name}" has been changed to ${newRole} by ${
            userProfile?.username || user.email
          }`,
          {
            group_id: groupId,
            group_name: group?.name,
            group_avatar: group?.avatar_url,
          }
        );
      } catch (notificationError) {
        console.warn(
          "Could not send role change notification:",
          notificationError
        );
      }

      toast({
        title: "Success",
        description: `${selectedMemberForRole.username} has been ${actionText}`,
      });

      // Refresh members list and activities
      refetchMembers();
      fetchGroupActivities();
      setRoleChangeDialogOpen(false);
      setSelectedMemberForRole(null);
      setNewRole("");
    } catch (error) {
      console.error("Error in changeUserRole:", error);
      toast({
        title: "Error",
        description: "An unexpected error occurred",
        variant: "destructive",
      });
    } finally {
      setChangingRole(false);
    }
  };

  // Kick member from group
  const kickMember = async () => {
    if (!selectedMemberForKick || !user) return;

    try {
      setKickingMember(true);

      // First get user's profile ID for action_by
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("id")
        .eq("auth_user_id", user.id)
        .single();

      if (profileError || !profileData) {
        console.error("Error fetching user profile:", profileError);
        toast({
          title: "Error",
          description: "Could not find user profile",
          variant: "destructive",
        });
        return;
      }

      // Get current group data
      const { data: groupData, error: groupError } = await supabase
        .from("groups")
        .select("members")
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

      // Remove member from members JSONB
      const currentMembers = groupData?.members || [];
      const updatedMembers = currentMembers.filter(
        (member: any) => member.user_id !== selectedMemberForKick.id
      );

      // Update group with removed member
      const { error } = await supabase
        .from("groups")
        .update({ members: updatedMembers })
        .eq("id", groupId);

      if (error) {
        console.error("Error kicking member:", error);
        toast({
          title: "Error",
          description: "Failed to remove member from group",
          variant: "destructive",
        });
        return;
      }

      // Log the kick activity
      try {
        // Get auth_user_id from profile id if not available
        let kickedUserId = selectedMemberForKick.user_id;
        if (!kickedUserId) {
          const { data: kickedUserProfile } = await supabase
            .from("profiles")
            .select("auth_user_id")
            .eq("id", selectedMemberForKick.id)
            .single();
          kickedUserId = kickedUserProfile?.auth_user_id;
        }

        if (kickedUserId) {
          await supabase.rpc("add_group_activity", {
            p_group_id: groupId,
            p_user_id: kickedUserId, // auth_user_id (UUID)
            p_username: selectedMemberForKick.username,
            p_activity_type: "member_kicked",
            p_description: `${selectedMemberForKick.username} dikeluarkan dari grup`,
            p_metadata: {
              role: selectedMemberForKick.role,
              action_by: {
                id: profileData.id,
                username: userProfile?.username || user.email,
                role: currentUserRole,
              },
            },
          });
        }
      } catch (activityError) {
        console.warn("Could not log kick activity:", activityError);
        // Don't fail the kick operation if activity logging fails
      }

      // Create notification for the kicked user - DISABLED
      // Notification disabled per user request
      // try {
      //   await createNotification(
      //     selectedMemberForKick.id,
      //     "member_kicked",
      //     `You have been removed from "${group?.name}" by ${
      //       userProfile?.username || user.email
      //     }`,
      //     {
      //       group_id: groupId,
      //       group_name: group?.name,
      //       group_avatar: group?.avatar_url,
      //     }
      //   );
      // } catch (notificationError) {
      //   console.warn("Could not send kick notification:", notificationError);
      // }

      toast({
        title: "Success",
        description: `${selectedMemberForKick.username} has been removed from the group`,
      });

      // Refresh members list and activities
      refetchMembers();
      fetchGroupActivities();
      setKickDialogOpen(false);
      setSelectedMemberForKick(null);
    } catch (error) {
      console.error("Error in kickMember:", error);
      toast({
        title: "Error",
        description: "An unexpected error occurred",
        variant: "destructive",
      });
    } finally {
      setKickingMember(false);
    }
  };

  // Handle role change action
  const handleRoleChange = (member: GroupMember, role: string) => {
    setSelectedMemberForRole(member);
    setNewRole(role);
    setRoleChangeDialogOpen(true);
  };

  // Handle kick member action
  const handleKickMember = (member: GroupMember) => {
    setSelectedMemberForKick(member);
    setKickDialogOpen(true);
  };

  // Fetch join requests for the group
  const fetchJoinRequests = useCallback(async () => {
    if (!groupId) {
      console.log("❌ [JOIN-REQUESTS] No groupId provided");
      setJoinRequests([]);
      return;
    }

    console.log(
      "🔍 [JOIN-REQUESTS] Fetching join requests for group:",
      groupId
    );
    console.log("🔍 [JOIN-REQUESTS] Current user role:", currentUserRole);
    console.log("🔍 [JOIN-REQUESTS] Can manage members:", canManageMembers());

    // Only admins and owners can see pending requests
    if (!canManageMembers()) {
      console.log(
        "⚠️ [JOIN-REQUESTS] User cannot manage members, skipping fetch"
      );
      setJoinRequests([]);
      return;
    }

    try {
      // Fetch join requests from JSONB
      const { data, error } = await supabase
        .from("groups")
        .select("join_requests")
        .eq("id", groupId)
        .single();

      if (error) {
        console.error("Database error fetching join requests:", {
          code: error.code,
          message: error.message,
          details: error.details,
          hint: error.hint,
        });
        setJoinRequests([]);
        return;
      }

      // Handle successful response
      console.log("✅ [JOIN-REQUESTS] Raw data from query:", data);

      if (!data?.join_requests) {
        console.log("⚠️ [JOIN-REQUESTS] No join_requests data");
        setJoinRequests([]);
        return;
      }

      // Filter only pending requests
      const pendingRequests = (data.join_requests || []).filter(
        (request: any) => request.status === "pending"
      );

      if (pendingRequests.length === 0) {
        setJoinRequests([]);
        return;
      }

      // Ambil semua user_ids
      const userIds = pendingRequests.map((req: any) => req.user_id);
      console.log("🔑 [JOIN-REQUESTS] User IDs to fetch:", userIds);

      // Fetch semua profiles sekaligus berdasarkan user_ids
      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("id, username, fullname, avatar_url")
        .in("id", userIds);

      console.log("📊 [JOIN-REQUESTS] Profiles query result:");
      console.log("  - Profiles data:", profiles);
      console.log("  - Profiles error:", profilesError);
      console.log("  - Profiles count:", profiles?.length);
      console.log("  - Profiles details:", JSON.stringify(profiles, null, 2));

      if (profilesError) {
        console.error(
          "❌ [JOIN-REQUESTS] Error fetching profiles:",
          profilesError
        );
      }

      if (!profiles || profiles.length === 0) {
        console.warn(
          "⚠️ [JOIN-REQUESTS] No profiles found! User IDs:",
          userIds
        );
      }

      // Map requests dengan profile data
      const formattedRequests = pendingRequests.map((request: any) => {
        const profile = profiles?.find((p: any) => p.id === request.user_id);

        console.log(`🔍 [JOIN-REQUESTS] Matching request ${request.id}:`, {
          request_user_id: request.user_id,
          profile_found: !!profile,
          profile_username: profile?.username,
          profile_fullname: profile?.fullname,
          all_profile_ids: profiles?.map((p) => p.id),
        });

        return {
          id: request.id,
          user_id: request.user_id,
          group_id: groupId,
          status: request.status,
          created_at: request.requested_at,
          user: {
            id: request.user_id,
            username: profile?.username || "Unknown User",
            fullname: profile?.fullname || profile?.username || "Unknown User",
            avatar_url: profile?.avatar_url || null,
            email: null,
          },
        };
      });

      // Sort by created date
      formattedRequests.sort(
        (a: any, b: any) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );

      console.log("📊 [JOIN-REQUESTS] Formatted requests:", formattedRequests);
      console.log(
        "📊 [JOIN-REQUESTS] Setting join requests state with:",
        formattedRequests.length,
        "requests"
      );
      setJoinRequests(formattedRequests);
      console.log(
        `✅ [JOIN-REQUESTS] Successfully loaded ${formattedRequests.length} join requests for group ${groupId}`
      );
    } catch (error: any) {
      console.error("Unexpected error fetching join requests:", {
        error: error,
        message: error?.message || "Unknown error",
        stack: error?.stack || "No stack trace",
      });
      setJoinRequests([]);
    }
  }, [groupId, currentUserRole]);

  // Approve join request
  const approveJoinRequest = async (requestId: string, userId: string) => {
    if (!user || !groupId) return;

    try {
      setProcessingRequestId(requestId);

      // First get user's profile ID for action_by
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("id")
        .eq("auth_user_id", user.id)
        .single();

      if (profileError || !profileData) {
        console.error("Error fetching user profile:", profileError);
        toast({
          title: "Error",
          description: "Could not find user profile",
          variant: "destructive",
        });
        return;
      }

      // Get current group data
      const { data: groupData, error: groupError } = await supabase
        .from("groups")
        .select("members, join_requests")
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

      // Find the join request
      const joinRequests = groupData?.join_requests || [];
      const requestIndex = joinRequests.findIndex(
        (req: any) => req.id === requestId
      );

      if (requestIndex === -1) {
        toast({
          title: "Error",
          description: "Join request not found",
          variant: "destructive",
        });
        return;
      }

      const joinRequest = joinRequests[requestIndex];

      // Add user to members JSONB (normalized structure)
      // Only store user_id and role
      // Username, fullname, avatar_url will be fetched from profiles table via JOIN
      const currentMembers = groupData?.members || [];
      const newMember = {
        user_id: userId,
        role: "member",
      };

      const updatedMembers = [...currentMembers, newMember];

      // Remove the approved request from join_requests array
      const updatedJoinRequests = joinRequests.filter(
        (req: any) => req.id !== requestId
      );

      // Update group with new member and remove approved request
      const { error: updateError } = await supabase
        .from("groups")
        .update({
          members: updatedMembers,
          join_requests: updatedJoinRequests,
        })
        .eq("id", groupId);

      if (updateError) {
        console.error("Error updating group:", updateError);
        toast({
          title: "Error",
          description: "Failed to approve join request",
          variant: "destructive",
        });
        return;
      }

      // Log the member joined activity
      // Get new member profile for activity log and metadata
      try {
        const { data: newMemberProfile } = await supabase
          .from("profiles")
          .select("username, fullname")
          .eq("id", userId)
          .single();

        // Get auth_user_id from profiles
        const { data: memberAuthData } = await supabase
          .from("profiles")
          .select("auth_user_id")
          .eq("id", userId)
          .single();

        if (memberAuthData) {
          await supabase.rpc("add_group_activity", {
            p_group_id: groupId,
            p_user_id: memberAuthData.auth_user_id, // UUID
            p_username: newMemberProfile?.username || "User",
            p_activity_type: "member_joined",
            p_description: `${
              newMemberProfile?.username || "User"
            } bergabung ke grup`,
            p_metadata: {
              method: "approval",
              approved_by: {
                id: profileData.id,
                username: userProfile?.username || user.email,
                role: currentUserRole,
              },
            },
          });
        }
      } catch (activityError) {
        console.warn("Could not log member joined activity:", activityError);
      }

      // Create notification for the user - DISABLED
      // Notification disabled per user request
      // await createNotification(
      //   userId,
      //   "join_approved",
      //   `Your request to join "${group?.name}" has been approved!`,
      //   {
      //     group_id: groupId,
      //     group_name: group?.name,
      //     group_avatar: group?.avatar_url,
      //   }
      // );

      toast({
        title: "Success",
        description: "Join request approved successfully!",
      });

      // Refresh data
      fetchJoinRequests();
      refetchMembers();
      fetchGroupActivities();
    } catch (error) {
      console.error("Error approving join request:", error);
      toast({
        title: "Error",
        description: "An unexpected error occurred",
        variant: "destructive",
      });
    } finally {
      setProcessingRequestId(null);
    }
  };

  // Reject join request
  const rejectJoinRequest = async (requestId: string, userId: string) => {
    if (!user || !groupId) return;

    try {
      setProcessingRequestId(requestId);

      // First get user's profile ID for action_by
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("id")
        .eq("auth_user_id", user.id)
        .single();

      if (profileError || !profileData) {
        console.error("Error fetching user profile:", profileError);
        toast({
          title: "Error",
          description: "Could not find user profile",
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

      // Find and remove join request (hapus langsung, tidak disimpan)
      const joinRequests = groupData?.join_requests || [];
      const requestIndex = joinRequests.findIndex(
        (req: any) => req.id === requestId
      );

      if (requestIndex === -1) {
        toast({
          title: "Error",
          description: "Join request not found",
          variant: "destructive",
        });
        return;
      }

      // Hapus request dari array (tidak disimpan dengan status rejected)
      const updatedJoinRequests = joinRequests.filter(
        (req: any) => req.id !== requestId
      );

      // Update group dengan join_requests yang sudah dihapus
      const { error: updateError } = await supabase
        .from("groups")
        .update({ join_requests: updatedJoinRequests })
        .eq("id", groupId);

      if (updateError) {
        console.error("Error updating join request:", updateError);
        toast({
          title: "Error",
          description: "Failed to reject join request",
          variant: "destructive",
        });
        return;
      }

      // Create notification for the user
      await createNotification(
        userId,
        "join_rejected",
        `Your request to join "${group?.name}" has been rejected.`,
        {
          group_id: groupId,
          group_name: group?.name,
          group_avatar: group?.avatar_url,
        }
      );

      toast({
        title: "Success",
        description: "Join request rejected",
      });

      // Refresh requests
      fetchJoinRequests();
    } catch (error) {
      console.error("Error rejecting join request:", error);
      toast({
        title: "Error",
        description: "An unexpected error occurred",
        variant: "destructive",
      });
    } finally {
      setProcessingRequestId(null);
    }
  };

  // Handle group settings
  const handleGroupSettings = () => {
    // All users can view settings, but check role for edit permissions
    setSettingsDialogOpen(true);
  };

  // Handle group update from settings
  const handleGroupUpdate = (updatedGroup?: Group) => {
    console.log("🔄 [GROUP-UPDATE] Handling group update:", updatedGroup);
    if (updatedGroup) {
      setGroup(updatedGroup);
      console.log("✅ [GROUP-UPDATE] Group state updated successfully");
    }
    // Refresh data
    console.log("🔄 [GROUP-UPDATE] Refreshing group data...");
    fetchGroupDetails();
    refetchMembers();
  };

  // Create notification for user - Saves to JSONB field in profiles table using RPC
  const createNotification = async (
    userId: string, // This is profile XID
    type: string,
    message: string,
    data: any = {}
  ) => {
    try {
      // Determine title based on notification type
      const notificationTitle =
        type === "join_approved"
          ? "Join Request Approved"
          : type === "join_rejected"
          ? "Join Request Rejected"
          : type === "member_kicked"
          ? "Removed from Group"
          : type === "member_promoted"
          ? "Role Changed"
          : type === "member_demoted"
          ? "Role Changed"
          : type === "group_invitation"
          ? "Group Invitation"
          : "Notification";

      console.log("📢 [NOTIFICATION] Creating notification:", {
        userId: userId,
        type: type,
        title: notificationTitle,
        message: message,
        data: data,
        timestamp: new Date().toISOString(),
      });

      // Get auth_user_id from profile XID
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("auth_user_id")
        .eq("id", userId)
        .single();

      if (profileError || !profileData?.auth_user_id) {
        console.error(
          "❌ [NOTIFICATION] Error getting auth_user_id:",
          profileError
        );
        return;
      }

      const authUserId = profileData.auth_user_id;
      console.log("🔄 [NOTIFICATION] Converted profile XID to auth UUID:", {
        profileXID: userId,
        authUUID: authUserId,
      });

      // Use RPC function to bypass RLS and add notification
      const { data: result, error: rpcError } = await supabase.rpc(
        "add_user_notification",
        {
          p_user_id: authUserId,
          p_type: type,
          p_title: notificationTitle,
          p_message: message,
          p_data: data,
        }
      );

      if (rpcError) {
        console.error("❌ [NOTIFICATION] Error calling RPC:", rpcError);

        // Fallback: Try direct update (will only work for own profile)
        console.log("📢 [NOTIFICATION] Attempting fallback method...");

        const { data: profileData, error: fetchError } = await supabase
          .from("profiles")
          .select("notifications")
          .eq("id", userId)
          .single();

        if (fetchError) {
          console.error(
            "❌ [NOTIFICATION] Fallback failed - Error fetching profile:",
            fetchError
          );
          return;
        }

        const newNotification = {
          id: generateId(),
          type: type,
          title: notificationTitle,
          message: message,
          data: data,
          is_read: false,
          read_at: null,
          created_at: new Date().toISOString(),
          expires_at: null,
        };

        const currentNotifications = profileData?.notifications || [];
        const updatedNotifications = [newNotification, ...currentNotifications];

        const { error: updateError } = await supabase
          .from("profiles")
          .update({ notifications: updatedNotifications })
          .eq("id", userId);

        if (updateError) {
          console.error(
            "❌ [NOTIFICATION] Fallback failed - Error updating profile:",
            updateError
          );
          return;
        }

        console.log(
          "✅ [NOTIFICATION] Fallback successful - notification created for user:",
          userId
        );
        return;
      }

      console.log(
        "✅ [NOTIFICATION] Successfully created notification via RPC for user:",
        userId,
        result
      );
    } catch (error: any) {
      console.error("❌ [NOTIFICATION] Error in createNotification:", {
        error: error,
        message: error?.message || "Unknown error",
        stack: error?.stack || "No stack trace",
        userId: userId,
        type: type,
      });
    }
  };

  // Handle leave group
  const handleLeaveGroup = () => {
    setLeaveDialogOpen(true);
  };

  // Leave group function
  const leaveGroup = async () => {
    if (!user || !groupId) return;

    try {
      setLeavingGroup(true);

      // First get user's profile ID
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("id")
        .eq("auth_user_id", user.id)
        .single();

      if (profileError || !profileData) {
        console.error("Error fetching user profile:", profileError);
        toast({
          title: "Error",
          description: "Could not find user profile",
          variant: "destructive",
        });
        return;
      }

      // Get current group data
      const { data: groupData, error: groupError } = await supabase
        .from("groups")
        .select("members")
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

      // Remove user from members JSONB
      const currentMembers = groupData?.members || [];
      const updatedMembers = currentMembers.filter(
        (member: any) => member.user_id !== profileData.id
      );

      // Update group with removed member
      const { error: updateError } = await supabase
        .from("groups")
        .update({ members: updatedMembers })
        .eq("id", groupId);

      if (updateError) {
        console.error("Error leaving group:", updateError);
        toast({
          title: "Error",
          description: "Failed to leave group",
          variant: "destructive",
        });
        return;
      }

      // Log the leave activity
      try {
        await supabase.rpc("add_group_activity", {
          p_group_id: groupId,
          p_user_id: user.id, // auth user UUID
          p_username: userProfile?.username || user.email || "User",
          p_activity_type: "member_left",
          p_description: `${
            userProfile?.username || user.email
          } keluar dari grup`,
          p_metadata: {
            method: "voluntary",
            role: currentUserRole,
          },
        });
      } catch (activityError) {
        console.warn("Could not log leave activity:", activityError);
        // Don't fail the leave operation if activity logging fails
      }

      toast({
        title: "Success",
        description: "You have left the group",
      });

      // Redirect to groups page
      router.push("/groups");
    } catch (error) {
      console.error("Error in leaveGroup:", error);
      toast({
        title: "Error",
        description: "An unexpected error occurred",
        variant: "destructive",
      });
    } finally {
      setLeavingGroup(false);
      setLeaveDialogOpen(false);
    }
  };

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
            Loading group details...
          </motion.p>
        </motion.div>
      </div>
    );
  }

  if (!group) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 flex items-center justify-center">
        <motion.div
          className="text-center max-w-md mx-auto px-4"
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="relative inline-block mb-8">
            <motion.div
              className="absolute inset-0 bg-gradient-to-r from-red-400 via-orange-400 to-pink-400 rounded-full blur-2xl opacity-30"
              animate={{ scale: [1, 1.2, 1] }}
              transition={{ duration: 3, repeat: Infinity }}
            />
            <div className="relative w-32 h-32 bg-gradient-to-br from-red-100 to-orange-100 rounded-full mx-auto flex items-center justify-center border-4 border-white shadow-xl">
              <XCircle className="w-16 h-16 text-red-500" />
            </div>
          </div>
          <motion.h2
            className="text-3xl font-bold text-gray-800 mb-3"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            Group Not Found
          </motion.h2>
          <motion.p
            className="text-gray-600 text-lg mb-6"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            The group you're looking for doesn't exist or has been removed.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
          >
            <Button
              onClick={() => router.push("/groups")}
              className="bg-gradient-to-r from-blue-500 via-purple-600 to-pink-600 hover:from-blue-600 hover:via-purple-700 hover:to-pink-700 text-white shadow-lg hover:shadow-xl px-8 py-6 text-lg rounded-xl font-semibold"
            >
              <ArrowLeft className="w-5 h-5 mr-2" />
              Back
            </Button>
          </motion.div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50/30 to-purple-50/30 w-full">
      {/* Modern Header */}
      <motion.header
        className="border-b border-white/50 bg-white/90 backdrop-blur-xl fixed top-0 left-0 right-0 z-50 w-full shadow-lg"
        initial={{ y: -100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.5 }}
      >
        <div className="px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center justify-start gap-2">
              <motion.div
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <BackButton onClick={() => router.back()} />
              </motion.div>

              <Link
                href="/groups"
                className="flex items-center h-9 md:h-10 w-auto"
              >
                <Image
                  src="/images/gameforsmartlogo.png"
                  alt="GameForSmart Logo"
                  width={128}
                  height={128}
                  className="w-full h-full object-contain"
                />
              </Link>
            </div>
          </div>
        </div>
      </motion.header>

      {/* Main Content */}
      <main className="pt-16">
        {/* Ultra Modern Cover Section */}
        <div className="relative">
          {/* Cover Photo with Animated Gradient Overlay */}
          <div className="h-56 md:h-72 relative overflow-hidden">
            {group.cover_url ? (
              <>
                <motion.img
                  src={group.cover_url}
                  alt={`${group.name} cover`}
                  className="w-full h-full object-cover"
                  initial={{ scale: 1.1 }}
                  animate={{ scale: 1 }}
                  transition={{ duration: 0.8 }}
                />
                <div className="absolute inset-0 bg-gradient-to-br from-blue-600/20 via-purple-600/15 to-pink-600/20"></div>
              </>
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-blue-600 via-purple-600 to-pink-600">
                {/* Animated background orbs */}
                <motion.div
                  className="absolute top-0 left-0 w-96 h-96 bg-blue-400/30 rounded-full blur-3xl"
                  animate={{
                    x: [0, 100, 0],
                    y: [0, 50, 0],
                  }}
                  transition={{
                    duration: 20,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                />
                <motion.div
                  className="absolute bottom-0 right-0 w-96 h-96 bg-purple-400/30 rounded-full blur-3xl"
                  animate={{
                    x: [0, -100, 0],
                    y: [0, -50, 0],
                  }}
                  transition={{
                    duration: 15,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                />
              </div>
            )}
          </div>

          {/* Premium Glass Morphism Info Card */}
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div
              className="relative -mt-24"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
            >
              {/* Glowing border effect */}
              <div className="absolute -inset-0.5 bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 rounded-3xl blur opacity-30"></div>

              <Card className="relative bg-white/95 backdrop-blur-xl shadow-2xl border border-white/50 rounded-3xl overflow-hidden">
                <CardContent className="p-4 md:p-8 relative">
                  {/* Desktop Layout */}
                  <div className="hidden md:flex md:flex-row md:items-start md:space-x-8">
                    {/* Premium Group Avatar */}
                    <motion.div
                      className="flex-shrink-0"
                      whileHover={{ scale: 1.05, rotate: 5 }}
                      transition={{ type: "spring", stiffness: 300 }}
                    >
                      <div className="relative">
                        {/* Glowing ring */}
                        <div className="absolute -inset-1 bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 rounded-3xl blur opacity-75"></div>

                        <div className="relative w-28 h-28 bg-gradient-to-br from-blue-500 to-purple-600 rounded-3xl flex items-center justify-center shadow-2xl border-4 border-white">
                          {group.avatar_url ? (
                            <img
                              src={group.avatar_url}
                              alt={group.name}
                              className="w-full h-full rounded-3xl object-cover"
                            />
                          ) : (
                            <Users className="w-14 h-14 text-white" />
                          )}
                        </div>

                        {/* Pulse indicator */}
                        <motion.div
                          className="absolute -bottom-2 -right-2 w-10 h-10 bg-gradient-to-r from-emerald-400 to-teal-500 rounded-full border-4 border-white flex items-center justify-center shadow-lg"
                          animate={{ scale: [1, 1.2, 1] }}
                          transition={{ duration: 2, repeat: Infinity }}
                        >
                          <Users className="w-5 h-5 text-white" />
                        </motion.div>
                      </div>
                    </motion.div>

                    {/* Group Details */}
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-3 mb-3">
                        <motion.h1
                          className="text-3xl lg:text-4xl font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent"
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.3 }}
                        >
                          {group.name}
                        </motion.h1>
                        <motion.div
                          initial={{ opacity: 0, scale: 0 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: 0.4 }}
                        >
                          <Badge
                            className={`${
                              group.settings?.is_public
                                ? "bg-gradient-to-r from-emerald-500 to-teal-600 text-white border-0"
                                : "bg-gradient-to-r from-orange-500 to-amber-600 text-white border-0"
                            } px-3 py-1.5 text-sm font-semibold shadow-lg`}
                          >
                            {group.settings?.is_public ? (
                              <>
                                <Globe className="w-3.5 h-3.5 mr-1.5" />
                                Public
                              </>
                            ) : (
                              <>
                                <Lock className="w-3.5 h-3.5 mr-1.5" />
                                Private
                              </>
                            )}
                          </Badge>
                        </motion.div>
                      </div>

                      <motion.p
                        className="text-gray-600 text-lg mb-6 line-clamp-2 leading-relaxed"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.5 }}
                      >
                        {group.description}
                      </motion.p>

                      <div className="flex flex-wrap items-center gap-6">
                        <motion.div
                          className="flex items-center space-x-2 bg-blue-50 px-4 py-2 rounded-xl"
                          whileHover={{ scale: 1.05 }}
                        >
                          <div className="p-2 bg-blue-100 rounded-lg">
                            <Users className="w-4 h-4 text-blue-600" />
                          </div>
                          <div>
                            <p className="text-xs text-gray-500 font-medium">
                              Members
                            </p>
                            <p className="text-sm font-bold text-gray-900">
                              {members.length}
                            </p>
                          </div>
                        </motion.div>

                        <motion.div
                          className="flex items-center space-x-2 bg-purple-50 px-4 py-2 rounded-xl"
                          whileHover={{ scale: 1.05 }}
                        >
                          <div className="p-2 bg-purple-100 rounded-lg">
                            <Calendar className="w-4 h-4 text-purple-600" />
                          </div>
                          <div>
                            <p className="text-xs text-gray-500 font-medium">
                              Created
                            </p>
                            <p className="text-sm font-bold text-gray-900">
                              {new Date(group.created_at).toLocaleDateString(
                                "en-GB",
                                {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric",
                                }
                              )}
                            </p>
                          </div>
                        </motion.div>
                      </div>
                    </div>

                    {/* Premium Action Buttons - Desktop */}
                    <div className="flex flex-row items-center gap-3">
                      {canViewInviteCode() && (
                        <motion.div
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                        >
                          <Button
                            onClick={copyInviteCode}
                            className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-xl px-6 py-6"
                          >
                            {inviteCodeCopied ? (
                              <Check className="w-5 h-5 md:mr-2 text-green-300" />
                            ) : (
                              <Copy className="w-5 h-5 md:mr-2" />
                            )}
                            <span className="hidden md:inline font-semibold">
                              Invite Code
                            </span>
                          </Button>
                        </motion.div>
                      )}

                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <motion.div
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                          >
                            <Button
                              className="bg-white/80 hover:bg-white border-2 border-gray-200 hover:border-gray-300 shadow-lg rounded-xl w-12 h-12"
                              size="icon"
                            >
                              <MoreVertical className="w-5 h-5 text-gray-700" />
                            </Button>
                          </motion.div>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuItem
                            onClick={handleGroupSettings}
                            className="cursor-pointer py-3"
                          >
                            <Settings className="w-4 h-4 mr-3 text-blue-600" />
                            <span className="font-medium">Settings</span>
                          </DropdownMenuItem>
                          {currentUserRole !== "owner" && (
                            <DropdownMenuItem
                              onClick={handleLeaveGroup}
                              className="text-red-600 cursor-pointer py-3 hover:bg-red-50"
                            >
                              <LogOut className="w-4 h-4 mr-3" />
                              <span className="font-medium">Leave Group</span>
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>

                  {/* Mobile Layout */}
                  <div className="md:hidden">
                    {/* Avatar and Name Row */}
                    <div className="flex items-start space-x-3 mb-3">
                      {/* Premium Group Avatar - Mobile */}
                      <motion.div
                        className="flex-shrink-0"
                        whileHover={{ scale: 1.05, rotate: 5 }}
                        transition={{ type: "spring", stiffness: 300 }}
                      >
                        <div className="relative">
                          {/* Glowing ring */}
                          <div className="absolute -inset-1 bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 rounded-3xl blur opacity-75"></div>

                          <div className="relative w-20 h-20 bg-gradient-to-br from-blue-500 to-purple-600 rounded-3xl flex items-center justify-center shadow-2xl border-4 border-white">
                            {group.avatar_url ? (
                              <img
                                src={group.avatar_url}
                                alt={group.name}
                                className="w-full h-full rounded-3xl object-cover"
                              />
                            ) : (
                              <Users className="w-10 h-10 text-white" />
                            )}
                          </div>

                          {/* Pulse indicator */}
                          <motion.div
                            className="absolute -bottom-2 -right-2 w-8 h-8 bg-gradient-to-r from-emerald-400 to-teal-500 rounded-full border-4 border-white flex items-center justify-center shadow-lg"
                            animate={{ scale: [1, 1.2, 1] }}
                            transition={{ duration: 2, repeat: Infinity }}
                          >
                            <Users className="w-4 h-4 text-white" />
                          </motion.div>
                        </div>
                      </motion.div>

                      {/* Name and Badge */}
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <motion.h1
                            className="text-xl font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent"
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: 0.3 }}
                          >
                            {group.name}
                          </motion.h1>
                          <motion.div
                            initial={{ opacity: 0, scale: 0 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: 0.4 }}
                          >
                            <Badge
                              className={`${
                                group.settings?.is_public
                                  ? "bg-gradient-to-r from-emerald-500 to-teal-600 text-white border-0"
                                  : "bg-gradient-to-r from-orange-500 to-amber-600 text-white border-0"
                              } px-2 py-1 text-xs font-semibold shadow-lg`}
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
                          </motion.div>
                        </div>
                      </div>
                    </div>

                    {/* Description */}
                    <motion.p
                      className="text-gray-600 text-sm mb-3 line-clamp-2 leading-relaxed"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.5 }}
                    >
                      {group.description}
                    </motion.p>

                    {/* Stats */}
                    <div className="flex flex-wrap items-center gap-2 mb-4">
                      <motion.div
                        className="flex items-center space-x-1.5 bg-blue-50 px-2 py-1.5 rounded-xl"
                        whileHover={{ scale: 1.05 }}
                      >
                        <div className="p-1.5 bg-blue-100 rounded-lg">
                          <Users className="w-3 h-3 text-blue-600" />
                        </div>
                        <div>
                          <p className="text-[10px] text-gray-500 font-medium">
                            Members
                          </p>
                          <p className="text-xs font-bold text-gray-900">
                            {members.length}
                          </p>
                        </div>
                      </motion.div>

                      <motion.div
                        className="flex items-center space-x-1.5 bg-purple-50 px-2 py-1.5 rounded-xl"
                        whileHover={{ scale: 1.05 }}
                      >
                        <div className="p-1.5 bg-purple-100 rounded-lg">
                          <Calendar className="w-3 h-3 text-purple-600" />
                        </div>
                        <div>
                          <p className="text-[10px] text-gray-500 font-medium">
                            Created
                          </p>
                          <p className="text-xs font-bold text-gray-900">
                            {new Date(group.created_at).toLocaleDateString(
                              "en-GB",
                              {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              }
                            )}
                          </p>
                        </div>
                      </motion.div>
                    </div>

                    {/* Action Buttons - Mobile */}
                    <div className="flex flex-row items-center gap-3">
                      {canViewInviteCode() && (
                        <motion.div
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          className="flex-1"
                        >
                          <Button
                            onClick={copyInviteCode}
                            className="w-full bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-xl px-4 py-5"
                          >
                            {inviteCodeCopied ? (
                              <Check className="w-5 h-5 mr-2 text-green-300" />
                            ) : (
                              <Copy className="w-5 h-5 mr-2" />
                            )}
                            <span className="font-semibold">Invite Code</span>
                          </Button>
                        </motion.div>
                      )}

                      {/* Add Member Button - Mobile */}
                      {canManageMembers() && (
                        <motion.div
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                        >
                          <Button
                            onClick={() => setAddUserDialogOpen(true)}
                            className="bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-xl w-12 h-12"
                            size="icon"
                          >
                            <UserPlus className="w-5 h-5" />
                          </Button>
                        </motion.div>
                      )}

                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <motion.div
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                          >
                            <Button
                              className="bg-white/80 hover:bg-white border-2 border-gray-200 hover:border-gray-300 shadow-lg rounded-xl w-12 h-12"
                              size="icon"
                            >
                              <MoreVertical className="w-5 h-5 text-gray-700" />
                            </Button>
                          </motion.div>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuItem
                            onClick={handleGroupSettings}
                            className="cursor-pointer py-3"
                          >
                            <Settings className="w-4 h-4 mr-3 text-blue-600" />
                            <span className="font-medium">Settings</span>
                          </DropdownMenuItem>
                          {currentUserRole !== "owner" && (
                            <DropdownMenuItem
                              onClick={handleLeaveGroup}
                              className="text-red-600 cursor-pointer py-3 hover:bg-red-50"
                            >
                              <LogOut className="w-4 h-4 mr-3" />
                              <span className="font-medium">Leave Group</span>
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </div>
        </div>

        {/* Modern Tabs Section */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
          >
            {/* Glowing border effect */}
            <div className="relative">
              <div className="absolute -inset-0.5 bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 rounded-2xl blur opacity-30"></div>

              <Card className="relative bg-white/95 backdrop-blur-xl shadow-2xl border border-white/50 rounded-2xl">
                <Tabs
                  value={activeTab}
                  onValueChange={setActiveTab}
                  className="w-full"
                >
                  {/* Premium Tab Navigation */}
                  <div className="p-3 border-b border-gray-100 flex items-center justify-between gap-4">
                    <TabsList className="h-auto p-1.5 bg-gray-100/50 backdrop-blur-sm rounded-xl w-full md:w-auto inline-flex">
                      <TabsTrigger
                        value="members"
                        className="flex items-center space-x-2 px-6 py-3 rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:to-indigo-600 data-[state=active]:!text-white data-[state=active]:shadow-lg text-gray-600 font-semibold transition-all duration-300 whitespace-nowrap data-[state=active]:[&>svg]:text-white"
                      >
                        <Users className="w-4 h-4" />
                        <span>Members</span>
                      </TabsTrigger>

                      <TabsTrigger
                        value="activities"
                        className="flex items-center space-x-2 px-6 py-3 rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-purple-500 data-[state=active]:to-pink-600 data-[state=active]:!text-white data-[state=active]:shadow-lg text-gray-600 font-semibold transition-all duration-300 whitespace-nowrap data-[state=active]:[&>svg]:text-white"
                      >
                        <Clock className="w-4 h-4" />
                        <span>Activities</span>
                      </TabsTrigger>

                      {canManageMembers() && (
                        <TabsTrigger
                          value="pending"
                          className="flex items-center space-x-2 px-6 py-3 rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-orange-500 data-[state=active]:to-amber-600 data-[state=active]:!text-white data-[state=active]:shadow-lg text-gray-600 font-semibold transition-all duration-300 whitespace-nowrap data-[state=active]:[&>svg]:text-white"
                        >
                          <ClockIcon className="w-4 h-4" />
                          <span>Approval ({joinRequests.length})</span>
                        </TabsTrigger>
                      )}
                    </TabsList>

                    {/* Add Member Button - Pojok Kanan (Desktop Only) */}
                    {canManageMembers() && (
                      <motion.div
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        className="hidden md:block"
                      >
                        <Button
                          className="bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white shadow-lg rounded-xl px-6 py-3"
                          onClick={() => setAddUserDialogOpen(true)}
                        >
                          <UserPlus className="w-5 h-5 mr-2" />
                          <span className="font-semibold">Add Member</span>
                        </Button>
                      </motion.div>
                    )}
                  </div>

                  {/* Premium Members Tab */}
                  <TabsContent value="members" className="px-2 py-4 md:p-8">
                    <motion.div
                      className="space-y-6"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.5 }}
                    >
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-6">
                        {members.map((member, index) => {
                          // Admin tidak bisa mengelola sesama admin, hanya bisa mengelola member
                          // Owner bisa mengelola semua (admin dan member)
                          const hasActions =
                            member.id !== userProfile?.id &&
                            canManageMembers() &&
                            member.role !== "owner" &&
                            (currentUserRole === "owner" ||
                              member.role === "member");

                          return (
                            <motion.div
                              key={member.id}
                              initial={{ opacity: 0, y: 20 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{
                                duration: 0.3,
                                delay: index * 0.05,
                              }}
                            >
                              {/* Mobile: Clickable card with DropdownMenu */}
                              {hasActions && (
                                <DropdownMenu>
                                  <DropdownMenuTrigger
                                    asChild
                                    className="md:hidden"
                                  >
                                    <Card className="group relative overflow-hidden hover:shadow-2xl transition-all duration-300 border-2 border-gray-100 hover:border-transparent rounded-2xl cursor-pointer active:scale-95">
                                      {/* Glowing hover effect */}
                                      <div className="absolute -inset-0.5 bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 rounded-2xl opacity-0 group-hover:opacity-100 blur transition duration-500"></div>

                                      <div className="relative bg-white p-5">
                                        <div className="flex items-center justify-between">
                                          <div className="flex items-center space-x-3 flex-1 min-w-0">
                                            <motion.div
                                              whileHover={{
                                                scale: 1.1,
                                                rotate: 360,
                                              }}
                                              transition={{
                                                type: "spring",
                                                stiffness: 200,
                                              }}
                                              className="relative flex-shrink-0"
                                            >
                                              <div className="absolute -inset-0.5 bg-gradient-to-r from-blue-400 to-purple-400 rounded-full blur opacity-0 group-hover:opacity-75 transition duration-500"></div>
                                              <Avatar className="relative h-14 w-14 border-2 border-white shadow-lg">
                                                {member.avatar_url ? (
                                                  <AvatarImage
                                                    src={member.avatar_url}
                                                    alt={member.username}
                                                  />
                                                ) : (
                                                  <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-600 text-white text-lg font-bold">
                                                    {member.username
                                                      .charAt(0)
                                                      .toUpperCase()}
                                                  </AvatarFallback>
                                                )}
                                              </Avatar>
                                              {/* Badge "You" di pojok kanan atas avatar */}
                                              {member.id ===
                                                userProfile?.id && (
                                                <Badge className="absolute -top-1 -right-1 bg-gradient-to-r from-blue-500 to-purple-600 text-white text-[8px] px-1.5 py-0.5 font-bold shadow-lg border-2 border-white">
                                                  You
                                                </Badge>
                                              )}
                                            </motion.div>
                                            <div className="flex-1 min-w-0">
                                              {member.fullname && (
                                                <p className="text-base font-semibold text-gray-900 truncate">
                                                  {member.fullname}
                                                </p>
                                              )}
                                              <p className="text-sm text-gray-500">
                                                @{member.username}
                                              </p>
                                            </div>
                                          </div>

                                          {/* Role Badge - Right Side (Mobile - No meatballs icon) */}
                                          <div className="flex items-center gap-2 flex-shrink-0">
                                            <Badge
                                              className={`${getRoleBadgeColor(
                                                member.role
                                              )} px-2 py-0.5 text-[10px] font-semibold flex items-center gap-1 cursor-default`}
                                            >
                                              <span className="[&>svg]:w-3 [&>svg]:h-3">
                                                {getRoleIcon(member.role)}
                                              </span>
                                              <span>{member.role}</span>
                                            </Badge>
                                          </div>
                                        </div>
                                      </div>
                                    </Card>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent
                                    align="end"
                                    className="w-52 md:hidden"
                                  >
                                    {canPromoteToAdmin() &&
                                      member.role === "member" && (
                                        <DropdownMenuItem
                                          onClick={() =>
                                            handleRoleChange(member, "admin")
                                          }
                                          className="cursor-pointer py-3"
                                        >
                                          <ShieldCheck className="h-5 w-5 mr-3 text-green-600" />
                                          <span className="font-medium">
                                            Promote to Admin
                                          </span>
                                        </DropdownMenuItem>
                                      )}

                                    {canPromoteToAdmin() &&
                                      member.role === "admin" && (
                                        <DropdownMenuItem
                                          onClick={() =>
                                            handleRoleChange(member, "member")
                                          }
                                          className="cursor-pointer py-3"
                                        >
                                          <ShieldX className="h-5 w-5 mr-3 text-yellow-600" />
                                          <span className="font-medium">
                                            Demote to Member
                                          </span>
                                        </DropdownMenuItem>
                                      )}

                                    {canKickMember(member.role) &&
                                      member.role !== "owner" && (
                                        <DropdownMenuItem
                                          onClick={() =>
                                            handleKickMember(member)
                                          }
                                          className="cursor-pointer text-red-600 hover:text-red-700 hover:bg-red-50 py-3"
                                        >
                                          <UserMinus className="h-5 w-5 mr-3" />
                                          <span className="font-medium">
                                            Remove from Group
                                          </span>
                                        </DropdownMenuItem>
                                      )}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              )}

                              {/* Desktop: Original design with meatballs icon */}
                              {hasActions && (
                                <Card className="group relative overflow-hidden hover:shadow-2xl transition-all duration-300 border-2 border-gray-100 hover:border-transparent rounded-2xl hidden md:block">
                                  {/* Glowing hover effect */}
                                  <div className="absolute -inset-0.5 bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 rounded-2xl opacity-0 group-hover:opacity-100 blur transition duration-500"></div>

                                  <div className="relative bg-white p-5">
                                    <div className="flex items-center justify-between">
                                      <div className="flex items-center space-x-3 flex-1 min-w-0">
                                        <motion.div
                                          whileHover={{
                                            scale: 1.1,
                                            rotate: 360,
                                          }}
                                          transition={{
                                            type: "spring",
                                            stiffness: 200,
                                          }}
                                          className="relative flex-shrink-0"
                                        >
                                          <div className="absolute -inset-0.5 bg-gradient-to-r from-blue-400 to-purple-400 rounded-full blur opacity-0 group-hover:opacity-75 transition duration-500"></div>
                                          <Avatar className="relative h-14 w-14 border-2 border-white shadow-lg">
                                            {member.avatar_url ? (
                                              <AvatarImage
                                                src={member.avatar_url}
                                                alt={member.username}
                                              />
                                            ) : (
                                              <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-600 text-white text-lg font-bold">
                                                {member.username
                                                  .charAt(0)
                                                  .toUpperCase()}
                                              </AvatarFallback>
                                            )}
                                          </Avatar>
                                          {/* Badge "You" di pojok kanan atas avatar */}
                                          {member.id === userProfile?.id && (
                                            <Badge className="absolute -top-1 -right-1 bg-gradient-to-r from-blue-500 to-purple-600 text-white text-[8px] px-1.5 py-0.5 font-bold shadow-lg border-2 border-white">
                                              You
                                            </Badge>
                                          )}
                                        </motion.div>
                                        <div className="flex-1 min-w-0">
                                          {member.fullname && (
                                            <p className="text-base font-semibold text-gray-900 truncate">
                                              {member.fullname}
                                            </p>
                                          )}
                                          <p className="text-sm text-gray-500">
                                            @{member.username}
                                          </p>
                                        </div>
                                      </div>

                                      {/* Role Badge - Right Side */}
                                      <div className="flex items-center gap-2 flex-shrink-0">
                                        <Badge
                                          className={`${getRoleBadgeColor(
                                            member.role
                                          )} px-3 py-1 text-xs font-semibold flex items-center gap-1.5 cursor-default`}
                                        >
                                          <span className="[&>svg]:w-4 [&>svg]:h-4">
                                            {getRoleIcon(member.role)}
                                          </span>
                                          <span>{member.role}</span>
                                        </Badge>

                                        {/* Action Dropdown - Desktop with meatballs icon */}
                                        {hasActions && (
                                          <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                              <Button
                                                variant="ghost"
                                                size="sm"
                                                className="hover:bg-gray-100 rounded-lg"
                                              >
                                                <MoreVertical className="w-5 h-5 text-gray-600" />
                                              </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent
                                              align="end"
                                              className="w-52"
                                            >
                                              {canPromoteToAdmin() &&
                                                member.role === "member" && (
                                                  <DropdownMenuItem
                                                    onClick={() =>
                                                      handleRoleChange(
                                                        member,
                                                        "admin"
                                                      )
                                                    }
                                                    className="cursor-pointer py-3"
                                                  >
                                                    <ShieldCheck className="h-5 w-5 mr-3 text-green-600" />
                                                    <span className="font-medium">
                                                      Promote to Admin
                                                    </span>
                                                  </DropdownMenuItem>
                                                )}

                                              {canPromoteToAdmin() &&
                                                member.role === "admin" && (
                                                  <DropdownMenuItem
                                                    onClick={() =>
                                                      handleRoleChange(
                                                        member,
                                                        "member"
                                                      )
                                                    }
                                                    className="cursor-pointer py-3"
                                                  >
                                                    <ShieldX className="h-5 w-5 mr-3 text-yellow-600" />
                                                    <span className="font-medium">
                                                      Demote to Member
                                                    </span>
                                                  </DropdownMenuItem>
                                                )}

                                              {canKickMember(member.role) &&
                                                member.role !== "owner" && (
                                                  <DropdownMenuItem
                                                    onClick={() =>
                                                      handleKickMember(member)
                                                    }
                                                    className="cursor-pointer text-red-600 hover:text-red-700 hover:bg-red-50 py-3"
                                                  >
                                                    <UserMinus className="h-5 w-5 mr-3" />
                                                    <span className="font-medium">
                                                      Remove from Group
                                                    </span>
                                                  </DropdownMenuItem>
                                                )}
                                            </DropdownMenuContent>
                                          </DropdownMenu>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                </Card>
                              )}

                              {/* No actions card - same for mobile and desktop */}
                              {!hasActions && (
                                <Card className="group relative overflow-hidden hover:shadow-2xl transition-all duration-300 border-2 border-gray-100 hover:border-transparent rounded-2xl">
                                  {/* Glowing hover effect */}
                                  <div className="absolute -inset-0.5 bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 rounded-2xl opacity-0 group-hover:opacity-100 blur transition duration-500"></div>

                                  <div className="relative bg-white p-5">
                                    <div className="flex items-center justify-between">
                                      <div className="flex items-center space-x-3 flex-1 min-w-0">
                                        <motion.div
                                          whileHover={{
                                            scale: 1.1,
                                            rotate: 360,
                                          }}
                                          transition={{
                                            type: "spring",
                                            stiffness: 200,
                                          }}
                                          className="relative flex-shrink-0"
                                        >
                                          <div className="absolute -inset-0.5 bg-gradient-to-r from-blue-400 to-purple-400 rounded-full blur opacity-0 group-hover:opacity-75 transition duration-500"></div>
                                          <Avatar className="relative h-14 w-14 border-2 border-white shadow-lg">
                                            {member.avatar_url ? (
                                              <AvatarImage
                                                src={member.avatar_url}
                                                alt={member.username}
                                              />
                                            ) : (
                                              <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-600 text-white text-lg font-bold">
                                                {member.username
                                                  .charAt(0)
                                                  .toUpperCase()}
                                              </AvatarFallback>
                                            )}
                                          </Avatar>
                                          {/* Badge "You" di pojok kanan atas avatar */}
                                          {member.id === userProfile?.id && (
                                            <Badge className="absolute -top-1 -right-1 bg-gradient-to-r from-blue-500 to-purple-600 text-white text-[8px] px-1.5 py-0.5 font-bold shadow-lg border-2 border-white">
                                              You
                                            </Badge>
                                          )}
                                        </motion.div>
                                        <div className="flex-1 min-w-0">
                                          {member.fullname && (
                                            <p className="text-base font-semibold text-gray-900 truncate">
                                              {member.fullname}
                                            </p>
                                          )}
                                          <p className="text-sm text-gray-500">
                                            @{member.username}
                                          </p>
                                        </div>
                                      </div>

                                      {/* Role Badge - Right Side */}
                                      <div className="flex items-center gap-2 flex-shrink-0">
                                        <Badge
                                          className={`${getRoleBadgeColor(
                                            member.role
                                          )} px-2 py-0.5 md:px-3 md:py-1 text-[10px] md:text-xs font-semibold flex items-center gap-1 md:gap-1.5`}
                                        >
                                          <span className="[&>svg]:w-3 [&>svg]:h-3 md:[&>svg]:w-4 md:[&>svg]:h-4">
                                            {getRoleIcon(member.role)}
                                          </span>
                                          <span>{member.role}</span>
                                        </Badge>
                                      </div>
                                    </div>
                                  </div>
                                </Card>
                              )}
                            </motion.div>
                          );
                        })}
                      </div>
                    </motion.div>
                  </TabsContent>

                  {/* Premium Activities Tab */}
                  <TabsContent value="activities" className="px-2 py-4 md:p-8">
                    <motion.div
                      className="space-y-6"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.5 }}
                    >
                      <div className="space-y-4">
                        {activities.length > 0 ? (
                          activities.map((activity, index) => (
                            <motion.div
                              key={activity.id}
                              initial={{ opacity: 0, x: -20 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{
                                duration: 0.3,
                                delay: index * 0.05,
                              }}
                            >
                              <Card
                                className={`group relative overflow-hidden border-l-4 ${getActivityColor(
                                  activity.type
                                )} hover:shadow-xl transition-all duration-300 rounded-xl`}
                              >
                                {/* Glowing hover effect */}
                                <div className="absolute -inset-0.5 bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 rounded-xl opacity-0 group-hover:opacity-20 blur transition duration-500"></div>

                                <CardContent className="relative p-5">
                                  <div className="flex items-center space-x-4">
                                    {/* User Avatar */}
                                    <motion.div
                                      className="flex-shrink-0"
                                      whileHover={{ scale: 1.1 }}
                                      transition={{
                                        type: "spring",
                                        stiffness: 200,
                                      }}
                                    >
                                      <div className="relative">
                                        <div className="absolute -inset-1 bg-gradient-to-r from-blue-400 to-purple-400 rounded-full blur opacity-40"></div>
                                        <Avatar className="relative w-12 h-12 border-2 border-white shadow-lg">
                                          {activity.user.avatar_url ? (
                                            <AvatarImage
                                              src={activity.user.avatar_url}
                                              alt={activity.user.username}
                                            />
                                          ) : (
                                            <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-600 text-white font-bold">
                                              {activity.user.username
                                                .charAt(0)
                                                .toUpperCase()}
                                            </AvatarFallback>
                                          )}
                                        </Avatar>
                                      </div>
                                    </motion.div>

                                    {/* Activity Content */}
                                    <div className="flex-1 min-w-0">
                                      {/* Mobile Layout - Vertical */}
                                      <div className="md:hidden">
                                        {/* Activity Description */}
                                        <p className="text-sm text-gray-700 leading-relaxed mb-2">
                                          {activity.description}
                                        </p>
                                        {/* Timestamp - Pojok Kanan Bawah */}
                                        <div className="flex justify-end">
                                          <div className="flex items-center space-x-1 text-xs text-gray-500">
                                            <Clock className="w-3 h-3" />
                                            <span className="font-medium">
                                              {formatTimeAgo(
                                                activity.created_at
                                              )}
                                            </span>
                                          </div>
                                        </div>
                                      </div>

                                      {/* Desktop Layout - Horizontal */}
                                      <div className="hidden md:flex items-center justify-between gap-3">
                                        <div className="flex-1">
                                          {/* Activity Description */}
                                          <p className="text-sm text-gray-700 leading-relaxed">
                                            {activity.description}
                                          </p>
                                        </div>

                                        {/* Timestamp - Pojok Kanan */}
                                        <div className="flex items-center space-x-1 text-xs text-gray-500 flex-shrink-0">
                                          <Clock className="w-3 h-3" />
                                          <span className="font-medium">
                                            {formatTimeAgo(activity.created_at)}
                                          </span>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                </CardContent>
                              </Card>
                            </motion.div>
                          ))
                        ) : (
                          <motion.div
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="text-center py-20"
                          >
                            <Card className="border-2 border-dashed border-gray-200 rounded-2xl overflow-hidden">
                              <CardContent className="p-12">
                                <div className="relative inline-block mb-6">
                                  <motion.div
                                    className="absolute inset-0 bg-gradient-to-r from-gray-200 to-gray-300 rounded-full blur-xl opacity-50"
                                    animate={{ scale: [1, 1.2, 1] }}
                                    transition={{
                                      duration: 3,
                                      repeat: Infinity,
                                    }}
                                  />
                                  <div className="relative w-20 h-20 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full mx-auto flex items-center justify-center border-4 border-white shadow-lg">
                                    <Clock className="w-10 h-10 text-gray-400" />
                                  </div>
                                </div>
                                <h4 className="text-xl font-bold text-gray-700 mb-3">
                                  Belum Ada Aktivitas
                                </h4>
                                <p className="text-gray-500 text-base max-w-md mx-auto">
                                  Semua aktivitas grup akan ditampilkan di sini,
                                  seperti member bergabung, dikeluarkan,
                                  perubahan role, dan aktivitas lainnya
                                </p>
                              </CardContent>
                            </Card>
                          </motion.div>
                        )}
                      </div>

                      {/* Show More Button */}
                      {activities.length >= 15 && (
                        <div className="text-center pt-6">
                          <motion.div
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                          >
                            <Button className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white shadow-lg rounded-xl px-8 py-6 font-semibold">
                              <Archive className="w-5 h-5 mr-2" />
                              Lihat Lebih Banyak
                            </Button>
                          </motion.div>
                        </div>
                      )}
                    </motion.div>
                  </TabsContent>

                  {/* Premium Pending Requests Tab */}
                  {canManageMembers() && (
                    <TabsContent value="pending" className="px-2 py-4 md:p-8">
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.5 }}
                      >
                        <PendingMembersTab
                          groupId={groupId as string}
                          userRole={currentUserRole || ""}
                        />
                      </motion.div>
                    </TabsContent>
                  )}
                </Tabs>
              </Card>
            </div>
          </motion.div>
        </div>
      </main>

      {/* Add User Dialog - Enhanced UI Design */}
      <Dialog
        open={addUserDialogOpen}
        onOpenChange={(open) => {
          setAddUserDialogOpen(open);
          if (!open) {
            setUsernameToAdd("");
            setFoundUsers([]);
            setUserNotFound(false);
          }
        }}
      >
        <DialogContent className="sm:max-w-2xl max-h-[85vh] top-36 sm:top-[50%] overflow-y-auto bg-white shadow-2xl border-0 rounded-2xl">
          <DialogHeader className="sr-only">
            <DialogTitle>Add Member</DialogTitle>
            <DialogDescription>
              Search and invite users to join {group?.name}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6">
            {/* Add New Member Section - Enhanced */}
            <div className="space-y-4">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-xl flex items-center justify-center shadow-md">
                  <UserPlus className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">
                    Add New Member
                  </h3>
                </div>
              </div>

              <div className="space-y-4">
                <div className="relative group">
                  <Input
                    value={usernameToAdd}
                    onChange={(e) => {
                      setUsernameToAdd(e.target.value);
                      setUserNotFound(false);
                    }}
                    onKeyPress={handleSearchKeyPress}
                    placeholder="Enter username..."
                    disabled={searchingUser || sendingInvitation}
                    className="w-full pr-16 h-14 text-base border-2 border-gray-200 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/20 rounded-xl bg-gray-50/50 hover:bg-white transition-all duration-200 placeholder:text-gray-400"
                  />
                  <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                    <Button
                      onClick={searchUserByUsername}
                      disabled={
                        searchingUser ||
                        !usernameToAdd.trim() ||
                        sendingInvitation
                      }
                      size="sm"
                      className="bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 h-10 px-4 rounded-lg shadow-lg transition-all duration-200 transform hover:scale-105 disabled:hover:scale-100"
                    >
                      {searchingUser ? (
                        <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                      ) : (
                        <Search className="w-6 h-6" />
                      )}
                    </Button>
                  </div>
                </div>
                {foundUsers.length === 0 && !searchingUser && !userNotFound && (
                  <div className="flex flex-col items-center justify-center space-y-2 text-sm text-gray-500 p-4">
                    <UserSearch className="w-6 h-6 text-gray-400" />
                    <span className="text-center text-gray-600">
                      Cari user untuk di tambahkan ke group {group?.name}
                    </span>
                  </div>
                )}
                {userNotFound && !searchingUser && (
                  <div className="flex items-center space-x-2 text-sm text-red-600 bg-red-50 p-3 rounded-lg border border-red-200">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                    <span className="font-medium">
                      No users found matching "{usernameToAdd}". Please try a different search.
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Found Users List */}
            {foundUsers.length > 0 && (
              <div className="space-y-3">
                <div className="h-px bg-gray-200"></div>
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-gray-700">
                    Found {foundUsers.length} user{foundUsers.length > 1 ? 's' : ''}
                  </h4>
                </div>
                <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
                  {foundUsers.map((foundUser) => (
                    <div
                      key={foundUser.id}
                      className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-4 hover:shadow-md transition-all duration-200"
                    >
                      <div className="flex items-center space-x-3">
                        <div className="relative flex-shrink-0">
                          <Avatar className="h-12 w-12 border-2 border-blue-300 shadow-sm">
                            {foundUser.avatar_url ? (
                              <AvatarImage
                                src={foundUser.avatar_url}
                                alt={foundUser.username}
                              />
                            ) : (
                              <AvatarFallback className="bg-gradient-to-br from-blue-100 to-indigo-100 text-blue-700 font-bold text-base">
                                {foundUser.username.charAt(0).toUpperCase()}
                              </AvatarFallback>
                            )}
                          </Avatar>
                        </div>
                        <div className="flex-1 min-w-0">
                          {foundUser.fullname && (
                            <p className="text-gray-900 font-semibold text-base truncate">
                              {foundUser.fullname}
                            </p>
                          )}
                          <p className="text-gray-600 text-sm">
                            @{foundUser.username}
                          </p>
                        </div>
                        <Button
                          onClick={() => sendInvitationToUser(foundUser)}
                          disabled={sendingInvitation && sendingInvitationToUserId === foundUser.id}
                          className="bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white h-9 text-sm rounded-lg shadow-md hover:shadow-lg transition-all duration-200 flex-shrink-0"
                          size="sm"
                        >
                          {sendingInvitation && sendingInvitationToUserId === foundUser.id ? (
                            <>
                              <div className="animate-spin rounded-full h-3 w-3 border-2 border-white border-t-transparent mr-2" />
                              <span>Sending...</span>
                            </>
                          ) : (
                            <>
                              <Send className="w-3 h-3 mr-2" />
                              <span>Invite</span>
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Role Change Confirmation Dialog */}
      <AlertDialog
        open={roleChangeDialogOpen}
        onOpenChange={setRoleChangeDialogOpen}
      >
        <AlertDialogContent
          className={
            newRole === "admin"
              ? "sm:max-w-md bg-gradient-to-br from-white via-green-50/20 to-emerald-50/20 backdrop-blur-xl border-2 border-green-200/50 shadow-2xl rounded-3xl"
              : "sm:max-w-md bg-gradient-to-br from-white via-yellow-50/20 to-amber-50/20 backdrop-blur-xl border-2 border-yellow-200/50 shadow-2xl rounded-3xl"
          }
        >
          <AlertDialogHeader className="border-b-0">
            <AlertDialogTitle className="flex items-center gap-2 text-xl sm:text-2xl font-bold">
              <div className="relative flex-shrink-0">
                <div
                  className={
                    newRole === "admin"
                      ? "relative bg-gradient-to-br from-green-500 to-emerald-600 p-2 rounded-lg"
                      : "relative bg-gradient-to-br from-yellow-500 to-amber-600 p-2 rounded-lg"
                  }
                >
                  {newRole === "admin" ? (
                    <ShieldCheck className="h-5 w-5 sm:h-6 sm:w-6 text-white" />
                  ) : (
                    <ShieldX className="h-5 w-5 sm:h-6 sm:w-6 text-white" />
                  )}
                </div>
              </div>
              <span
                className={
                  newRole === "admin"
                    ? "bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent"
                    : "bg-gradient-to-r from-yellow-600 to-amber-600 bg-clip-text text-transparent"
                }
              >
                {newRole === "admin" ? "Promote to Admin" : "Demote to Member"}
              </span>
            </AlertDialogTitle>
            <AlertDialogDescription className="text-gray-700 text-sm sm:text-base mt-2 leading-relaxed">
              {newRole === "admin" ? (
                <>
                  Are you sure you want to promote{" "}
                  <span className="font-semibold text-green-600">
                    {selectedMemberForRole?.username}
                  </span>{" "}
                  to admin?
                </>
              ) : (
                <>
                  Are you sure you want to demote{" "}
                  <span className="font-semibold text-yellow-600">
                    {selectedMemberForRole?.username}
                  </span>{" "}
                  to member? They will lose admin privileges.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row justify-center items-center gap-2 -mt-10">
            <AlertDialogCancel
              disabled={changingRole}
              className="flex-1 m-0 sm:w-auto sm:order-1 bg-white hover:bg-gray-50 border-2 border-gray-300 rounded-xl shadow-md hover:shadow-lg transition-all duration-300 font-semibold px-4 py-2.5 h-11 flex items-center justify-center sm:px-6"
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={changeUserRole}
              disabled={changingRole}
              className={
                newRole === "admin"
                  ? "flex-1 sm:w-auto sm:order-2 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-xl font-semibold px-4 py-2.5 h-11 relative overflow-hidden group border-2 border-transparent sm:px-6 flex items-center justify-center"
                  : "flex-1 sm:w-auto sm:order-2 bg-gradient-to-r from-yellow-500 to-amber-600 hover:from-yellow-600 hover:to-amber-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-xl font-semibold px-4 py-2.5 h-11 relative overflow-hidden group border-2 border-transparent sm:px-6 flex items-center justify-center"
              }
            >
              <div className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/20 to-white/0 transform -skew-x-12 -translate-x-full group-hover:translate-x-full transition-transform duration-700"></div>
              {changingRole ? (
                <span className="relative z-10 flex items-center justify-center gap-2">
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                  {newRole === "admin" ? "Promoting..." : "Demoting..."}
                </span>
              ) : (
                <span className="relative z-10 flex items-center justify-center gap-2">
                  {newRole === "admin" ? (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      Promote
                    </>
                  ) : (
                    <>
                      <ShieldX className="w-4 h-4" />
                      Demote
                    </>
                  )}
                </span>
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Kick Member Confirmation Dialog */}
      <AlertDialog open={kickDialogOpen} onOpenChange={setKickDialogOpen}>
        <AlertDialogContent className="sm:max-w-md bg-gradient-to-br from-white via-red-50/20 to-orange-50/20 backdrop-blur-xl border-2 border-red-200/50 shadow-2xl rounded-3xl gap-0">
          <AlertDialogHeader className="border-b-0 mb-0 pb-0">
            <AlertDialogTitle className="flex items-center gap-2 text-xl sm:text-2xl font-bold">
              <div className="relative bg-gradient-to-br from-red-500 to-orange-600 p-2 rounded-lg">
                <UserMinus className="h-5 w-5 text-white" />
              </div>
              <span className="bg-gradient-to-r from-red-600 to-orange-600 bg-clip-text text-transparent">
                Remove Member
              </span>
            </AlertDialogTitle>
            <AlertDialogDescription className="text-gray-700 text-sm sm:text-base mt-2 leading-relaxed">
              Are you sure you want to remove{" "}
              <span className="font-semibold text-red-600">
                {selectedMemberForKick?.username}
              </span>{" "}
              from this group?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex flex-row-reverse gap-2 mt-4">
            <AlertDialogCancel
              disabled={kickingMember}
              className="w-full sm:w-auto order-2 sm:order-1 bg-white hover:bg-gray-50 border-2 border-gray-300 rounded-xl shadow-md hover:shadow-lg transition-all duration-300 font-semibold px-6 py-2.5 mt-0"
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={kickMember}
              disabled={kickingMember}
              className="w-full sm:w-auto order-1 sm:order-2 bg-gradient-to-r from-red-500 to-orange-600 hover:from-red-600 hover:to-orange-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-xl font-semibold px-6 py-2.5 relative overflow-hidden group"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/20 to-white/0 transform -skew-x-12 -translate-x-full group-hover:translate-x-full transition-transform duration-700"></div>
              {kickingMember ? (
                <span className="relative z-10 flex items-center justify-center gap-2">
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                  Removing...
                </span>
              ) : (
                <span className="relative z-10 flex items-center justify-center gap-2">
                  <UserMinus className="w-4 h-4" />
                  Remove
                </span>
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Leave Group Confirmation Dialog */}
      <AlertDialog open={leaveDialogOpen} onOpenChange={setLeaveDialogOpen}>
        <AlertDialogContent className="gap-0">
          <AlertDialogHeader className="border-b-0 mb-0 pb-0">
            <AlertDialogTitle className="flex items-center gap-2 text-red-600">
              <div className="relative bg-gradient-to-br from-red-500 to-orange-600 p-2 rounded-lg">
                <LogOut className="h-5 w-5 text-white" />
              </div>
              Leave Group
            </AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to leave "{group?.name}"?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex flex-row justify-end gap-2 mt-4">
            <AlertDialogCancel disabled={leavingGroup} className="mt-0">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={leaveGroup}
              disabled={leavingGroup}
              className="bg-red-600 hover:bg-red-700"
            >
              {leavingGroup ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2" />
                  Leaving...
                </>
              ) : (
                <>
                  <LogOut className="w-4 h-4 mr-2" />
                  Leave
                </>
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Group Settings Dialog */}
      {group && (
        <>
          {/* Debug log for GroupSettingsDialog props */}
          {console.log("🔧 [PARENT] GroupSettingsDialog props:", {
            settingsDialogOpen,
            groupId: group.id,
            groupName: group.name,
            readOnly: !canEditGroupSettings(),
            canEditGroupSettings: canEditGroupSettings(),
            currentUserRole,
          })}
          <GroupSettingsDialog
            open={settingsDialogOpen}
            onOpenChange={setSettingsDialogOpen}
            group={group}
            onGroupUpdate={handleGroupUpdate}
            onGroupDeleted={() => {
              console.log("🔄 [GROUP-DELETED] Redirecting to groups page...");
              // Set flag to prevent further fetching
              setIsRedirecting(true);
              // Close dialog first
              setSettingsDialogOpen(false);
              // Redirect to groups page after successful deletion
              router.push("/groups");
            }}
            readOnly={!canEditGroupSettings()}
            currentUserRole={currentUserRole}
          />
        </>
      )}
    </div>
  );
}

export default function GroupDetailPage({
  params,
}: {
  params: Promise<{ id: string; slug: string }>;
}) {
  return <GroupDetailPageContent params={params} />;
}

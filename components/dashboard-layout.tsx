"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/auth-context";
import { useBannedCheck } from "@/hooks/use-banned-check";
import { supabase } from "@/lib/supabase";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users,
  Clock,
  BarChart2,
  User,
  Menu,
  X,
  LogOut,
  Bell,
  Handshake,
  UserCheck,
  UserX,
  Trophy,
  Gamepad2,
  UserCog,
  Play,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
import { useToast } from "@/hooks/use-toast";
import { formatTimeAgo } from "@/lib/utils";
import { generateXID } from "@/lib/id-generator";

interface DashboardLayoutProps {
  children: React.ReactNode;
}

interface NavigationLink {
  title: string;
  href: string;
  icon: React.ReactNode;
}

// Schema adapter functions
const getUserGroups = async (userId: string) => {
  const { data, error } = await supabase.rpc("get_user_groups", {
    p_user_id: userId,
  });
  return { data, error };
};

// Helper function to get profile XID from auth UUID
const getProfileIdFromAuthId = async (
  authUserId: string
): Promise<string | null> => {
  const { data, error } = await supabase
    .from("profiles")
    .select("id")
    .eq("auth_user_id", authUserId)
    .single();

  if (error) {
    console.error("Error fetching profile ID:", error);
    return null;
  }

  return data?.id || null;
};

const getUserNotifications = async (userId: string, filterType?: string) => {
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("notifications")
    .eq("auth_user_id", userId)
    .single();

  if (error) return { data: null, error };

  const notifications = profile?.notifications || [];
  let filteredNotifications = notifications;
  if (filterType) {
    filteredNotifications = notifications.filter(
      (notif: any) => notif.type === filterType
    );
  }

  filteredNotifications.sort((a: any, b: any) => {
    // Backward compatibility: support both 'created' and 'created_at'
    const timeA = new Date(a.created ?? a.created_at).getTime();
    const timeB = new Date(b.created ?? b.created_at).getTime();
    return timeB - timeA;
  });

  return { data: filteredNotifications, error: null };
};

const markNotificationRead = async (userId: string, notificationId: string) => {
  const { data, error } = await supabase.rpc("mark_notification_read", {
    p_user_id: userId,
    p_notification_id: notificationId,
  });
  return { data, error };
};

const addGroupMember = async (
  groupId: string,
  profileId: string, // Profile XID, not auth UUID
  role: string = "member"
) => {
  try {
    // Get current members
    const { data: groupData, error: fetchError } = await supabase
      .from("groups")
      .select("members")
      .eq("id", groupId)
      .single();

    if (fetchError) {
      return { data: null, error: fetchError };
    }

    // Add new member with normalized structure (only user_id and role)
    const currentMembers = groupData?.members || [];
    const newMember = {
      user_id: profileId, // Use profile XID
      role: role,
    };

    const updatedMembers = [...currentMembers, newMember];

    // Update group
    const { data, error } = await supabase
      .from("groups")
      .update({ members: updatedMembers })
      .eq("id", groupId)
      .select()
      .single();

    return { data, error };
  } catch (err: any) {
    return { data: null, error: err };
  }
};

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const { user, signOut } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const { toast } = useToast();
  
  // Check if user is banned
  useBannedCheck();
  const [userProfile, setUserProfile] = useState<{
    id: string;
    username: string;
    avatar_url: string | null;
    role: string | null;
  } | null>(null);
  const [isNavOpen, setIsNavOpen] = useState(false);
  const [showLogoutDialog, setShowLogoutDialog] = useState(false);

  // Notification states
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [invitations, setInvitations] = useState<any[]>([]);
  const [loadingInvitations, setLoadingInvitations] = useState(false);

  // Quiz notification states
  const [quizInvitations, setQuizInvitations] = useState<any[]>([]);
  const [loadingQuizInvitations, setLoadingQuizInvitations] = useState(false);

  // Game invitation states
  const [gameInvitations, setGameInvitations] = useState<any[]>([]);
  const [loadingGameInvitations, setLoadingGameInvitations] = useState(false);

  // Navigation links (all links including admin-only)
  const allNavigationLinks: NavigationLink[] = [
    {
      title: "Dashboard",
      href: "/dashboard",
      icon: (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-5 w-5"
        >
          <rect x="3" y="3" width="7" height="7" />
          <rect x="14" y="3" width="7" height="7" />
          <rect x="14" y="14" width="7" height="7" />
          <rect x="3" y="14" width="7" height="7" />
        </svg>
      ),
    },
    {
      title: "Friends",
      href: "/dashboard/friends",
      icon: <Handshake className="h-5 w-5" />,
    },
    {
      title: "Group",
      href: "/groups",
      icon: (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-5 w-5"
        >
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      ),
    },
    {
      title: "Riwayat",
      href: "/dashboard/history",
      icon: <Clock className="h-5 w-5" />,
    },
    {
      title: "Evaluasi",
      href: "/dashboard/evaluation",
      icon: <BarChart2 className="h-5 w-5" />,
    },
    {
      title: "Laporan Saya",
      href: "/dashboard/reports",
      icon: (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-5 w-5"
        >
          <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
          <line x1="4" y1="22" x2="4" y2="15" />
        </svg>
      ),
    },
    {
      title: "Profile",
      href: "/dashboard/profile",
      icon: <User className="h-5 w-5" />,
    },
  ];

  // Admin-only links
  const adminLinks: NavigationLink[] = [
    {
      title: "Manage User",
      href: "/admin",
      icon: <UserCog className="h-5 w-5" />,
    },
  ];

  // Filter navigation links based on user role
  const navigationLinks =
    userProfile?.role === "admin"
      ? [...allNavigationLinks, ...adminLinks]
      : allNavigationLinks;

  // Fetch user profile
  useEffect(() => {
    const fetchUserProfile = async () => {
      if (!user) {
        setUserProfile(null);
        return;
      }

      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("id, username, avatar_url, role")
          .eq("auth_user_id", user.id)
          .single();

        if (error) {
          if (error.code === "PGRST116") {
            setUserProfile({
              id: "",
              username: "",
              avatar_url: null,
              role: null,
            });
          }
          return;
        }

        setUserProfile(data);
      } catch (error) {
        setUserProfile({ id: "", username: "", avatar_url: null, role: null });
      }
    };

    fetchUserProfile();
  }, [user]);

  // Fetch group invitations from user notifications JSONB
  const fetchInvitations = async () => {
    if (!user) return;

    try {
      setLoadingInvitations(true);

      // Get group invitations using schema adapter
      const { data: notifications, error } = await getUserNotifications(
        user.id,
        "group_invitation"
      );

      if (error) {
        console.error("Database error details:", error);
        throw error;
      }

      // Filter unread notifications
      const unreadInvitations = (notifications || []).filter(
        (notification: any) => {
          // Backward compatibility: support both 'read' and 'is_read'
          const isRead = notification.read ?? notification.is_read ?? false;
          return !isRead;
        }
      );

      // Transform to expected format
      const transformedInvitations = unreadInvitations.map(
        (notification: any) => {
          const invitationData = notification.data || {};

          return {
            id: notification.id,
            // Backward compatibility: support both 'created' and 'created_at'
            created_at: notification.created ?? notification.created_at,
            status: "pending", // All unread invitations are pending
            groups: {
              id: invitationData.group_id,
              name: invitationData.group_name,
              description: "",
              avatar_url: invitationData.group_avatar,
            },
            inviter: {
              id: invitationData.inviter_id,
              username: invitationData.inviter_username,
              fullname: invitationData.inviter_fullname,
              avatar_url: invitationData.inviter_avatar,
            },
          };
        }
      );

      setInvitations(transformedInvitations || []);
    } catch (error) {
      console.error("Error fetching invitations:", error);
      toast({
        title: "Error",
        description: "Failed to load invitations",
        variant: "destructive",
      });
    } finally {
      setLoadingInvitations(false);
    }
  };

  // Accept invitation
  const acceptInvitation = async (invitationId: string, groupId: string) => {
    try {
      // Check if user is already in maximum groups (5) by fetching all groups and filtering
      const { data: allGroups, error: membershipError } = await supabase
        .from("groups")
        .select("id, name, members");

      if (membershipError) {
        console.error("Error checking memberships:", membershipError);
        throw new Error("Failed to check your current group memberships");
      }

      // Filter groups where user is a member
      const userGroups =
        allGroups?.filter((group: any) => {
          const members = group.members || [];
          // Compare against auth UUID, not profile XID
          return members.some((m: any) => m.user_id === user!.id);
        }) || [];

      if (userGroups.length >= 5) {
        throw new Error("You can only join maximum 5 groups");
      }

      // Check if user is already in this specific group
      const isAlreadyMember = userGroups.some((g: any) => g.id === groupId);
      if (isAlreadyMember) {
        throw new Error("You are already a member of this group");
      }

      // Check if group is full (default max 50 members)
      const { data: targetGroup, error: groupError } = await supabase
        .from("groups")
        .select("members")
        .eq("id", groupId)
        .single();

      if (groupError) {
        console.error("Error fetching group info:", groupError);
        throw new Error("Failed to check group information");
      }

      const currentMemberCount = targetGroup.members
        ? targetGroup.members.length
        : 0;

      const maxMembers = 50; // Default max members

      if (currentMemberCount >= maxMembers) {
        throw new Error("Group is full");
      }

      // Get user profile data for adding to group
      const { data: userProfile, error: profileError } = await supabase
        .from("profiles")
        .select("id, username, fullname, avatar_url")
        .eq("auth_user_id", user!.id)
        .single();

      if (profileError || !userProfile) {
        throw new Error("Failed to get user profile data");
      }

      console.log("🎯 [ACCEPT-INVITATION] Adding member to group:", {
        groupId,
        authUserId: user!.id,
        profileId: userProfile.id,
        username: userProfile.username,
        fullname: userProfile.fullname,
        avatar: userProfile.avatar_url,
      });

      // Add user to group using profile XID (normalized structure)
      const { data: memberData, error: addError } = await addGroupMember(
        groupId,
        userProfile.id, // Use profile XID (not auth UUID)
        "member"
      );

      if (addError) {
        console.error("Error adding to group:", addError);
        throw new Error(
          "Failed to join group: " +
            (addError.message || addError.code || "Unknown error")
        );
      }

      console.log(
        "✅ [ACCEPT-INVITATION] Successfully added member:",
        memberData
      );

      // Mark invitation notification as read in profiles.notifications JSONB
      const { error: markReadError } = await supabase.rpc(
        "mark_notification_read",
        {
          p_user_id: user!.id,
          p_notification_id: invitationId,
        }
      );

      if (markReadError) {
        console.error("Error marking invitation as read:", markReadError);
        // Continue anyway - user is already added
      }

      toast({
        title: "Success!",
        description: "You have joined the group successfully",
      });

      // Update invitations state efficiently instead of full refresh
      setInvitations((prev) => prev.filter((inv) => inv.id !== invitationId));
    } catch (error: any) {
      // Error accepting invitation
      console.error("❌ [ACCEPT-INVITATION] Error:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to accept invitation",
        variant: "destructive",
      });
    }
  };

  // Reject invitation
  const rejectInvitation = async (invitationId: string) => {
    try {
      // Mark invitation notification as read in profiles.notifications JSONB
      const { error } = await supabase.rpc("mark_notification_read", {
        p_user_id: user!.id,
        p_notification_id: invitationId,
      });

      if (error) {
        console.error("Error marking invitation as read:", error);
        throw error;
      }

      // No need to remove join_request since direct invitations don't create join requests

      toast({
        title: "Invitation Rejected",
        description: "You have declined the group invitation",
      });

      // Update invitations state efficiently instead of full refresh
      setInvitations((prev) => prev.filter((inv) => inv.id !== invitationId));
    } catch (error: any) {
      console.error("Error rejecting invitation:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to reject invitation",
        variant: "destructive",
      });
    }
  };

  // Fetch quiz invitations from notifications (using new JSONB schema)
  const fetchQuizInvitations = async () => {
    if (!user) return;

    try {
      setLoadingQuizInvitations(true);

      // Get quiz invitations using schema adapter
      const { data: notifications, error } = await getUserNotifications(
        user.id,
        "group_quiz_invitation"
      );

      if (error) {
        throw error;
      }

      // Filter unread and non-expired notifications
      const now = new Date();
      const quizInvitations = (notifications || []).filter((notif: any) => {
        // Backward compatibility: support both 'read' and 'is_read'
        const isRead = notif.read ?? notif.is_read ?? false;

        // Filter out expired notifications (scheduled_deletion_at sudah lewat)
        if (notif.scheduled_deletion_at) {
          const deletionTime = new Date(notif.scheduled_deletion_at);
          if (deletionTime <= now) {
            return false; // Exclude expired
          }
        }

        // Backward compatibility: support both 'expires' and 'expires_at'
        const expires = notif.expires ?? notif.expires_at;
        return !isRead && (!expires || new Date(expires) > new Date());
      });

      // FALLBACK: Check actual game session status for notifications without game_status
      const quizNotificationsWithStatus = await Promise.all(
        quizInvitations.map(async (notif) => {
          // If already has game_status, keep it
          if (notif.data?.game_status) {
            return notif;
          }

          // Otherwise, fetch current session status
          const sessionId = notif.data?.session_id;
          if (sessionId) {
            const { data: session } = await supabase
              .from("game_sessions")
              .select("status, countdown_started_at, ended_at")
              .eq("id", sessionId)
              .single();

            if (session) {
              // Determine game_status from session data
              let gameStatus = "pending";
              if (
                session.status === "ended" ||
                session.status === "completed"
              ) {
                gameStatus = "ended";
              } else if (session.countdown_started_at) {
                gameStatus = "started";
              }

              // Update notification with inferred status
              return {
                ...notif,
                data: {
                  ...notif.data,
                  game_status: gameStatus,
                },
              };
            }
          }

          return notif;
        })
      );

      setQuizInvitations(quizNotificationsWithStatus);
    } catch (error) {
      console.error("Error fetching quiz invitations:", error);
      toast({
        title: "Error",
        description: "Failed to load quiz invitations",
        variant: "destructive",
      });
    } finally {
      setLoadingQuizInvitations(false);
    }
  };

  // Accept quiz invitation
  const acceptQuizInvitation = async (notification: any) => {
    try {
      if (!user || !userProfile) {
        toast({
          title: "Error",
          description: "User profile not found",
          variant: "destructive",
        });
        return;
      }

      const { pin } = notification.data;

      // Join game session first
      const { data: sessionData, error: sessionError } = await supabase
        .from("game_sessions")
        .select("id, status, quiz_id, allow_join_after_start, participants")
        .eq("game_pin", pin)
        .single();

      if (sessionError || !sessionData) {
        throw new Error("Game session not found");
      }

      // Check if joining is allowed based on game status and settings
      if (sessionData.status === "finished") {
        toast({
          title: "Error",
          description: "Game has already finished",
          variant: "destructive",
        });
        return;
      }

      if (
        sessionData.status === "active" &&
        !sessionData.allow_join_after_start
      ) {
        toast({
          title: "Error",
          description: "Game has already started",
          variant: "destructive",
        });
        return;
      }

      // Check if username already exists in participants JSONB
      const currentParticipants = sessionData.participants || [];
      const existingParticipant = currentParticipants.find(
        (p: any) =>
          p.nickname === userProfile.username || p.user_id === userProfile.id
      );

      let participantId: string;

      if (existingParticipant) {
        console.log("ℹ️ Player already in game, using existing participant");
        participantId = existingParticipant.id;
      } else {
        // Add player to game session participants JSONB
        participantId = generateXID();
        console.log("➕ Adding player to game:", {
          participantId,
          sessionId: sessionData.id,
          username: userProfile.username,
        });

        const newParticipant = {
          id: participantId,
          user_id: userProfile.id, // Use profile XID
          nickname: userProfile.username,
          score: 0,
          started: null, // Will be filled when game starts
          ended: null, // Will be filled when player submits or game ends
        };

        const updatedParticipants = [...currentParticipants, newParticipant];

        const { error: updateError } = await supabase
          .from("game_sessions")
          .update({
            participants: updatedParticipants,
          })
          .eq("id", sessionData.id);

        if (updateError) {
          console.error("❌ Failed to add player:", updateError);
          throw updateError;
        }

        console.log("✅ Player added successfully!");
      }

      // Mark notification as read
      await markNotificationRead(user.id, notification.id);

      // Update quiz invitations state
      setQuizInvitations((prev) =>
        prev.filter((inv: any) => inv.id !== notification.id)
      );

      const redirectUrl = `/play/${sessionData.id}?participant=${participantId}`;
      console.log("🎮 Redirecting to waiting room:", redirectUrl);

      toast({
        title: "Joined Game!",
        description: "Redirecting to waiting room...",
      });

      // Redirect to play page with participant ID
      router.push(redirectUrl);
    } catch (error: any) {
      console.error("Error accepting quiz invitation:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to join game",
        variant: "destructive",
      });
    }
  };

  // Reject quiz invitation
  const rejectQuizInvitation = async (notificationId: string) => {
    try {
      // Mark notification as read (rejected) using schema adapter
      const { error } = await markNotificationRead(user!.id, notificationId);

      if (error) {
        throw error;
      }

      toast({
        title: "Quiz Invitation Declined",
        description: "You have declined the quiz invitation",
      });

      // Update quiz invitations state
      setQuizInvitations((prev) =>
        prev.filter((inv: any) => inv.id !== notificationId)
      );
    } catch (error: any) {
      console.error("Error rejecting quiz invitation:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to decline quiz invitation",
        variant: "destructive",
      });
    }
  };

  // Fetch game invitations
  const fetchGameInvitations = async () => {
    if (!user) return;

    try {
      setLoadingGameInvitations(true);

      // Get game invitations using schema adapter
      const { data: notifications, error } = await getUserNotifications(
        user.id,
        "game_invitation"
      );

      if (error) {
        throw error;
      }

      // Filter unread and non-expired notifications
      const now = new Date();
      const gameInvites = (notifications || []).filter((notif: any) => {
        // Backward compatibility: support both 'read' and 'is_read'
        const isRead = notif.read ?? notif.is_read ?? false;

        // Filter out expired notifications (scheduled_deletion_at sudah lewat)
        if (notif.scheduled_deletion_at) {
          const deletionTime = new Date(notif.scheduled_deletion_at);
          if (deletionTime <= now) {
            return false; // Exclude expired
          }
        }

        // Backward compatibility: support both 'expires' and 'expires_at'
        const expires = notif.expires ?? notif.expires_at;
        return !isRead && (!expires || new Date(expires) > new Date());
      });

      // Debug: Log notification data to check game_status
      console.log(
        "🎮 Game Invitations:",
        gameInvites.map((n) => ({
          id: n.id,
          game_status: n.data?.game_status,
          session_id: n.data?.session_id,
          title: n.data?.title,
        }))
      );

      // FALLBACK: Check actual game session status for notifications without game_status
      const notificationsWithStatus = await Promise.all(
        gameInvites.map(async (notif) => {
          // If already has game_status, keep it
          if (notif.data?.game_status) {
            return notif;
          }

          // Otherwise, fetch current session status
          const sessionId = notif.data?.session_id;
          if (sessionId) {
            const { data: session } = await supabase
              .from("game_sessions")
              .select("status, countdown_started_at, ended_at")
              .eq("id", sessionId)
              .single();

            if (session) {
              // Determine game_status from session data
              let gameStatus = "pending";
              if (
                session.status === "ended" ||
                session.status === "completed"
              ) {
                gameStatus = "ended";
              } else if (session.countdown_started_at) {
                gameStatus = "started";
              }

              // Update notification with inferred status
              return {
                ...notif,
                data: {
                  ...notif.data,
                  game_status: gameStatus,
                },
              };
            }
          }

          return notif;
        })
      );

      setGameInvitations(notificationsWithStatus);
    } catch (error) {
      console.error("Error fetching game invitations:", error);
      toast({
        title: "Error",
        description: "Failed to load game invitations",
        variant: "destructive",
      });
    } finally {
      setLoadingGameInvitations(false);
    }
  };

  // Accept game invitation
  const acceptGameInvitation = async (notification: any) => {
    try {
      if (!user || !userProfile) {
        toast({
          title: "Error",
          description: "User profile not found",
          variant: "destructive",
        });
        return;
      }

      const { pin } = notification.data;

      // Join game session first
      const { data: sessionData, error: sessionError } = await supabase
        .from("game_sessions")
        .select("id, status, quiz_id, allow_join_after_start, participants")
        .eq("game_pin", pin)
        .single();

      if (sessionError || !sessionData) {
        throw new Error("Game session not found");
      }

      // Check if joining is allowed based on game status and settings
      if (sessionData.status === "finished") {
        toast({
          title: "Error",
          description: "Game has already finished",
          variant: "destructive",
        });
        return;
      }

      if (
        sessionData.status === "active" &&
        !sessionData.allow_join_after_start
      ) {
        toast({
          title: "Error",
          description: "Game has already started",
          variant: "destructive",
        });
        return;
      }

      // Check if username already exists in participants JSONB
      const currentParticipants = sessionData.participants || [];
      const existingParticipant = currentParticipants.find(
        (p: any) =>
          p.nickname === userProfile.username || p.user_id === userProfile.id
      );

      let participantId: string;

      if (existingParticipant) {
        console.log("ℹ️ Player already in game, using existing participant");
        participantId = existingParticipant.id;
      } else {
        // Add player to game session participants JSONB
        participantId = generateXID();
        console.log("➕ Adding player to game:", {
          participantId,
          sessionId: sessionData.id,
          username: userProfile.username,
        });

        const newParticipant = {
          id: participantId,
          user_id: userProfile.id, // Use profile XID
          nickname: userProfile.username,
          score: 0,
          started: null, // Will be filled when game starts
          ended: null, // Will be filled when player submits or game ends
        };

        const updatedParticipants = [...currentParticipants, newParticipant];

        const { error: updateError } = await supabase
          .from("game_sessions")
          .update({
            participants: updatedParticipants,
          })
          .eq("id", sessionData.id);

        if (updateError) {
          console.error("❌ Failed to add player:", updateError);
          throw updateError;
        }

        console.log("✅ Player added successfully!");
      }

      // Mark notification as read
      await markNotificationRead(user.id, notification.id);

      // Update game invitations state
      setGameInvitations((prev) =>
        prev.filter((inv: any) => inv.id !== notification.id)
      );

      const redirectUrl = `/play/${sessionData.id}?participant=${participantId}`;
      console.log("🎮 Redirecting to waiting room:", redirectUrl);

      toast({
        title: "Joined Game!",
        description: "Redirecting to waiting room...",
      });

      // Redirect to play page with participant ID
      router.push(redirectUrl);
    } catch (error: any) {
      console.error("Error accepting game invitation:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to join game",
        variant: "destructive",
      });
    }
  };

  // Reject game invitation
  const rejectGameInvitation = async (notificationId: string) => {
    try {
      // Mark notification as read (rejected)
      const { error } = await markNotificationRead(user!.id, notificationId);

      if (error) {
        throw error;
      }

      toast({
        title: "Game Invitation Declined",
        description: "You have declined the game invitation",
      });

      // Update game invitations state
      setGameInvitations((prev) =>
        prev.filter((inv: any) => inv.id !== notificationId)
      );
    } catch (error: any) {
      console.error("Error rejecting game invitation:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to decline game invitation",
        variant: "destructive",
      });
    }
  };

  // Effect to fetch invitations and setup realtime subscription
  useEffect(() => {
    if (user) {
      fetchInvitations();
      fetchQuizInvitations();
      fetchGameInvitations();

      // Setup realtime subscription for invitations
      const invitationChannel = supabase
        .channel("group_invitations_changes")
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "group_invitations",
            filter: `invitee_id=eq.${user.id}`,
          },
          (payload) => {
            console.log("Invitation change:", payload);
            fetchInvitations(); // Refresh invitations on any change
          }
        )
        .subscribe();

      // Setup realtime subscription for all notifications in profiles
      const notificationChannel = supabase
        .channel("all_notifications_changes")
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "profiles",
            filter: `auth_user_id=eq.${user.id}`,
          },
          (payload) => {
            console.log("Notification change:", payload);
            // Refresh all notification types
            fetchQuizInvitations();
            fetchGameInvitations();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(invitationChannel);
        supabase.removeChannel(notificationChannel);
      };
    }
  }, [user]);

  const displayName =
    userProfile?.username || user?.email?.split("@")[0] || "User";

  return (
    <div className="min-h-screen bg-white w-full">
      {/* Navbar */}
      <header className="border-b border-gray-100 bg-white/95 backdrop-blur-lg fixed top-0 left-0 right-0 z-50 w-full">
        <div className="px-3 py-2">
          <div className="flex items-center justify-between">
            {/* Logo */}
            <Link
              href="/"
              className="ml-0 md:ml-8 flex items-center h-9 md:h-10 w-auto"
            >
              <Image
                src="/images/gameforsmartlogo.png"
                alt="GameForSmart Logo"
                width={128}
                height={128}
                className="w-full h-full object-contain"
                priority
              />
            </Link>

            <div className="flex items-center space-x-2">
              {/* Notification Bell */}
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3, delay: 0.25 }}
                className="relative"
              >
                <Dialog
                  open={notificationOpen}
                  onOpenChange={setNotificationOpen}
                >
                  <DialogTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="relative text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-all duration-300"
                    >
                      <Bell className="h-5 w-5" />
                      {invitations.length +
                        quizInvitations.length +
                        gameInvitations.length >
                        0 && (
                        <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
                          {invitations.length +
                            quizInvitations.length +
                            gameInvitations.length}
                        </span>
                      )}
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-md py-4">
                    <DialogHeader className="pb-2">
                      <DialogTitle className="flex items-center gap-2">
                        <Bell className="h-5 w-5 text-blue-600" />
                        Notification
                      </DialogTitle>
                    </DialogHeader>

                    <div className="space-y-2 max-h-96 overflow-y-auto">
                      {loadingInvitations ||
                      loadingQuizInvitations ||
                      loadingGameInvitations ? (
                        <div className="flex justify-center py-2">
                          <div className="animate-spin rounded-full h-6 w-6 border-2 border-blue-500 border-t-transparent" />
                        </div>
                      ) : invitations.length === 0 &&
                        quizInvitations.length === 0 &&
                        gameInvitations.length === 0 ? (
                        <div className="text-center py-4 text-gray-500">
                          <Bell className="h-12 w-12 mx-auto mb-2 opacity-50 text-gray-400" />
                          <p>No pending notifications</p>
                        </div>
                      ) : (
                        <>
                          {/* Merge and sort all notifications by time */}
                          {[
                            ...gameInvitations.map((item: any) => ({
                              ...item,
                              notificationType: "game",
                            })),
                            ...quizInvitations.map((item: any) => ({
                              ...item,
                              notificationType: "quiz",
                            })),
                            ...invitations.map((item: any) => ({
                              ...item,
                              notificationType: "group",
                            })),
                          ]
                            .sort((a, b) => {
                              const timeA = new Date(
                                a.created ?? a.created_at
                              ).getTime();
                              const timeB = new Date(
                                b.created ?? b.created_at
                              ).getTime();
                              return timeB - timeA; // Sort by newest first
                            })
                            .map((notification: any) => {
                              if (notification.notificationType === "game") {
                                const gameInvitation = notification;
                                return (
                                  <div
                                    key={gameInvitation.id}
                                    className="border-2 border-green-200 rounded-lg p-3 space-y-2 bg-gradient-to-r from-green-50 to-blue-50"
                                  >
                                    <div className="flex items-start justify-between gap-3">
                                      <div className="flex items-start gap-3 flex-1">
                                        {/* Inviter Avatar */}
                                        <Avatar className="h-10 w-10 border-2 border-green-200">
                                          {gameInvitation.data
                                            .inviter_avatar ? (
                                            <AvatarImage
                                              src={
                                                gameInvitation.data
                                                  .inviter_avatar
                                              }
                                              alt={
                                                gameInvitation.data.inviter ||
                                                "User"
                                              }
                                            />
                                          ) : (
                                            <AvatarFallback className="bg-gradient-to-br from-green-500 to-blue-500 text-white font-semibold text-sm">
                                              {(
                                                gameInvitation.data.inviter ||
                                                "U"
                                              )
                                                .charAt(0)
                                                .toUpperCase()}
                                            </AvatarFallback>
                                          )}
                                        </Avatar>

                                        <div className="flex-1 min-w-0">
                                          <div className="flex items-center gap-2 mb-1">
                                            <p className="text-sm font-semibold text-gray-900">
                                              {gameInvitation.data.inviter}
                                            </p>
                                            {gameInvitation.data.game_status ===
                                              "started" && (
                                              <span className="px-2 py-0.5 bg-yellow-100 text-yellow-800 text-xs rounded-full font-medium">
                                                🎮 Game started
                                              </span>
                                            )}
                                            {(gameInvitation.data
                                              .game_status === "ended" ||
                                              gameInvitation.data
                                                .game_status ===
                                                "finished") && (
                                              <span className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded-full font-medium">
                                                ✅ Game finished
                                              </span>
                                            )}
                                            {/* Temporary debug badge - remove after testing */}
                                            {!gameInvitation.data
                                              .game_status && (
                                              <span className="px-2 py-0.5 bg-blue-100 text-blue-800 text-xs rounded-full font-medium">
                                                🔵 Pending
                                              </span>
                                            )}
                                          </div>
                                          <p className="text-sm text-gray-700">
                                            invited you to play quiz "
                                            {gameInvitation.data.title}"
                                          </p>
                                        </div>
                                      </div>

                                      {/* Time at top right */}
                                      <p className="text-xs text-gray-500 flex-shrink-0">
                                        {formatTimeAgo(
                                          gameInvitation.created ??
                                            gameInvitation.created_at
                                        )}
                                      </p>
                                    </div>

                                    <div className="flex gap-2">
                                      {/* Decline button on the left */}
                                      <Button
                                        onClick={() =>
                                          rejectGameInvitation(
                                            gameInvitation.id
                                          )
                                        }
                                        variant="outline"
                                        className="flex-1 border-red-200 text-red-600 hover:bg-red-50"
                                        size="sm"
                                      >
                                        <X className="h-4 w-4 mr-1" />
                                        Decline
                                      </Button>
                                      {/* Join Now button on the right */}
                                      <Button
                                        onClick={() =>
                                          acceptGameInvitation(gameInvitation)
                                        }
                                        disabled={
                                          gameInvitation.data.game_status ===
                                            "started" ||
                                          gameInvitation.data.game_status ===
                                            "ended" ||
                                          gameInvitation.data.game_status ===
                                            "finished"
                                        }
                                        className="flex-1 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 shadow-lg hover:shadow-xl transition-all duration-300 font-semibold text-white disabled:opacity-50 disabled:cursor-not-allowed disabled:from-gray-400 disabled:to-gray-500"
                                        size="sm"
                                      >
                                        <Play className="h-4 w-4 mr-1" />
                                        {gameInvitation.data.game_status ===
                                        "started"
                                          ? "Game Started"
                                          : "Join"}
                                      </Button>
                                    </div>
                                  </div>
                                );
                              } else if (
                                notification.notificationType === "quiz"
                              ) {
                                const quizInvitation = notification;
                                // Backward compatibility: support both old and new data structure
                                const inviterName =
                                  quizInvitation.data.inviter ||
                                  quizInvitation.data.inviter_name;
                                const inviterAvatar =
                                  quizInvitation.data.inviter_avatar;
                                const gameTitle =
                                  quizInvitation.data.title ||
                                  quizInvitation.data.game_title;
                                const groupName =
                                  quizInvitation.data.group_name;
                                const groupAvatar =
                                  quizInvitation.data.group_avatar;

                                return (
                                  <div
                                    key={quizInvitation.id}
                                    className="border-2 border-blue-200 rounded-lg p-3 space-y-2 bg-gradient-to-r from-blue-50 to-purple-50"
                                  >
                                    <div className="flex items-start justify-between gap-3">
                                      <div className="flex items-start gap-3 flex-1">
                                        {/* Group Avatar with Inviter Overlay */}
                                        <div className="relative">
                                          <Avatar className="h-10 w-10 border-2 border-blue-200">
                                            {groupAvatar ? (
                                              <AvatarImage
                                                src={groupAvatar}
                                                alt={groupName || "Group"}
                                              />
                                            ) : (
                                              <AvatarFallback className="bg-gradient-to-br from-purple-500 to-blue-500 text-white font-semibold text-sm">
                                                {(groupName || "G")
                                                  .charAt(0)
                                                  .toUpperCase()}
                                              </AvatarFallback>
                                            )}
                                          </Avatar>
                                        </div>

                                        <div className="flex-1 min-w-0">
                                          <div className="flex items-center justify-between gap-2 mb-1">
                                            <div className="flex items-center gap-2">
                                              <p className="text-sm font-semibold text-gray-900">
                                                Grup {groupName}
                                              </p>
                                              {/* Game Status Badge */}
                                              {quizInvitation.data
                                                .game_status === "started" && (
                                                <span className="px-2 py-0.5 bg-yellow-100 text-yellow-800 text-xs rounded-full font-medium">
                                                  Game started
                                                </span>
                                              )}
                                              {(quizInvitation.data
                                                .game_status === "ended" ||
                                                quizInvitation.data
                                                  .game_status ===
                                                  "finished") && (
                                                <span className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded-full font-medium">
                                                  Game finished
                                                </span>
                                              )}
                                              {/* Temporary debug badge - remove after testing */}
                                              {!quizInvitation.data
                                                .game_status && (
                                                <span className="px-2 py-0.5 bg-blue-100 text-blue-800 text-xs rounded-full font-medium">
                                                  Pending
                                                </span>
                                              )}
                                            </div>

                                            {/* Time at top right */}
                                            <p className="text-xs text-gray-500 flex-shrink-0">
                                              {formatTimeAgo(
                                                quizInvitation.created ??
                                                  quizInvitation.created_at
                                              )}
                                            </p>
                                          </div>

                                          <p className="text-sm text-gray-700">
                                            <span className="font-medium">
                                              {inviterName}
                                            </span>{" "}
                                            invited you to play quiz "
                                            {gameTitle}"
                                          </p>
                                        </div>
                                      </div>
                                    </div>

                                    <div className="flex gap-2">
                                      {/* Decline button on the left */}
                                      <Button
                                        onClick={() =>
                                          rejectQuizInvitation(
                                            quizInvitation.id
                                          )
                                        }
                                        variant="outline"
                                        className="flex-1 border-red-200 text-red-600 hover:bg-red-50"
                                        size="sm"
                                      >
                                        <X className="h-4 w-4 mr-1" />
                                        Decline
                                      </Button>
                                      {/* Join button on the right */}
                                      <Button
                                        onClick={() =>
                                          acceptQuizInvitation(quizInvitation)
                                        }
                                        disabled={
                                          quizInvitation.data.game_status ===
                                            "started" ||
                                          quizInvitation.data.game_status ===
                                            "ended" ||
                                          quizInvitation.data.game_status ===
                                            "finished"
                                        }
                                        className="flex-1 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:from-gray-400 disabled:to-gray-500"
                                        size="sm"
                                      >
                                        <Play className="h-4 w-4 mr-1" />

                                        {quizInvitation.data.game_status ===
                                        "started"
                                          ? "Game Started"
                                          : "Join"}
                                      </Button>
                                    </div>
                                  </div>
                                );
                              } else if (
                                notification.notificationType === "group"
                              ) {
                                const invitation = notification;
                                return (
                                  <div
                                    key={invitation.id}
                                    className="border-2 border-blue-200 rounded-lg p-3 space-y-2 bg-blue-50"
                                  >
                                    <div className="flex items-start justify-between gap-3">
                                      <div className="flex items-start gap-3 flex-1">
                                        {/* Group Avatar */}
                                        <Avatar className="h-10 w-10 border-2 border-blue-200">
                                          {invitation.groups?.avatar_url ? (
                                            <AvatarImage
                                              src={invitation.groups.avatar_url}
                                              alt={
                                                invitation.groups?.name ||
                                                "Group"
                                              }
                                            />
                                          ) : (
                                            <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-600 text-white font-semibold text-sm">
                                              {(invitation.groups?.name || "G")
                                                .charAt(0)
                                                .toUpperCase()}
                                            </AvatarFallback>
                                          )}
                                        </Avatar>

                                        <div className="flex-1 min-w-0">
                                          <div className="flex items-center justify-between gap-2 mb-1">
                                            <p className="text-sm font-medium text-gray-900">
                                              {invitation.inviter?.fullname ||
                                                invitation.inviter?.username}
                                            </p>
                                            {/* Time at top right */}
                                            <p className="text-xs text-gray-500 flex-shrink-0">
                                              {formatTimeAgo(
                                                invitation.created ??
                                                  invitation.created_at
                                              )}
                                            </p>
                                          </div>
                                          <p className="text-sm text-gray-600">
                                            invited you to join group "
                                            {invitation.groups?.name}"
                                          </p>
                                        </div>
                                      </div>
                                    </div>

                                    <div className="flex gap-2">
                                      {/* Decline button on the left */}
                                      <Button
                                        onClick={() =>
                                          rejectInvitation(invitation.id)
                                        }
                                        variant="outline"
                                        className="flex-1 border-red-200 text-red-600 hover:bg-red-50"
                                        size="sm"
                                      >
                                        <X className="h-4 w-4 mr-1" />
                                        Decline
                                      </Button>
                                      {/* Accept button on the right */}
                                      <Button
                                        onClick={() =>
                                          acceptInvitation(
                                            invitation.id,
                                            invitation.groups.id
                                          )
                                        }
                                        className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                                        size="sm"
                                      >
                                        <UserCheck className="h-4 w-4 mr-1" />
                                        Accept
                                      </Button>
                                    </div>
                                  </div>
                                );
                              }
                              return null;
                            })}
                        </>
                      )}
                    </div>
                  </DialogContent>
                </Dialog>
              </motion.div>

              {/* Profile Info (Desktop) */}
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3 }}
                className="hidden md:flex items-center space-x-2 bg-gradient-to-r from-blue-50 via-white to-purple-50 backdrop-blur-sm rounded-xl px-3 py-1 border border-gray-200 shadow-md"
              >
                <div className="h-9 w-9 rounded-full border-2 border-blue-300 shadow-md overflow-hidden flex items-center justify-center bg-gradient-to-br from-blue-50 to-purple-50">
                  {userProfile?.avatar_url ? (
                    <img
                      src={userProfile.avatar_url}
                      alt={displayName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className="w-5 h-5 text-blue-600" />
                  )}
                </div>
                <div className="text-sm">
                  <div className="font-semibold text-gray-900">
                    {displayName}
                  </div>
                </div>
              </motion.div>

              {/* Menu Button */}
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3, delay: 0.1 }}
              >
                <button
                  onClick={() => setIsNavOpen(true)}
                  aria-label="Open menu"
                  className="flex items-center justify-center text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-all duration-300 p-2 rounded-lg"
                >
                  <Menu className="h-5 w-5" />
                </button>
              </motion.div>
            </div>
          </div>
        </div>
      </header>

      {/* Sidebar Navigation (dari kanan) */}
      <AnimatePresence>
        {isNavOpen && (
          <>
            {/* Overlay */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-black"
              onClick={() => setIsNavOpen(false)}
            />

            {/* Side Navigation */}
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="fixed top-0 right-0 bottom-0 z-50 w-full sm:w-80 md:w-96 bg-white shadow-2xl border-l border-gray-200 overflow-y-auto"
            >
              {/* Profile Header */}
              <div className="px-6 py-6 border-b border-gray-100">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="h-12 w-12 rounded-full border-2 border-blue-300 shadow-md overflow-hidden flex items-center justify-center bg-gradient-to-br from-blue-50 to-purple-50">
                      {userProfile?.avatar_url ? (
                        <img
                          src={userProfile.avatar_url}
                          alt={displayName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-6 h-6 text-blue-600" />
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="font-semibold text-gray-900">
                        {displayName}
                      </div>
                      <div className="text-sm text-gray-500">{user?.email}</div>
                    </div>
                  </div>
                  <button
                    onClick={() => setIsNavOpen(false)}
                    aria-label="Close menu"
                    className="flex items-center justify-center text-gray-600 hover:bg-gray-100 hover:text-gray-900 p-2 rounded-lg transition-colors"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Navigation Links */}
              <div className="px-4 py-6 space-y-1">
                {navigationLinks.map((link, index) => {
                  const isActive = pathname === link.href;
                  return (
                    <motion.div
                      key={link.href}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.2, delay: index * 0.05 }}
                    >
                      <Link
                        href={link.href}
                        onClick={() => setIsNavOpen(false)}
                        className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${
                          isActive
                            ? "bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-md"
                            : "text-black hover:bg-gray-100"
                        }`}
                      >
                        <div className="flex-shrink-0">{link.icon}</div>
                        <div className="flex-1">
                          <div className="font-medium">{link.title}</div>
                        </div>
                      </Link>
                    </motion.div>
                  );
                })}

                {/* Logout Button */}
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{
                    duration: 0.2,
                    delay: (navigationLinks.length + 1) * 0.05,
                  }}
                >
                  <button
                    onClick={() => {
                      setIsNavOpen(false);
                      setShowLogoutDialog(true);
                    }}
                    className="flex items-center gap-3 px-4 py-3 rounded-lg text-red-600 hover:bg-red-50 transition-colors w-full"
                  >
                    <div className="flex-shrink-0">
                      <LogOut className="h-5 w-5" />
                    </div>
                    <div className="flex-1 text-left">
                      <div className="font-medium">Logout</div>
                    </div>
                  </button>
                </motion.div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="px-0 py-0 pt-16">{children}</main>

      {/* Logout Confirmation Dialog */}
      <AlertDialog open={showLogoutDialog} onOpenChange={setShowLogoutDialog}>
        <AlertDialogContent>
          <AlertDialogHeader className="border-b-0 mb-0 pb-0">
            <AlertDialogTitle className="flex items-center gap-2 text-red-600">
              <LogOut className="w-5 h-5" />
              Logout
            </AlertDialogTitle>
            <AlertDialogDescription>
              Apakah Anda yakin ingin keluar dari akun Anda?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="border-t-0 mt-0 pt-0 flex flex-row justify-end gap-2">
            <AlertDialogCancel className="mt-0">Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setShowLogoutDialog(false);
                signOut();
              }}
              className="bg-red-600 hover:bg-red-700"
            >
              Keluar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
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
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Toggle } from "@/components/ui/toggle";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/auth-context";
import { useToast } from "@/hooks/use-toast";
import {
  Settings,
  Edit3,
  Users,
  Shield,
  ShieldCheck,
  MessageSquare,
  UserPlus,
  Camera,
  Upload,
  Check,
  X,
  Clock,
  Eye,
  EyeOff,
  Trash2,
  AlertTriangle,
  Globe,
  Info,
} from "lucide-react";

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
  settings: {
    members_can_invite: boolean;
    admins_approval: boolean;
    is_public: boolean;
    max_members: string;
  };
}

interface PendingMember {
  id: string;
  user_id: string;
  requested_at: string;
  profiles: {
    username: string;
    avatar_url: string;
    fullname?: string;
  };
}

interface GroupSettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  group: Group;
  onGroupUpdate: (updatedGroup?: Group) => void;
  onGroupDeleted?: () => void;
  readOnly?: boolean;
  currentUserRole?: string;
}

export default function GroupSettingsDialog({
  open,
  onOpenChange,
  group,
  onGroupUpdate,
  onGroupDeleted,
  readOnly = false,
  currentUserRole = "",
}: GroupSettingsDialogProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const router = useRouter();

  // Form states
  const [groupName, setGroupName] = useState(group.name || "");
  const [groupDescription, setGroupDescription] = useState(
    group.description || ""
  );
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState(group.avatar_url);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState(group.cover_url || "");

  // Settings states
  const [settings, setSettings] = useState(
    group.settings || {
      members_can_invite: false,
      admins_approval: false,
      is_public: false,
      max_members: "50",
    }
  );

  // Pending members
  const [pendingMembers, setPendingMembers] = useState<PendingMember[]>([]);
  const [loadingPending, setLoadingPending] = useState(false);

  // Loading states
  const [updating, setUpdating] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  // Permission logic - use currentUserRole prop and readOnly to control edit permissions
  const isOwner = currentUserRole === "owner";
  const isAdmin = currentUserRole === "admin";
  const canEditInfo = !readOnly && (isOwner || isAdmin);

  // Debug logging
  console.log("🔧 [GroupSettingsDialog] Permission debug:", {
    currentUserRole,
    readOnly,
    isOwner,
    isAdmin,
    canEditInfo,
    userId: user?.id,
  });

  // Debug for delete button visibility
  console.log("🔍 [DELETE-BUTTON] Visibility debug:", {
    canEditInfo: canEditInfo,
    isOwner: isOwner,
    showDeleteButton: canEditInfo && isOwner,
    currentUserRole: currentUserRole,
  });

  // Reset states when group changes
  useEffect(() => {
    setGroupName(group.name || "");
    setGroupDescription(group.description || "");
    setAvatarPreview(group.avatar_url);
    setAvatarFile(null);
    setCoverPreview(group.cover_url || "");
    setCoverFile(null);
    setSettings(
      group.settings || {
        members_can_invite: false,
        admins_approval: false,
        is_public: false,
        max_members: "50",
      }
    );
    setPendingMembers([]);
  }, [
    group.id,
    group.name,
    group.description,
    group.avatar_url,
    group.cover_url,
    group.settings,
  ]);

  useEffect(() => {
    if (open && isOwner) {
      fetchPendingMembers();

      // Subscribe to pending members changes for real-time updates
      const pendingSubscription = supabase
        .channel(`pending_members_${group.id}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "group_pending_members",
            filter: `group_id=eq.${group.id}`,
          },
          (payload) => {
            console.log("Pending member change detected:", payload);
            fetchPendingMembers(); // Refresh pending members list
          }
        )
        .subscribe();

      return () => {
        pendingSubscription.unsubscribe();
      };
    }
  }, [open, isOwner, group.id]);

  // Reset form when dialog closes
  useEffect(() => {
    if (!open) {
      // Reset any temporary changes when dialog closes
      setAvatarFile(null);
      setCoverFile(null);
      setUpdating(false);
      setUploadingAvatar(false);
      setUploadingCover(false);
    }
  }, [open]);

  const fetchPendingMembers = async () => {
    try {
      setLoadingPending(true);

      // Get pending join requests from JSONB
      const { data, error } = await supabase
        .from("groups")
        .select("join_requests")
        .eq("id", group.id)
        .single();

      if (error) {
        console.error("Error fetching pending members:", error);
        setPendingMembers([]);
        return;
      }

      // Filter only pending requests
      const pendingRequests = (data?.join_requests || []).filter(
        (req: any) => req.status === "pending"
      );

      if (pendingRequests.length === 0) {
        setPendingMembers([]);
        return;
      }

      // Get user IDs to fetch profile data
      const userIds = pendingRequests.map((req: any) => req.user_id);

      // Fetch profile data for all pending request users
      const { data: profilesData, error: profilesError } = await supabase
        .from("profiles")
        .select("id, username, fullname, avatar_url")
        .in("id", userIds);

      if (profilesError) {
        console.error(
          "Error fetching profiles for pending members:",
          profilesError
        );
        // Still format requests without profile data
        const formattedPendingWithoutProfiles = pendingRequests.map(
          (req: any) => ({
            id: req.id,
            user_id: req.user_id,
            requested_at: req.requested_at,
            profiles: {
              username: "Unknown",
              fullname: "Unknown User",
              avatar_url: null,
            },
          })
        );
        setPendingMembers(formattedPendingWithoutProfiles);
        return;
      }

      // Format with profile data
      const formattedPending = pendingRequests.map((req: any) => {
        const profile = profilesData?.find((p) => p.id === req.user_id);
        return {
          id: req.id,
          user_id: req.user_id,
          requested_at: req.requested_at,
          profiles: {
            username: profile?.username || "Unknown",
            fullname: profile?.fullname || profile?.username || "Unknown User",
            avatar_url: profile?.avatar_url || null,
          },
        };
      });

      setPendingMembers(formattedPending);
    } catch (error: any) {
      console.error("Error fetching pending members:", error);
      // Set empty array as fallback
      setPendingMembers([]);
    } finally {
      setLoadingPending(false);
    }
  };

  const handleAvatarChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setAvatarFile(file);
      const previewUrl = URL.createObjectURL(file);
      setAvatarPreview(previewUrl);
    }
  };

  const handleCoverChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setCoverFile(file);
      const previewUrl = URL.createObjectURL(file);
      setCoverPreview(previewUrl);
    }
  };

  const uploadAvatar = async (): Promise<string | null> => {
    if (!avatarFile) return null;

    try {
      setUploadingAvatar(true);

      const fileExt = avatarFile.name.split(".").pop();
      const fileName = `group_${group.id}_${Date.now()}.${fileExt}`;
      const filePath = `groups/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("quiz_images")
        .upload(filePath, avatarFile);

      if (uploadError) throw uploadError;

      const {
        data: { publicUrl },
      } = supabase.storage.from("quiz_images").getPublicUrl(filePath);

      return publicUrl;
    } catch (error: any) {
      console.error("Error uploading avatar:", error);
      toast({
        title: "Error",
        description: "Failed to upload avatar",
        variant: "destructive",
      });
      return null;
    } finally {
      setUploadingAvatar(false);
    }
  };

  const uploadCover = async (): Promise<string | null> => {
    if (!coverFile) return null;

    try {
      setUploadingCover(true);

      const fileExt = coverFile.name.split(".").pop();
      const fileName = `group_cover_${group.id}_${Date.now()}.${fileExt}`;
      const filePath = `groups/covers/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("quiz_images")
        .upload(filePath, coverFile);

      if (uploadError) throw uploadError;

      const {
        data: { publicUrl },
      } = supabase.storage.from("quiz_images").getPublicUrl(filePath);

      return publicUrl;
    } catch (error: any) {
      console.error("Error uploading cover:", error);
      toast({
        title: "Error",
        description: "Failed to upload cover image",
        variant: "destructive",
      });
      return null;
    } finally {
      setUploadingCover(false);
    }
  };

  const handleUpdateGroupInfo = async () => {
    console.log("🔄 [UPDATE-GROUP-INFO] Starting update process...");
    console.log("🔍 [UPDATE-GROUP-INFO] Current permissions:", {
      canEditInfo,
      isOwner,
      isAdmin,
    });

    if (!canEditInfo) {
      console.error("❌ [UPDATE-GROUP-INFO] No permission to edit");
      toast({
        title: "Error",
        description: "You don't have permission to edit group info",
        variant: "destructive",
      });
      return;
    }

    try {
      setUpdating(true);
      console.log("🔄 [UPDATE-GROUP-INFO] Preparing update data...");

      let avatarUrl = group.avatar_url;
      if (avatarFile) {
        const uploadedUrl = await uploadAvatar();
        if (uploadedUrl) {
          avatarUrl = uploadedUrl;
        }
      }

      let coverUrl = group.cover_url || "";
      if (coverFile) {
        const uploadedCoverUrl = await uploadCover();
        if (uploadedCoverUrl) {
          coverUrl = uploadedCoverUrl;
        }
      }

      // Update group info in database
      const updateData: any = {
        name: groupName,
        description: groupDescription,
        avatar_url: avatarUrl,
      };

      // Only include cover_url if it's different from current
      if (coverUrl !== (group.cover_url || "")) {
        updateData.cover_url = coverUrl;
      }

      console.log("📝 [UPDATE-GROUP-INFO] Update data:", updateData);
      console.log("🎯 [UPDATE-GROUP-INFO] Target group ID:", group.id);

      const { error } = await supabase
        .from("groups")
        .update(updateData)
        .eq("id", group.id);

      if (error) {
        console.error("❌ [UPDATE-GROUP-INFO] Database error:", error);
        throw error;
      }

      console.log("✅ [UPDATE-GROUP-INFO] Database update successful");

      toast({
        title: "Success",
        description: "Group information updated successfully",
      });

      // Create updated group object to pass back
      const updatedGroup = {
        ...group,
        name: groupName,
        description: groupDescription,
        avatar_url: avatarUrl,
        cover_url: coverUrl,
      };
      onGroupUpdate(updatedGroup);

      // Close dialog after successful update
      onOpenChange(false);
    } catch (error: any) {
      console.error("Error updating group info:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to update group information",
        variant: "destructive",
      });
    } finally {
      setUpdating(false);
    }
  };

  const handleUpdateSettings = async () => {
    console.log("🔄 [UPDATE-SETTINGS] Starting settings update...");
    console.log("🔍 [UPDATE-SETTINGS] Current permissions:", {
      canEditInfo,
      isOwner,
      isAdmin,
    });
    console.log("📝 [UPDATE-SETTINGS] Settings data:", settings);

    if (!canEditInfo) {
      console.error("❌ [UPDATE-SETTINGS] No permission to edit");
      toast({
        title: "Error",
        description: "You don't have permission to update group settings",
        variant: "destructive",
      });
      return;
    }

    try {
      setUpdating(true);

      console.log("🎯 [UPDATE-SETTINGS] Target group ID:", group.id);

      // Update settings directly in the groups table
      const { error } = await supabase
        .from("groups")
        .update({ settings: settings })
        .eq("id", group.id);

      if (error) {
        console.error("❌ [UPDATE-SETTINGS] Database error:", error);
        throw error;
      }

      console.log("✅ [UPDATE-SETTINGS] Database update successful");

      toast({
        title: "Success",
        description: "Group settings updated successfully",
      });

      // Create updated group object with new settings
      const updatedGroup = {
        ...group,
        settings: settings,
      };
      onGroupUpdate(updatedGroup);

      // Close dialog after successful update
      onOpenChange(false);
    } catch (error: any) {
      console.error("Error updating settings:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to update group settings",
        variant: "destructive",
      });
    } finally {
      setUpdating(false);
    }
  };

  const handleApproveMember = async (pendingId: string, approve: boolean) => {
    try {
      // Get current group data
      const { data: groupData, error: groupError } = await supabase
        .from("groups")
        .select("members, join_requests")
        .eq("id", group.id)
        .single();

      if (groupError) {
        console.error("Error fetching group data:", groupError);
        throw groupError;
      }

      // Find the join request
      const joinRequests = groupData?.join_requests || [];
      const requestIndex = joinRequests.findIndex(
        (req: any) => req.id === pendingId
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

      if (approve) {
        // Add user to members JSONB (normalized structure)
        // Only store user_id and role
        // Username, fullname, avatar_url will be fetched from profiles table via JOIN
        const currentMembers = groupData?.members || [];
        const newMember = {
          user_id: joinRequest.user_id,
          role: "member",
        };

        const updatedMembers = [...currentMembers, newMember];

        // Update join request status (simplified structure)
        const updatedJoinRequests = [...joinRequests];
        updatedJoinRequests[requestIndex] = {
          ...joinRequest,
          status: "approved",
        };

        // Update group with new member and updated join request
        const { error: updateError } = await supabase
          .from("groups")
          .update({
            members: updatedMembers,
            join_requests: updatedJoinRequests,
          })
          .eq("id", group.id);

        if (updateError) {
          console.error("Error updating group:", updateError);
          throw updateError;
        }
      } else {
        // Just update join request status to rejected (simplified structure)
        const updatedJoinRequests = [...joinRequests];
        updatedJoinRequests[requestIndex] = {
          ...joinRequest,
          status: "rejected",
        };

        // Update group with updated join request
        const { error: updateError } = await supabase
          .from("groups")
          .update({ join_requests: updatedJoinRequests })
          .eq("id", group.id);

        if (updateError) {
          console.error("Error updating join request:", updateError);
          throw updateError;
        }
      }

      toast({
        title: "Success",
        description: approve
          ? "Member approved and added to group"
          : "Member request rejected",
      });

      // Refresh pending members list
      fetchPendingMembers();
      // Trigger group update to refresh member counts
      onGroupUpdate();
    } catch (error: any) {
      console.error("Error handling member approval:", error);

      // Provide more specific error messages
      let errorMessage = "Failed to process member request";
      if (error.message?.includes("permission")) {
        errorMessage = "You don't have permission to manage members";
      } else if (error.message?.includes("capacity")) {
        errorMessage = "Group has reached maximum capacity";
      } else if (error.message?.includes("not found")) {
        errorMessage = "Member request not found or already processed";
      } else if (error.message) {
        errorMessage = error.message;
      }

      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  const handleDeleteGroup = async () => {
    console.log("🗑️ [DELETE-GROUP] Starting delete process...");
    console.log("🔍 [DELETE-GROUP] Current permissions:", {
      isOwner,
      currentUserRole,
    });

    if (!isOwner) {
      console.error("❌ [DELETE-GROUP] Only owners can delete groups");
      toast({
        title: "Error",
        description: "Only group owners can delete the group",
        variant: "destructive",
      });
      return;
    }

    try {
      setDeleting(true);

      console.log("🔐 [DELETE-GROUP] Getting session...");
      // Get current session
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        throw new Error("No active session");
      }

      console.log("🎯 [DELETE-GROUP] Target group ID:", group.id);
      console.log(
        "🔗 [DELETE-GROUP] API endpoint:",
        `/api/groups/${group.id}/delete`
      );

      const response = await fetch(`/api/groups/${group.id}/delete`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      // Check if response is ok before parsing JSON
      if (!response.ok) {
        const errorText = await response.text();
        console.error("❌ [DELETE-GROUP] API error response:", errorText);

        let errorMessage = "Failed to delete group";
        try {
          const errorData = JSON.parse(errorText);
          errorMessage = errorData.error || errorMessage;
        } catch (e) {
          console.error("Failed to parse error response");
        }

        throw new Error(errorMessage);
      }

      const data = await response.json();
      console.log("📡 [DELETE-GROUP] API success response:", data);
      console.log("✅ [DELETE-GROUP] Group deleted successfully");

      // Show success message
      toast({
        title: "Success",
        description:
          data.message || `Group "${group.name}" has been permanently deleted`,
      });

      // Redirect immediately to groups page (force immediate navigation)
      console.log("🔀 [DELETE-GROUP] Redirecting to /groups immediately");
      window.location.href = "/groups";
    } catch (error: any) {
      console.error("❌ [DELETE-GROUP] Error:", error);
      setDeleting(false);
      toast({
        title: "Error",
        description: error.message || "Failed to delete group",
        variant: "destructive",
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-4xl max-h-[90vh] overflow-hidden bg-gradient-to-br from-white via-blue-50/20 to-purple-50/20 backdrop-blur-xl border-2 border-white/50 shadow-2xl rounded-3xl">
        <DialogHeader className="relative pb-2 border-b border-gray-200/50 z-0">
          <div className="absolute -top-20 -right-20 w-40 h-40 bg-gradient-to-br from-blue-400/20 to-purple-400/20 rounded-full blur-3xl pointer-events-none -z-10"></div>
          <div className="absolute -bottom-10 -left-10 w-32 h-32 bg-gradient-to-br from-pink-400/20 to-purple-400/20 rounded-full blur-2xl pointer-events-none -z-10"></div>

          <DialogTitle className="flex items-center gap-3 text-2xl font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent relative z-0 pr-10">
            <div className="relative">
              <div className="absolute -inset-1 bg-gradient-to-r from-blue-400 to-purple-400 rounded-lg blur opacity-75 pointer-events-none"></div>
              <div className="relative bg-gradient-to-br from-blue-500 to-purple-600 p-2 rounded-lg">
                <Settings className="h-5 w-5 text-white" />
              </div>
            </div>
            Group Settings
          </DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="info" className="w-full mt-1">
          <TabsList className="grid w-full grid-cols-2 h-auto bg-gradient-to-r from-gray-50/80 via-blue-50/50 to-purple-50/50 backdrop-blur-sm p-1.5 rounded-2xl border border-gray-200/50 shadow-md">
            <TabsTrigger
              value="info"
              className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:via-blue-600 data-[state=active]:to-indigo-600 data-[state=active]:text-white data-[state=active]:shadow-lg transition-all duration-300 font-semibold"
            >
              <Edit3 className="h-4 w-4 flex-shrink-0" />
              <span className="truncate">Info</span>
            </TabsTrigger>
            <TabsTrigger
              value="permissions"
              className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl data-[state=active]:bg-gradient-to-r data-[state=active]:from-purple-500 data-[state=active]:to-pink-600 data-[state=active]:text-white data-[state=active]:shadow-lg transition-all duration-300 font-semibold"
            >
              <Shield className="h-4 w-4 flex-shrink-0" />
              <span className="truncate">Permissions</span>
            </TabsTrigger>
          </TabsList>

          {/* Group Info Tab */}
          <TabsContent value="info" className="space-y-4 mt-3">
            {/* Photo Upload Section */}
            {canEditInfo && (
              <div className="space-y-3">
                <Label className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <Upload className="h-4 w-4 text-blue-600" />
                  Group Photos
                </Label>
                <div className="flex gap-4">
                  {/* Cover Image */}
                  <div className="flex-1 space-y-2">
                    <div className="text-xs font-medium text-gray-600">
                      Cover Image
                    </div>
                    <div className="relative group/cover">
                      <div className="w-full h-20 rounded-lg overflow-hidden border border-gray-200 shadow-sm hover:shadow-md transition-all duration-300">
                        {coverPreview ? (
                          <>
                            <img
                              src={coverPreview}
                              alt="Group cover preview"
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-black/20 opacity-0 group-hover/cover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
                              <div className="bg-white/90 backdrop-blur-sm px-2 py-1 rounded text-xs font-medium text-gray-700">
                                <Camera className="h-3 w-3 inline mr-1" />
                                Change
                              </div>
                            </div>
                          </>
                        ) : (
                          <div className="w-full h-full bg-gray-100 flex items-center justify-center text-gray-400">
                            <div className="flex flex-col items-center gap-1">
                              <Camera className="h-5 w-5 text-gray-400" />
                              <span className="text-xs font-medium text-gray-500">
                                Upload cover
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleCoverChange}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                        id="cover-upload"
                      />
                    </div>
                  </div>

                  {/* Avatar */}
                  <div className="flex-shrink-0 space-y-2">
                    <div className="text-xs font-medium text-gray-600">
                      Avatar
                    </div>
                    <div className="relative inline-block group/avatar">
                      <Avatar className="h-20 w-20 border-2 border-gray-200 shadow-sm">
                        <AvatarImage src={avatarPreview || undefined} />
                        <AvatarFallback className="text-lg bg-blue-500 text-white font-bold">
                          {(groupName || "G").charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      {canEditInfo && (
                        <div className="absolute -bottom-1 -right-1 bg-blue-500 text-white p-1.5 rounded-full shadow-md hover:shadow-lg transition-all duration-300 cursor-pointer">
                          <Camera className="h-3 w-3" />
                        </div>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarChange}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                        id="avatar-upload"
                        title="Upload group avatar"
                        aria-label="Upload group avatar"
                      />
                    </div>
                  </div>
                </div>
                <p className="text-xs text-gray-500">
                  Cover: 1200x400px recommended. Avatar: Square image
                  recommended. Max 5MB each.
                </p>
              </div>
            )}

            {/* Basic Info */}
            <div className="space-y-4">
              <div className="space-y-2">
                <Label
                  htmlFor="groupName"
                  className="text-sm font-semibold text-gray-700 flex items-center gap-2"
                >
                  <Edit3 className="h-4 w-4 text-blue-600" />
                  Group Name
                </Label>
                <Input
                  id="groupName"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  disabled={!canEditInfo}
                  maxLength={50}
                  className="border border-gray-300 focus:border-blue-500 rounded-lg shadow-sm focus:shadow-md transition-all duration-300"
                />
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-500">Maximum 50 characters</span>
                  <span
                    className={`font-medium ${
                      (groupName || "").length > 45
                        ? "text-red-500"
                        : "text-blue-600"
                    }`}
                  >
                    {(groupName || "").length}/50
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <Label
                  htmlFor="groupDescription"
                  className="text-sm font-semibold text-gray-700 flex items-center gap-2"
                >
                  <MessageSquare className="h-4 w-4 text-purple-600" />
                  Description
                </Label>
                <Textarea
                  id="groupDescription"
                  value={groupDescription}
                  onChange={(e) => setGroupDescription(e.target.value)}
                  disabled={!canEditInfo}
                  maxLength={200}
                  rows={2}
                  className="border border-gray-300 focus:border-purple-500 rounded-lg shadow-sm focus:shadow-md transition-all duration-300 resize-none"
                />
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-500">Maximum 200 characters</span>
                  <span
                    className={`font-medium ${
                      (groupDescription || "").length > 180
                        ? "text-red-500"
                        : "text-purple-600"
                    }`}
                  >
                    {(groupDescription || "").length}/200
                  </span>
                </div>
              </div>
            </div>

            {/* Action Button */}
            {canEditInfo && (
              <div className="pt-2 border-t border-gray-200">
                <Button
                  type="button"
                  onClick={handleUpdateGroupInfo}
                  disabled={updating || uploadingAvatar || uploadingCover}
                  className="w-full bg-blue-500 hover:bg-blue-600 text-white shadow-md hover:shadow-lg transition-all duration-300 rounded-lg py-2.5 font-medium"
                >
                  {uploadingAvatar ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2" />
                      Uploading Avatar...
                    </>
                  ) : uploadingCover ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2" />
                      Uploading Cover...
                    </>
                  ) : updating ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2" />
                      Updating...
                    </>
                  ) : (
                    <>
                      <Check className="h-4 w-4 mr-2" />
                      Update Group
                    </>
                  )}
                </Button>
              </div>
            )}
          </TabsContent>

          {/* Permissions Tab */}
          <TabsContent value="permissions" className="space-y-4 mt-3">
            <div className="space-y-4">
              {/* Members Can Invite */}
              <div className="flex items-center justify-between p-4 bg-white border border-gray-200 rounded-xl shadow-sm hover:shadow-md transition-all duration-300">
                <div className="flex-1">
                  <div className="font-semibold text-gray-800 flex items-center gap-2">
                    <UserPlus className="h-4 w-4 text-blue-600" />
                    Members can invite
                  </div>
                  <div className="text-sm text-gray-600 mt-1">
                    Allow members to invite new people to this group
                  </div>
                </div>
                <Toggle
                  checked={settings.members_can_invite}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      members_can_invite: e.target.checked,
                    })
                  }
                  disabled={!canEditInfo}
                  size="large"
                />
              </div>

              {/* Admins Approval */}
              <div className="flex items-center justify-between p-4 bg-white border border-gray-200 rounded-xl shadow-sm hover:shadow-md transition-all duration-300">
                <div className="flex-1">
                  <div className="font-semibold text-gray-800 flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-purple-600" />
                    Admin approval required
                  </div>
                  <div className="text-sm text-gray-600 mt-1">
                    Admins must approve anyone who wants to join this group
                  </div>
                </div>
                <Toggle
                  checked={settings.admins_approval}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      admins_approval: e.target.checked,
                    })
                  }
                  disabled={!canEditInfo}
                  size="large"
                />
              </div>

              {/* Public Group */}
              <div className="flex items-center justify-between p-4 bg-white border border-gray-200 rounded-xl shadow-sm hover:shadow-md transition-all duration-300">
                <div className="flex-1">
                  <div className="font-semibold text-gray-800 flex items-center gap-2">
                    <Globe className="h-4 w-4 text-green-600" />
                    Public group
                  </div>
                  <div className="text-sm text-gray-600 mt-1">
                    Anyone can find and join this group
                  </div>
                </div>
                <Toggle
                  checked={settings.is_public}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      is_public: e.target.checked,
                    })
                  }
                  disabled={!canEditInfo}
                  size="large"
                />
              </div>

              {/* Maximum Members */}
              <div className="flex items-center justify-between p-4 bg-white border border-gray-200 rounded-xl shadow-sm hover:shadow-md transition-all duration-300">
                <div className="flex-1">
                  <div className="font-semibold text-gray-800 flex items-center gap-2">
                    <Users className="h-4 w-4 text-orange-600" />
                    Maximum members
                  </div>
                  <div className="text-sm text-gray-600 mt-1">
                    Set the maximum number of members (10-100)
                  </div>
                </div>
                <select
                  value={settings.max_members}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      max_members: e.target.value,
                    })
                  }
                  disabled={!canEditInfo}
                  className="px-3 py-2 border border-gray-300 bg-white rounded-lg font-medium text-gray-700 shadow-sm hover:shadow-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-300 cursor-pointer"
                >
                  {Array.from({ length: 10 }, (_, i) => (i + 1) * 10).map(
                    (num) => (
                      <option key={num} value={num.toString()}>
                        {num} members
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>

            {/* Action Buttons - Outside ScrollArea for better visibility */}
            {canEditInfo && (
              <div className="px-4 pt-2 border-t border-gray-200/50">
                <div className="flex gap-3">
                  <Button
                    type="button"
                    onClick={handleUpdateSettings}
                    disabled={updating}
                    className="flex-1 bg-gradient-to-r from-purple-500 via-purple-600 to-pink-600 hover:from-purple-600 hover:via-purple-700 hover:to-pink-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-xl py-6 font-semibold text-base relative overflow-hidden group"
                  >
                    <div className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/20 to-white/0 transform -skew-x-12 -translate-x-full group-hover:translate-x-full transition-transform duration-700"></div>
                    <span className="relative z-10 flex items-center justify-center gap-2">
                      {updating ? (
                        <>
                          <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent" />
                          Updating...
                        </>
                      ) : (
                        <>
                          <Check className="h-5 w-5" />
                          Update Settings
                        </>
                      )}
                    </span>
                  </Button>
                  {isOwner && (
                    <Button
                      type="button"
                      onClick={() => setShowDeleteDialog(true)}
                      disabled={updating || deleting}
                      variant="destructive"
                      className="bg-gradient-to-r from-red-500 to-pink-600 hover:from-red-600 hover:to-pink-700 shadow-lg hover:shadow-xl transition-all duration-300 rounded-xl px-6 py-6 font-semibold relative overflow-hidden group"
                    >
                      <div className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/20 to-white/0 transform -skew-x-12 -translate-x-full group-hover:translate-x-full transition-transform duration-700"></div>
                      <span className="relative z-10 flex items-center gap-2">
                        {deleting ? (
                          <>
                            <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent" />
                            Deleting...
                          </>
                        ) : (
                          <>
                            <Trash2 className="h-5 w-5" />
                            Delete
                          </>
                        )}
                      </span>
                    </Button>
                  )}
                </div>
              </div>
            )}
          </TabsContent>
        </Tabs>

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
          <AlertDialogContent className="bg-gradient-to-br from-white via-red-50/20 to-pink-50/20 backdrop-blur-xl border-2 border-red-200/50 shadow-2xl rounded-3xl">
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-3 text-2xl font-bold">
                <div className="relative">
                  <div className="absolute -inset-1 bg-gradient-to-r from-red-400 to-pink-400 rounded-lg blur opacity-75"></div>
                  <div className="relative bg-gradient-to-br from-red-500 to-pink-600 p-2 rounded-lg">
                    <AlertTriangle className="h-6 w-6 text-white" />
                  </div>
                </div>
                <span className="bg-gradient-to-r from-red-600 to-pink-600 bg-clip-text text-transparent">
                  Delete Group
                </span>
              </AlertDialogTitle>
              <AlertDialogDescription className="text-gray-700 text-base mt-4">
                Are you absolutely sure you want to delete &quot;{group.name}
                &quot;? This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="space-y-3 px-6">
              <div className="text-sm text-gray-700">
                This will permanently:
              </div>
              <ul className="space-y-2.5">
                <li className="flex items-start gap-3 text-sm bg-red-50 p-3 rounded-xl border border-red-100">
                  <div className="bg-red-100 p-1.5 rounded-lg mt-0.5">
                    <Users className="h-4 w-4 text-red-600" />
                  </div>
                  <span className="text-gray-700 flex-1">
                    Remove all members from the group
                  </span>
                </li>
                <li className="flex items-start gap-3 text-sm bg-red-50 p-3 rounded-xl border border-red-100">
                  <div className="bg-red-100 p-1.5 rounded-lg mt-0.5">
                    <Settings className="h-4 w-4 text-red-600" />
                  </div>
                  <span className="text-gray-700 flex-1">
                    Delete all group settings and data
                  </span>
                </li>
                <li className="flex items-start gap-3 text-sm bg-red-50 p-3 rounded-xl border border-red-100">
                  <div className="bg-red-100 p-1.5 rounded-lg mt-0.5">
                    <Clock className="h-4 w-4 text-red-600" />
                  </div>
                  <span className="text-gray-700 flex-1">
                    Remove all pending join requests
                  </span>
                </li>
              </ul>
            </div>
            <AlertDialogFooter className="gap-3 mt-4">
              <AlertDialogCancel
                disabled={deleting}
                className="bg-white hover:bg-gray-50 border-2 border-gray-300 rounded-xl shadow-md hover:shadow-lg transition-all duration-300 font-semibold px-6"
              >
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDeleteGroup}
                className="bg-gradient-to-r from-red-500 to-pink-600 hover:from-red-600 hover:to-pink-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-xl font-semibold px-6 relative overflow-hidden group"
                disabled={deleting}
              >
                <div className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/20 to-white/0 transform -skew-x-12 -translate-x-full group-hover:translate-x-full transition-transform duration-700"></div>
                {deleting ? (
                  <span className="relative z-10 flex items-center gap-2">
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                    Deleting...
                  </span>
                ) : (
                  <span className="relative z-10 flex items-center gap-2">
                    <Trash2 className="h-4 w-4" />
                    Yes, Delete Group
                  </span>
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DialogContent>
    </Dialog>
  );
}

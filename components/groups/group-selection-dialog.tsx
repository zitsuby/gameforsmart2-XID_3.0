"use client";

import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  GamepadIcon,
  Users,
  Trophy,
  Send,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/lib/supabase";

interface UserGroup {
  id: string;
  name: string;
  description: string;
  avatar_url: string | null;
  member_count: number;
  member_role: string;
  settings: {
    members_can_invite: boolean;
    admins_approval: boolean;
    is_public: boolean;
    max_members: string;
  };
}

interface GroupSelectionDialogProps {
  isOpen: boolean;
  onClose: () => void;
  gameTitle: string;
  gamePin: string;
  sessionId?: string;
}

export function GroupSelectionDialog({
  isOpen,
  onClose,
  gameTitle,
  gamePin,
  sessionId,
}: GroupSelectionDialogProps) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [userGroups, setUserGroups] = useState<UserGroup[]>([]);
  const [selectedGroups, setSelectedGroups] = useState<string[]>([]);

  // Fetch user's groups
  const fetchUserGroups = async () => {
    if (!user) return;

    try {
      setLoading(true);

      // Get user's profile ID (XID) first
      const { data: userProfile, error: profileError } = await supabase
        .from("profiles")
        .select("id")
        .eq("auth_user_id", user.id)
        .single();

      if (profileError || !userProfile) {
        console.error("Error fetching user profile:", profileError);
        toast.error("Failed to load user profile");
        return;
      }

      const userProfileId = userProfile.id; // This is XID (TEXT)

      // Get all groups where user is a member from JSONB
      const { data: allGroups, error } = await supabase
        .from("groups")
        .select("id, name, description, avatar_url, members, settings");

      if (error) {
        throw error;
      }

      // Filter groups where user is owner, admin, or moderator (can invite)
      const adminGroups =
        (allGroups || [])
          .filter((group) => {
            const members = group.members || [];
            const userMember = members.find(
              (member: any) => member.user_id === userProfileId
            );
            return (
              userMember &&
              ["owner", "admin", "moderator"].includes(userMember.role)
            );
          })
          .map((group) => {
            const members = group.members || [];
            const userMember = members.find(
              (member: any) => member.user_id === userProfileId
            );
            return {
              id: group.id,
              name: group.name,
              description: group.description,
              avatar_url: group.avatar_url,
              member_count: members.length,
              member_role: userMember.role,
              settings: group.settings || {
                members_can_invite: false,
                admins_approval: true,
                is_public: false,
                max_members: "50",
              },
            };
          }) || [];

      setUserGroups(adminGroups);
    } catch (error) {
      console.error("Error fetching user groups:", error);
      toast.error("Failed to load group list");
    } finally {
      setLoading(false);
    }
  };

  // Handle group selection
  const handleGroupToggle = (groupId: string) => {
    setSelectedGroups((prev) =>
      prev.includes(groupId)
        ? prev.filter((id) => id !== groupId)
        : [...prev, groupId]
    );
  };

  // Send invitations to selected groups
  const sendInvitations = async () => {
    if (selectedGroups.length === 0) {
      toast.error("Choose at least one group to invite");
      return;
    }

    if (!user) {
      toast.error("User not found");
      return;
    }

    try {
      setSending(true);

      // Get auth token
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error("No authentication token");
      }

      const response = await fetch("/api/groups/invite", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          groupIds: selectedGroups,
          gameTitle,
          gamePin,
          sessionId,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
          `Server error: ${response.status} - ${
            errorText || response.statusText
          }`
        );
      }

      const result = await response.json();

      // Success
      toast.success(
        `Invitation has been sent to ${result.successCount} groups!`,
        {
          description: `Quiz invitation has been sent to group members`,
          duration: 5000,
        }
      );

      // Show errors if any
      if (result.errors && result.errors.length > 0) {
        setTimeout(() => {
          toast.warning(`Some invitations failed to send`, {
            description: result.errors.slice(0, 2).join(", "),
            duration: 7000,
          });
        }, 1000);
      }

      onClose();

      // Reset state
      setSelectedGroups([]);
    } catch (error) {
      console.error("Error sending invitations:", error);
      toast.error("Failed to send invitations", {
        description:
          error instanceof Error ? error.message : "An unknown error occurred",
      });
    } finally {
      setSending(false);
    }
  };

  // Load groups when dialog opens
  useEffect(() => {
    if (isOpen) {
      fetchUserGroups();
    }
  }, [isOpen, user]);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-hidden flex flex-col gap-0">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Invite Group
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-4">
          {/* Groups List */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">Choose Groups :</Label>

            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
                <span className="ml-2 text-gray-500">Loading groups...</span>
              </div>
            ) : userGroups.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <AlertCircle className="w-12 h-12 mx-auto mb-2 opacity-50" />
                <p>You don't have any groups that can be managed</p>
                <p className="text-xs mt-1">
                  Only admins and moderators can invite members
                </p>
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                <AnimatePresence>
                  {userGroups.map((group) => (
                    <motion.div
                      key={group.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className={`border rounded-lg p-3 transition-all duration-200 ${
                        selectedGroups.includes(group.id)
                          ? "border-purple-300 bg-purple-50"
                          : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          className="h-4 w-4 cursor-pointer"
                          checked={selectedGroups.includes(group.id)}
                          onChange={() => handleGroupToggle(group.id)}
                        />

                        <Avatar className="h-8 w-8">
                          {group.avatar_url ? (
                            <AvatarImage src={group.avatar_url} />
                          ) : (
                            <AvatarFallback className="bg-gradient-to-r from-blue-500 to-purple-500 text-white text-xs">
                              {group.name.charAt(0).toUpperCase()}
                            </AvatarFallback>
                          )}
                        </Avatar>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="font-medium text-sm text-gray-900 truncate">
                              {group.name}
                            </p>
                            <Badge variant="outline" className="text-xs">
                              {group.member_role}
                            </Badge>
                          </div>
                          {group.description && (
                            <p className="text-xs text-gray-500 truncate">
                              {group.description}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-1 text-xs text-gray-500">
                          <Users className="w-3 h-3" />
                          <span>{group.member_count}</span>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="flex-row justify-end gap-2 pt-4 border-t">
          <Button variant="outline" onClick={onClose} disabled={sending}>
            <X className="w-4 h-4 mr-2" />
            Cancel
          </Button>

          <Button
            onClick={sendInvitations}
            disabled={sending || selectedGroups.length === 0}
            className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
          >
            {sending ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Send className="w-4 h-4 mr-2" />
            )}
            {sending ? "Sending..." : `Send (${selectedGroups.length})`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

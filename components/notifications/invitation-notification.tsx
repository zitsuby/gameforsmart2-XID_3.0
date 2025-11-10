"use client";

import React, { useState } from "react";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";

interface InvitationNotificationProps {
  notification: {
    id: string;
    type: string;
    title: string;
    message: string;
    read: boolean;
    created_at: string;
    data?: {
      group_id?: string;
      group_name?: string;
      group_avatar?: string;
      invitation_id?: string;
      inviter_id?: string;
      inviter_username?: string;
      inviter_fullname?: string;
      inviter_avatar?: string;
    };
  };
  onInvitationHandled: (notificationId: string) => void;
}

export default function InvitationNotification({ 
  notification, 
  onInvitationHandled 
}: InvitationNotificationProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [processing, setProcessing] = useState(false);

  const handleAcceptInvitation = async () => {
    if (!user) return;

    const groupId = notification.data?.group_id;
    const groupName = notification.data?.group_name;
    const invitationId = notification.data?.invitation_id;

    if (!groupId || !invitationId) {
      toast({
        title: "Error",
        description: "Invalid invitation data",
        variant: "destructive",
      });
      return;
    }

    try {
      setProcessing(true);

      // Get user profile ID
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("id")
        .eq("auth_user_id", user.id)
        .single();

      if (profileError || !profileData) {
        toast({
          title: "Error",
          description: "Could not find your profile",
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
        toast({
          title: "Error",
          description: "Group not found",
          variant: "destructive",
        });
        return;
      }

      // Check if user is already a member
      const existingMember = (groupData?.members || []).find(
        (member: any) => member.user_id === profileData.id
      );

      if (existingMember) {
        toast({
          title: "Already a Member",
          description: "You are already a member of this group",
        });
        onInvitationHandled(notification.id);
        return;
      }

      // Add user to members JSONB (normalized structure)
      // Only store user_id and role
      // Username, fullname, avatar_url will be fetched from profiles table via JOIN
      const newMember = {
        user_id: profileData.id,
        role: "member",
      };

      const updatedMembers = [...(groupData?.members || []), newMember];

      // Update join request status
      const updatedJoinRequests = (groupData?.join_requests || []).map(
        (req: any) =>
          req.id === invitationId
            ? {
                ...req,
                status: "approved",
                processed_at: new Date().toISOString(),
                processed_by: profileData.id,
              }
            : req
      );

      // Update group
      const { error: updateError } = await supabase
        .from("groups")
        .update({
          members: updatedMembers,
          join_requests: updatedJoinRequests,
        })
        .eq("id", groupId);

      if (updateError) {
        console.error("Error joining group:", updateError);
        toast({
          title: "Error",
          description: "Failed to join group",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Success",
        description: `You've successfully joined ${groupName || "the group"}!`,
      });

      onInvitationHandled(notification.id);
    } catch (error) {
      console.error("Error accepting invitation:", error);
      toast({
        title: "Error",
        description: "An unexpected error occurred",
        variant: "destructive",
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleDeclineInvitation = async () => {
    if (!user) return;

    const groupId = notification.data?.group_id;
    const groupName = notification.data?.group_name;
    const invitationId = notification.data?.invitation_id;

    if (!groupId || !invitationId) {
      toast({
        title: "Error",
        description: "Invalid invitation data",
        variant: "destructive",
      });
      return;
    }

    try {
      setProcessing(true);

      // Get current group data
      const { data: groupData, error: groupError } = await supabase
        .from("groups")
        .select("join_requests")
        .eq("id", groupId)
        .single();

      if (groupError) {
        toast({
          title: "Error",
          description: "Group not found",
          variant: "destructive",
        });
        return;
      }

      // Remove invitation from join_requests
      const updatedJoinRequests = (groupData?.join_requests || []).filter(
        (req: any) => req.id !== invitationId
      );

      // Update group
      const { error: updateError } = await supabase
        .from("groups")
        .update({ join_requests: updatedJoinRequests })
        .eq("id", groupId);

      if (updateError) {
        console.error("Error declining invitation:", updateError);
        toast({
          title: "Error",
          description: "Failed to decline invitation",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Invitation Declined",
        description: `You've declined the invitation to join ${groupName || "the group"}`,
      });

      onInvitationHandled(notification.id);
    } catch (error) {
      console.error("Error declining invitation:", error);
      toast({
        title: "Error",
        description: "An unexpected error occurred",
        variant: "destructive",
      });
    } finally {
      setProcessing(false);
    }
  };

  if (notification.type !== "group_invitation") {
    return null;
  }

  // Get group and inviter info from notification data
  const inviterFullname = notification.data?.inviter_fullname;
  const inviterUsername = notification.data?.inviter_username;
  const inviterName = inviterFullname || inviterUsername || "Someone";
  const groupName = notification.data?.group_name;
  const groupAvatar = notification.data?.group_avatar;

  // Format time ago
  const formatTimeAgo = (dateString: string) => {
    const now = new Date();
    const date = new Date(dateString);
    const diffInMs = now.getTime() - date.getTime();
    const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
    
    if (diffInMinutes < 1) return "Just now";
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    const diffInHours = Math.floor(diffInMinutes / 60);
    if (diffInHours < 24) return `${diffInHours}h ago`;
    const diffInDays = Math.floor(diffInHours / 24);
    if (diffInDays < 7) return `${diffInDays}d ago`;
    
    return date.toLocaleDateString();
  };

  return (
    <Card className="border-l-4 border-l-blue-400 bg-blue-50 hover:shadow-md transition-all duration-200">
      <CardContent className="p-4">
        <div className="flex items-start space-x-3">
          {/* Group Avatar - from groups.avatar_url */}
          <div className="flex-shrink-0 mt-1">
            <Avatar className="h-10 w-10 border-2 border-blue-200">
              {groupAvatar ? (
                <AvatarImage 
                  src={groupAvatar} 
                  alt={groupName || "Group"} 
                />
              ) : (
                <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-600 text-white font-semibold">
                  {(groupName || "G").charAt(0).toUpperCase()}
                </AvatarFallback>
              )}
            </Avatar>
          </div>

          {/* Notification Content */}
          <div className="flex-1 min-w-0">
            <div className="mb-2">
              <p className="text-sm text-gray-700">
                <span className="font-semibold text-gray-900">
                  {inviterName}
                </span>
                {" "}invited you to join{" "}
                <span className="font-semibold text-gray-900">
                  "{groupName || "a group"}"
                </span>
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {formatTimeAgo(notification.created_at)}
              </p>
            </div>
            
            {/* Action Buttons */}
            <div className="flex items-center space-x-2">
              <Button
                size="sm"
                onClick={handleAcceptInvitation}
                disabled={processing}
                className="bg-green-600 hover:bg-green-700 text-white"
              >
                {processing ? (
                  <div className="animate-spin rounded-full h-3 w-3 border-2 border-white border-t-transparent mr-1" />
                ) : (
                  <Check className="w-3 h-3 mr-1" />
                )}
                Accept
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handleDeclineInvitation}
                disabled={processing}
                className="border-red-300 text-red-600 hover:bg-red-50"
              >
                {processing ? (
                  <div className="animate-spin rounded-full h-3 w-3 border-2 border-red-600 border-t-transparent mr-1" />
                ) : (
                  <X className="w-3 h-3 mr-1" />
                )}
                Decline
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

"use client";

import React, { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { UserCheck, UserX, Clock, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { formatDate } from "@/lib/utils";

interface PendingMember {
  id: string;
  user_id: string;
  invite_code_used: string;
  status: string;
  requested_at: string;
  profiles: {
    id: string;
    username: string;
    fullname?: string;
    avatar_url?: string;
  };
}

interface PendingMembersTabProps {
  groupId: string;
  userRole: string;
}

export default function PendingMembersTab({
  groupId,
  userRole,
}: PendingMembersTabProps) {
  const { toast } = useToast();
  const [pendingMembers, setPendingMembers] = useState<PendingMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);

  useEffect(() => {
    fetchPendingMembers();

    // Setup real-time subscription for join_requests changes
    const channel = supabase
      .channel(`group-join-requests-${groupId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "groups",
          filter: `id=eq.${groupId}`,
        },
        (payload) => {
          console.log("Group updated, refreshing pending members...", payload);
          // Refetch pending members when group is updated
          fetchPendingMembers();
        }
      )
      .subscribe();

    // Cleanup subscription on unmount
    return () => {
      supabase.removeChannel(channel);
    };
  }, [groupId]);

  const fetchPendingMembers = async () => {
    try {
      setLoading(true);

      // Get join_requests from group JSONB
      const { data: groupData, error: groupError } = await supabase
        .from("groups")
        .select("join_requests")
        .eq("id", groupId)
        .single();

      if (groupError) {
        throw new Error(groupError.message || "Failed to fetch join requests");
      }

      // Filter only pending requests
      const joinRequests = groupData?.join_requests || [];
      const pendingRequests = joinRequests.filter(
        (req: any) => req.status === "pending"
      );

      // Get user IDs that don't have user data (old requests)
      const userIdsToFetch = pendingRequests
        .filter((req: any) => !req.user)
        .map((req: any) => req.user_id);

      // Fetch missing user profiles if any
      let userProfiles: any = {};
      if (userIdsToFetch.length > 0) {
        const { data: profiles, error: profilesError } = await supabase
          .from("profiles")
          .select("id, username, fullname, avatar_url")
          .in("id", userIdsToFetch);

        if (!profilesError && profiles) {
          userProfiles = profiles.reduce((acc: any, profile: any) => {
            acc[profile.id] = profile;
            return acc;
          }, {});
        }
      }

      // Transform to expected format with complete user data
      const formattedRequests = pendingRequests.map((req: any) => {
        // Use embedded user data if available, otherwise fetch from profiles
        const userData = req.user || userProfiles[req.user_id] || {};

        return {
          id: req.id,
          user_id: req.user_id,
          invite_code_used: req.invite_code_used || "",
          status: req.status,
          requested_at: req.requested_at || req.created_at,
          profiles: {
            id: req.user_id,
            username: userData.username || "Unknown User",
            fullname: userData.fullname || userData.username || "Unknown User",
            avatar_url: userData.avatar_url,
          },
        };
      });

      setPendingMembers(formattedRequests);
    } catch (error) {
      console.error("Error fetching pending members:", error);
      toast({
        title: "Error",
        description:
          error instanceof Error
            ? error.message
            : "Failed to load pending members",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAction = async (
    pendingMemberId: string,
    action: "approve" | "reject"
  ) => {
    try {
      setProcessingId(pendingMemberId);

      // Get current group data
      const { data: groupData, error: fetchError } = await supabase
        .from("groups")
        .select("join_requests, members, settings")
        .eq("id", groupId)
        .single();

      if (fetchError || !groupData) {
        throw new Error("Failed to fetch group data");
      }

      const joinRequests = groupData.join_requests || [];
      const requestIndex = joinRequests.findIndex(
        (req: any) => req.id === pendingMemberId
      );

      if (requestIndex === -1) {
        throw new Error("Request not found");
      }

      const request = joinRequests[requestIndex];

      if (action === "approve") {
        // Check if group is full
        const currentMembers = groupData.members || [];
        const maxMembers = parseInt(groupData.settings?.max_members || "50");

        if (currentMembers.length >= maxMembers) {
          throw new Error("Group is full");
        }

        // Add user to members (normalized structure)
        // Only store user_id and role
        // Username, fullname, avatar_url will be fetched from profiles table via JOIN
        const newMember = {
          user_id: request.user_id,
          role: "member",
        };

        const updatedMembers = [...currentMembers, newMember];

        // Remove request from join_requests
        const updatedRequests = joinRequests.filter(
          (req: any) => req.id !== pendingMemberId
        );

        // Update group
        const { error: updateError } = await supabase
          .from("groups")
          .update({
            members: updatedMembers,
            join_requests: updatedRequests,
          })
          .eq("id", groupId);

        if (updateError) {
          throw new Error(updateError.message || "Failed to approve member");
        }

        toast({
          title: "Success",
          description: "Member approved successfully",
        });
      } else {
        // Reject: just remove from join_requests
        const updatedRequests = joinRequests.filter(
          (req: any) => req.id !== pendingMemberId
        );

        const { error: updateError } = await supabase
          .from("groups")
          .update({ join_requests: updatedRequests })
          .eq("id", groupId);

        if (updateError) {
          throw new Error(updateError.message || "Failed to reject member");
        }

        toast({
          title: "Success",
          description: "Member rejected successfully",
        });
      }

      // Refresh pending members list
      await fetchPendingMembers();
    } catch (error) {
      console.error(`Error ${action}ing member:`, error);
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : `Failed to ${action} member`,
        variant: "destructive",
      });
    } finally {
      setProcessingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8 md:py-12">
        <Loader2 className="w-6 h-6 md:w-8 md:h-8 animate-spin text-blue-500" />
      </div>
    );
  }

  if (pendingMembers.length === 0) {
    return (
      <div className="text-center py-8 md:py-12">
        <Clock className="w-12 h-12 md:w-16 md:h-16 mx-auto text-gray-300 mb-3 md:mb-4" />
        <h3 className="text-base md:text-lg font-semibold text-gray-700 mb-2">
          No Pending Requests
        </h3>
        <p className="text-sm md:text-base text-gray-500 px-4">
          There are no pending join requests at the moment
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3 md:space-y-4">
      {pendingMembers.map((member) => (
        <Card key={member.id} className="hover:shadow-md transition-shadow">
          <CardContent className="p-3 md:p-4">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div className="flex items-center gap-3 md:gap-4 flex-1">
                <Avatar className="w-10 h-10 md:w-12 md:h-12 flex-shrink-0">
                  <AvatarImage
                    src={member.profiles.avatar_url || ""}
                    alt={member.profiles.username}
                  />
                  <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-500 text-white text-sm md:text-base">
                    {member.profiles.username?.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>

                <div className="flex-1 min-w-0">
                  {member.profiles.fullname && (
                    <p className="text-sm md:text-base font-semibold text-gray-900 truncate">
                      {member.profiles.fullname}
                    </p>
                  )}
                  <p className="text-xs md:text-sm text-gray-500 truncate">
                    @{member.profiles.username}
                  </p>
                  <p className="text-xs md:text-sm text-gray-400 mt-0.5 md:mt-1">
                    Requested {formatDate(member.requested_at)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 md:flex-shrink-0">
                <Button
                  onClick={() => handleAction(member.id, "approve")}
                  disabled={processingId === member.id}
                  className="bg-green-500 hover:bg-green-600 text-white flex-1 md:flex-initial h-9 md:h-auto text-xs md:text-sm"
                  size="sm"
                >
                  {processingId === member.id ? (
                    <Loader2 className="w-3 h-3 md:w-4 md:h-4 animate-spin" />
                  ) : (
                    <>
                      <UserCheck className="w-4 h-4 mr-1 hidden md:inline" />
                      Accept
                    </>
                  )}
                </Button>
                <Button
                  onClick={() => handleAction(member.id, "reject")}
                  disabled={processingId === member.id}
                  variant="outline"
                  className="border-red-500 text-red-500 hover:bg-red-50 flex-1 md:flex-initial h-9 md:h-auto text-xs md:text-sm"
                  size="sm"
                >
                  {processingId === member.id ? (
                    <Loader2 className="w-3 h-3 md:w-4 md:h-4 animate-spin" />
                  ) : (
                    <>
                      <UserX className="w-4 h-4 mr-1 hidden md:inline" />
                      Reject
                    </>
                  )}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}


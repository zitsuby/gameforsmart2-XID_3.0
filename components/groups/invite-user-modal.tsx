"use client";

import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import {
  UserPlus,
  Copy,
  Check,
  Globe,
  Lock,
  Users,
  Send,
  Search,
  UserCheck,
} from "lucide-react";

interface Group {
  id: string;
  name: string;
  description: string;
  avatar_url: string;
  invite_code: string;
  member_count: number;
  created_at: string;
  settings: {
    members_can_invite: boolean;
    admins_approval: boolean;
    is_public: boolean;
    max_members: string;
  };
}

interface InviteUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  group: Group;
  currentUser: any;
}

interface UserSearchResult {
  id: string;
  username: string;
  fullname?: string;
  avatar_url?: string;
  email: string;
}

export default function InviteUserModal({
  isOpen,
  onClose,
  group,
  currentUser,
}: InviteUserModalProps) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);

  // User search state
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<UserSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [inviting, setInviting] = useState<string | null>(null);

  const inviteLink = `${
    typeof window !== "undefined" ? window.location.origin : ""
  }/groups/join/${group.invite_code}`;

  const handleCopyInviteLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopied(true);
      toast({
        title: "Success",
        description: "Invite link copied to clipboard!",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to copy invite link",
        variant: "destructive",
      });
    }
  };

  const handleSendInvite = async () => {
    if (!email.trim()) {
      toast({
        title: "Error",
        description: "Please enter an email address",
        variant: "destructive",
      });
      return;
    }

    try {
      setSending(true);

      // Here you would implement actual email sending functionality
      // For now, just simulate success
      await new Promise((resolve) => setTimeout(resolve, 1000));

      toast({
        title: "Success",
        description: `Invitation sent to ${email}`,
      });

      setEmail("");
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to send invitation",
        variant: "destructive",
      });
    } finally {
      setSending(false);
    }
  };

  // Search for users
  const searchUsers = async (query: string) => {
    if (!query.trim() || query.length < 2) {
      setSearchResults([]);
      return;
    }

    try {
      setSearching(true);

      const { data, error } = await supabase
        .from("profiles")
        .select("id, username, fullname, avatar_url, email")
        .or(
          `username.ilike.%${query}%,fullname.ilike.%${query}%,email.ilike.%${query}%`
        )
        .neq("id", currentUser?.id) // Exclude current user
        .limit(10);

      if (error) {
        console.error("Error searching users:", error);
        return;
      }

      // Filter out users who are already members of the group (from JSONB)
      const { data: groupData, error: memberError } = await supabase
        .from("groups")
        .select("members")
        .eq("id", group.id)
        .single();

      if (memberError) {
        console.error("Error fetching group members:", memberError);
        setSearchResults(data || []);
        return;
      }

      const existingMemberIds = (groupData?.members || []).map(
        (m: any) => m.user_id
      );
      const filteredResults =
        data?.filter((user) => !existingMemberIds.includes(user.id)) || [];

      setSearchResults(filteredResults);
    } catch (error) {
      console.error("Error in searchUsers:", error);
    } finally {
      setSearching(false);
    }
  };

  // Handle search input change
  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    if (value.length >= 2) {
      searchUsers(value);
    } else {
      setSearchResults([]);
    }
  };

  // Invite a specific user
  const inviteUser = async (user: UserSearchResult) => {
    try {
      setInviting(user.id);

      // Check if user is already a member
      const { data: groupData, error: checkError } = await supabase
        .from("groups")
        .select("members")
        .eq("id", group.id)
        .single();

      if (checkError) {
        console.error("Error checking group members:", checkError);
        toast({
          title: "Error",
          description: "Failed to check group members",
          variant: "destructive",
        });
        return;
      }

      // Check if user is already a member
      const members = groupData?.members || [];
      const isAlreadyMember = members.some((m: any) => m.user_id === user.id);

      if (isAlreadyMember) {
        toast({
          title: "Info",
          description: `${user.fullname || user.username} is already a member of this group`,
          variant: "default",
        });
        return;
      }

      // Get auth token
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        toast({
          title: "Error",
          description: "Authentication required",
          variant: "destructive",
        });
        return;
      }

      // Call API to send notification
      const response = await fetch("/api/groups/invite-user", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          groupId: group.id,
          userId: user.id,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to send invitation");
      }

      toast({
        title: "Success",
        description: `Invitation sent to ${user.fullname || user.username}!`,
      });

      // Remove user from search results
      setSearchResults((prev) => prev.filter((u) => u.id !== user.id));
      setSearchQuery("");
    } catch (error) {
      console.error("Error in inviteUser:", error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to send invitation",
        variant: "destructive",
      });
    } finally {
      setInviting(null);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5" />
            Invite Users to {group.name}
          </DialogTitle>
          <DialogDescription>
            Invite other users to join your group
          </DialogDescription>
        </DialogHeader>

        {/* Group Info */}
        <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-lg mb-6">
          <div className="flex-shrink-0">
            {group.avatar_url ? (
              <img
                src={group.avatar_url}
                alt={group.name}
                className="w-12 h-12 rounded-lg object-cover"
              />
            ) : (
              <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
                <Users className="w-6 h-6 text-white" />
              </div>
            )}
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-gray-900">{group.name}</h3>
            <div className="flex items-center gap-2 mt-1">
              <Badge
                variant={group.is_public ? "secondary" : "outline"}
                className="text-xs"
              >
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
              <span className="text-xs text-gray-500">
                {group.member_count || 0} members
              </span>
            </div>
          </div>
        </div>

        <Tabs defaultValue="search" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="search">Search Users</TabsTrigger>
            <TabsTrigger value="link">Invite Link</TabsTrigger>
            <TabsTrigger value="email">Email</TabsTrigger>
          </TabsList>

          {/* Search Users Tab */}
          <TabsContent value="search" className="space-y-4">
            <div className="space-y-3">
              <Label>Search for users to invite</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="Search by username, name, or email..."
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  className="pl-10"
                />
              </div>

              {searching && (
                <div className="text-center py-4">
                  <div className="animate-spin rounded-full h-6 w-6 border-2 border-blue-600 border-t-transparent mx-auto"></div>
                  <p className="text-sm text-gray-500 mt-2">Searching...</p>
                </div>
              )}

              {searchResults.length > 0 && (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {searchResults.map((user) => (
                    <div
                      key={user.id}
                      className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50"
                    >
                      <div className="flex items-center space-x-3">
                        <Avatar className="w-10 h-10">
                          <AvatarImage src={user.avatar_url || ""} />
                          <AvatarFallback>
                            {(user.fullname || user.username)
                              .charAt(0)
                              .toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium text-gray-900">
                            {user.fullname || user.username}
                          </p>
                          <p className="text-sm text-gray-500">
                            @{user.username}
                          </p>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => inviteUser(user)}
                        disabled={inviting === user.id}
                        className="bg-blue-500 hover:bg-blue-600"
                      >
                        {inviting === user.id ? (
                          <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                        ) : (
                          <>
                            <UserCheck className="w-3 h-3 mr-1" />
                            Invite
                          </>
                        )}
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              {searchQuery.length >= 2 &&
                searchResults.length === 0 &&
                !searching && (
                  <div className="text-center py-6">
                    <Users className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                    <p className="text-sm text-gray-500">No users found</p>
                  </div>
                )}
            </div>
          </TabsContent>

          {/* Invite Link Tab */}
          <TabsContent value="link" className="space-y-4">
            <div className="space-y-3">
              <Label>Invite Link</Label>
              <div className="flex gap-2">
                <Input
                  value={inviteLink}
                  readOnly
                  className="flex-1 font-mono text-sm bg-gray-50"
                />
                <Button
                  onClick={handleCopyInviteLink}
                  variant="outline"
                  size="sm"
                  className="px-3"
                >
                  {copied ? (
                    <Check className="h-4 w-4 text-green-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </div>
              <p className="text-xs text-gray-500">
                Anyone with this link can join the group
              </p>
            </div>
          </TabsContent>

          {/* Email Tab */}
          <TabsContent value="email" className="space-y-4">
            <div className="space-y-3">
              <Label htmlFor="email">Send Invitation by Email</Label>
              <div className="flex gap-2">
                <Input
                  id="email"
                  type="email"
                  placeholder="Enter email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="flex-1"
                />
                <Button
                  onClick={handleSendInvite}
                  disabled={sending || !email.trim()}
                  size="sm"
                  className="px-4"
                >
                  {sending ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
          </TabsContent>
        </Tabs>

        <div className="flex justify-end pt-4">
          <Button variant="outline" onClick={onClose}>
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

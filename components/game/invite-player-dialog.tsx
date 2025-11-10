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
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { 
  UserPlus,
  X,
  Search,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Users
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";

interface InvitePlayerDialogProps {
  isOpen: boolean;
  onClose: () => void;
  gameTitle: string;
  gamePin: string;
  sessionId?: string;
}

interface UserSearchResult {
  id: string;
  username: string;
  fullname: string | null;
  avatar_url: string | null;
}

export function InvitePlayerDialog({
  isOpen,
  onClose,
  gameTitle,
  gamePin,
  sessionId,
}: InvitePlayerDialogProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<UserSearchResult[]>([]);
  const [allFriends, setAllFriends] = useState<UserSearchResult[]>([]);
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [searching, setSearching] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);

  // Load all friends when dialog opens
  useEffect(() => {
    if (isOpen) {
      loadFriends();
    }
  }, [isOpen]);

  // Load friends (mutual follows) - using same API as Friends page
  const loadFriends = async () => {
    try {
      setLoading(true);
      
      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error("Invalid session, please login again");
        return;
      }

      console.log("🔍 [Invite Dialog] Loading friends for user:", user.id);

      // Use the same API endpoint as Friends page
      const response = await fetch(`/api/follows?userId=${user.id}&type=friends&page=1&limit=100`);
      
      if (!response.ok) {
        throw new Error("Failed to fetch friends");
      }

      const data = await response.json();
      console.log("✅ [Invite Dialog] API Response:", data);

      if (data.data && data.data.length > 0) {
        // Map to our interface
        const friendProfiles = data.data.map((friend: any) => ({
          id: friend.user_id,
          username: friend.username,
          fullname: friend.fullname,
          avatar_url: friend.avatar_url,
        }));

        console.log("✅ [Invite Dialog] Friend profiles loaded:", friendProfiles);
        setAllFriends(friendProfiles);
        setSearchResults(friendProfiles); // Show all friends initially
      } else {
        console.log("⚠️ [Invite Dialog] No friends found");
        setAllFriends([]);
        setSearchResults([]);
      }
    } catch (error) {
      console.error("❌ Exception loading friends:", error);
      toast.error("An error occurred while loading the friend list");
    } finally {
      setLoading(false);
    }
  };

  // Search friends by username or fullname
  const searchFriends = (query: string) => {
    if (!query || query.trim().length === 0) {
      setSearchResults(allFriends); // Show all friends if no query
      return;
    }

    const lowerQuery = query.toLowerCase();
    const filtered = allFriends.filter(
      (friend) =>
        friend.username.toLowerCase().includes(lowerQuery) ||
        (friend.fullname && friend.fullname.toLowerCase().includes(lowerQuery))
    );

    setSearchResults(filtered);
  };

  // Handle search input change (instant search, no debounce needed for local filtering)
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchQuery(value);
    searchFriends(value);
  };

  // Toggle user selection
  const toggleUserSelection = (username: string) => {
    setSelectedUsers((prev) =>
      prev.includes(username)
        ? prev.filter((u) => u !== username)
        : [...prev, username]
    );
  };

  // Send invitations
  const sendInvitations = async () => {
    if (selectedUsers.length === 0) {
      toast.error("Choose at least one user to invite");
      return;
    }

    try {
      setSending(true);

      // Get session token
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        toast.error("Invalid session, please login again");
        return;
      }

      // Call API to send invitations
      const response = await fetch("/api/players/invite", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          usernames: selectedUsers,
          gameTitle,
          gamePin,
          sessionId,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to send invitations");
      }

      // Show success message
      toast.success(
        `Invitation has been sent to ${result.successCount} players!`,
        {
          description: result.successUsers?.join(", "),
        }
      );

      // Show errors if any
      if (result.errors && result.errors.length > 0) {
        toast.error(`${result.errorCount} invitations failed`, {
          description: result.errors[0], // Show first error
        });
      }

      // Reset and close
      setSelectedUsers([]);
      setSearchQuery("");
      setSearchResults([]);
      onClose();
    } catch (error) {
      console.error("Error sending invitations:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to send invitations"
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg max-h-[80vh] overflow-y-auto gap-0">
        <DialogHeader>
          <DialogTitle className="flex items-center">
            Invite Friend
          </DialogTitle>
        </DialogHeader>

        {/* Search Input */}
        <div className="space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              type="text"
              placeholder="Search friend (username/fullname)..."
              value={searchQuery}
              onChange={handleSearchChange}
              className="pl-10"
              disabled={loading}
            />
            {loading && (
              <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-gray-400" />
            )}
          </div>

          {/* Selected Users */}
          {selectedUsers.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-gray-700">
                Chosen ({selectedUsers.length}):
              </p>
              <div className="flex flex-wrap gap-2">
                {selectedUsers.map((username) => (
                  <Badge
                    key={username}
                    variant="secondary"
                    className="pl-3 pr-1 py-1 bg-purple-100 text-purple-700 border-purple-200 h-8"
                  >
                    {username}
                    <div
                      onClick={() => toggleUserSelection(username)}
                      className="p-1 ml-1 h-6 w-6 flex items-center justify-center rounded-full hover:bg-purple-200"
                      aria-label={`Remove ${username}`}
                      title={`Remove ${username}`}
                    >
                      <X className="h-3 w-3" />
                    </div>
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Loading State */}
          {loading && (
            <div className="text-center py-8 text-gray-400">
              <Loader2 className="h-12 w-12 mx-auto mb-2 animate-spin opacity-50" />
              <p className="text-sm">Loading friend list...</p>
            </div>
          )}

          {/* Friends List */}
          {!loading && searchResults.length > 0 && (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              <p className="text-sm font-medium text-gray-700">
                {searchQuery ? `Search Results (${searchResults.length})` : `Your Friends (${searchResults.length})`}:
              </p>
              {searchResults.map((user) => {
                const isSelected = selectedUsers.includes(user.username);
                return (
                  <div
                    key={user.id}
                    onClick={() => toggleUserSelection(user.username)}
                    className={`flex items-center gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all ${
                      isSelected
                        ? "border-purple-500 bg-purple-50"
                        : "border-gray-200 hover:border-purple-300 hover:bg-gray-50"
                    }`}
                  >
                    <Avatar className="h-10 w-10">
                      {user.avatar_url ? (
                        <AvatarImage src={user.avatar_url} alt={user.username} />
                      ) : (
                        <AvatarFallback className="bg-gradient-to-br from-purple-500 to-blue-500 text-white">
                          {user.username[0].toUpperCase()}
                        </AvatarFallback>
                      )}
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-900 truncate">
                        {user.fullname || user.username}
                      </p>
                      <p className="text-sm text-gray-500 truncate">
                        @{user.username}
                      </p>
                    </div>
                    {isSelected && (
                      <CheckCircle2 className="h-5 w-5 text-purple-600 flex-shrink-0" />
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* No Friends */}
          {!loading && allFriends.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              <Users className="h-12 w-12 mx-auto mb-2 opacity-50" />
              <p className="font-medium">No friends found</p>
              <p className="text-sm text-gray-400 mt-1">
                Add friends first to invite them
              </p>
            </div>
          )}

          {/* No Search Results */}
          {!loading && searchQuery && searchResults.length === 0 && allFriends.length > 0 && (
            <div className="text-center py-8 text-gray-500">
              <AlertCircle className="h-12 w-12 mx-auto mb-2 opacity-50" />
              <p>No friends found for "{searchQuery}"</p>
              <p className="text-sm text-gray-400 mt-1">
                Try searching with username or other name
              </p>
            </div>
          )}
        </div>

        <DialogFooter className="flex flex-row justify-end gap-2">
          <Button
            variant="outline"
            onClick={onClose}
            disabled={sending}
          >
            Cancel
          </Button>
          <Button
            onClick={sendInvitations}
            disabled={selectedUsers.length === 0 || sending}
            className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
          >
            {sending ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Sending...
              </>
            ) : (
              <>
                <UserPlus className="h-4 w-4 mr-2" />
                Send ({selectedUsers.length})
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}


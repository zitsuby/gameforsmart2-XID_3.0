"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { useI18n } from "@/hooks/use-i18n";
import { motion } from "framer-motion";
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
  ArrowLeft
} from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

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

export default function GroupsPageDirect() {
  const { user, session } = useAuth();
  const { t } = useI18n();
  const { toast } = useToast();
  const router = useRouter();

  const [userGroup, setUserGroup] = useState<Group | null>(null);
  const [hasGroup, setHasGroup] = useState(false);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  
  // Form states
  const [groupName, setGroupName] = useState("");
  const [groupDescription, setGroupDescription] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);

  // Dialog states
  const [createDialogOpen, setCreateDialogOpen] = useState(false);

  useEffect(() => {
    if (!user) {
      router.push("/auth/login");
      return;
    }
    fetchUserGroup();
  }, [user]);

  const fetchUserGroup = async () => {
    try {
      setLoading(true);
      console.log("Fetching user group for user:", user?.id);

      // Get user's group membership
      const { data: membership, error: membershipError } = await supabase
        .from('group_members')
        .select(`
          group_id,
          role,
          joined_at,
          groups:group_id (
            id,
            name,
            description,
            avatar_url,
            invite_code,
            max_members,
            is_public,
            created_at
          )
        `)
        .eq('user_id', user?.id)
        .single();

      console.log("Membership query result:", { membership, membershipError });

      if (membershipError && membershipError.code !== 'PGRST116') {
        console.error('Error fetching user group membership:', membershipError);
        throw new Error('Failed to fetch group membership');
      }

      if (membership && membership.groups) {
        // Get member count for the group
        const { count: memberCount, error: countError } = await supabase
          .from('group_members')
          .select('*', { count: 'exact' })
          .eq('group_id', membership.group_id);

        if (countError) {
          console.error('Error counting members:', countError);
        }

        const groupData: Group = {
          id: membership.groups.id,
          name: membership.groups.name,
          description: membership.groups.description || "",
          avatar_url: membership.groups.avatar_url || "",
          invite_code: membership.groups.invite_code,
          max_members: membership.groups.max_members,
          is_public: membership.groups.is_public,
          member_count: memberCount || 0,
          member_role: membership.role,
          created_at: membership.groups.created_at
        };

        console.log("Group data:", groupData);
        setUserGroup(groupData);
        setHasGroup(true);
      } else {
        console.log("User is not in any group");
        setUserGroup(null);
        setHasGroup(false);
      }
    } catch (error) {
      console.error("Error fetching user group:", error);
      toast({
        title: "Error",
        description: "Failed to load group information",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCreateGroup = async () => {
    if (!groupName.trim()) {
      toast({
        title: "Error",
        description: "Group name is required",
        variant: "destructive"
      });
      return;
    }

    try {
      setCreating(true);
      console.log("Creating group:", { name: groupName.trim(), description: groupDescription.trim(), is_public: isPublic });

      // Check if user already has a group
      const { data: existingGroup, error: checkError } = await supabase
        .from('groups')
        .select('id')
        .eq('creator_id', user?.id)
        .eq('is_active', true)
        .single();

      if (checkError && checkError.code !== 'PGRST116') {
        throw new Error('Failed to check existing group');
      }

      if (existingGroup) {
        throw new Error('You can only create one group');
      }

      // Check if user is already in any group
      const { data: membership, error: memberError } = await supabase
        .from('group_members')
        .select('id')
        .eq('user_id', user?.id)
        .single();

      if (memberError && memberError.code !== 'PGRST116') {
        throw new Error('Failed to check group membership');
      }

      if (membership) {
        throw new Error('You are already in a group. Leave your current group first.');
      }

      // Generate unique invite code
      const generateInviteCode = () => {
        return Math.random().toString(36).substring(2, 10).toUpperCase();
      };

      let inviteCode = generateInviteCode();
      
      // Ensure invite code is unique
      let codeExists = true;
      let attempts = 0;
      while (codeExists && attempts < 10) {
        const { data: existingCode } = await supabase
          .from('groups')
          .select('id')
          .eq('invite_code', inviteCode)
          .single();
        
        if (!existingCode) {
          codeExists = false;
        } else {
          inviteCode = generateInviteCode();
          attempts++;
        }
      }

      // Create the group
      const { data: groupDetails, error: createError } = await supabase
        .from('groups')
        .insert({
          name: groupName.trim(),
          description: groupDescription.trim() || null,
          creator_id: user?.id,
          invite_code: inviteCode,
          is_public: isPublic,
          max_members: 50,
          is_active: true
        })
        .select()
        .single();

      if (createError) {
        console.error('Error creating group:', createError);
        throw new Error(createError.message || 'Failed to create group');
      }

      // Add creator as admin member
      const { error: memberInsertError } = await supabase
        .from('group_members')
        .insert({
          group_id: groupDetails.id,
          user_id: user?.id,
          role: 'admin'
        });

      if (memberInsertError) {
        console.error('Error adding creator as member:', memberInsertError);
        // Try to cleanup the created group
        await supabase.from('groups').delete().eq('id', groupDetails.id);
        throw new Error('Failed to add creator as member');
      }

      toast({
        title: "Success",
        description: "Group created successfully!"
      });

      setCreateDialogOpen(false);
      setGroupName("");
      setGroupDescription("");
      setIsPublic(false);
      fetchUserGroup();
    } catch (error: any) {
      console.error("Error creating group:", error);
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    } finally {
      setCreating(false);
    }
  };

  const copyInviteCode = async () => {
    if (!userGroup?.invite_code) return;
    
    try {
      await navigator.clipboard.writeText(userGroup.invite_code);
      setCopiedInvite(true);
      toast({
        title: "Copied!",
        description: "Invite code copied to clipboard"
      });
      setTimeout(() => setCopiedInvite(false), 2000);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to copy invite code",
        variant: "destructive"
      });
    }
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'admin':
        return <Crown className="h-4 w-4 text-yellow-500" />;
      case 'moderator':
        return <Shield className="h-4 w-4 text-blue-500" />;
      default:
        return <User className="h-4 w-4 text-gray-500" />;
    }
  };

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'admin':
        return <Badge variant="default" className="bg-yellow-500 text-white">Admin</Badge>;
      case 'moderator':
        return <Badge variant="default" className="bg-blue-500 text-white">Moderator</Badge>;
      default:
        return <Badge variant="secondary">Member</Badge>;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600 dark:text-gray-400">Loading groups...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <Button
            variant="ghost"
            onClick={() => router.back()}
            className="mb-4"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
          
          <div className="text-center space-y-4">
            <div className="flex items-center justify-center gap-3">
              <Users className="h-8 w-8 text-blue-600" />
              <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                Groups
              </h1>
            </div>
            <p className="text-xl text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
              Connect with other learners, share knowledge, and learn together in study groups.
            </p>
            <div className="text-sm text-gray-500 dark:text-gray-400">
              <Badge variant="outline" className="mr-2">1 User = 1 Group</Badge>
              Each user can only be in one group at a time
            </div>
          </div>
        </motion.div>

        {/* Main Content */}
        <div className="max-w-4xl mx-auto">
          {hasGroup && userGroup ? (
            /* User has a group - Show group dashboard */
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              {/* Group Info Card */}
              <Card className="border-0 shadow-xl bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm">
                <CardHeader className="pb-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <Avatar className="h-16 w-16">
                        <AvatarImage src={userGroup.avatar_url} />
                        <AvatarFallback className="text-xl font-bold bg-gradient-to-r from-blue-500 to-purple-500 text-white">
                          {userGroup.name.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <CardTitle className="text-2xl flex items-center gap-2">
                          {userGroup.name}
                          {userGroup.is_public ? (
                            <Globe className="h-5 w-5 text-green-500" />
                          ) : (
                            <Lock className="h-5 w-5 text-gray-500" />
                          )}
                        </CardTitle>
                        <CardDescription className="text-base">
                          {userGroup.description || "No description"}
                        </CardDescription>
                        <div className="flex items-center gap-2 mt-2">
                          {getRoleIcon(userGroup.member_role)}
                          {getRoleBadge(userGroup.member_role)}
                        </div>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="text-center p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                      <Users className="h-8 w-8 text-blue-600 mx-auto mb-2" />
                      <div className="text-2xl font-bold text-blue-600">{userGroup.member_count}</div>
                      <div className="text-sm text-gray-600 dark:text-gray-400">
                        Members (Max: {userGroup.max_members})
                      </div>
                    </div>
                    
                    <div className="text-center p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                      <MessageCircle className="h-8 w-8 text-green-600 mx-auto mb-2" />
                      <div className="text-2xl font-bold text-green-600">0</div>
                      <div className="text-sm text-gray-600 dark:text-gray-400">Messages</div>
                    </div>
                    
                    <div className="text-center p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                      <div className="flex items-center justify-center gap-2 mb-2">
                        <Copy className="h-6 w-6 text-purple-600" />
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={copyInviteCode}
                          className="p-0 h-auto text-purple-600 hover:text-purple-700"
                        >
                          {copiedInvite ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                        </Button>
                      </div>
                      <div className="text-lg font-mono font-bold text-purple-600">
                        {userGroup.invite_code}
                      </div>
                      <div className="text-sm text-gray-600 dark:text-gray-400">Invite Code</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ) : (
            /* User doesn't have a group - Show create options */
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-8"
            >
              {/* Welcome Card */}
              <Card className="border-0 shadow-xl bg-gradient-to-r from-blue-500 to-purple-600 text-white">
                <CardContent className="p-8 text-center">
                  <Users className="h-16 w-16 mx-auto mb-4 opacity-90" />
                  <h2 className="text-3xl font-bold mb-4">Join the Community</h2>
                  <p className="text-xl opacity-90 mb-6">
                    Connect with other learners and enhance your learning experience
                  </p>
                  <div className="flex flex-col sm:flex-row gap-4 justify-center">
                    <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
                      <DialogTrigger asChild>
                        <Button size="lg" className="bg-white text-blue-600 hover:bg-gray-100">
                          <Plus className="h-5 w-5 mr-2" />
                          Create Group
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="sm:max-w-md">
                        <DialogHeader>
                          <DialogTitle>Create New Group</DialogTitle>
                          <DialogDescription>
                            Create your own study group and invite others to join
                          </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4">
                          <div>
                            <Label htmlFor="groupName">Group Name *</Label>
                            <Input
                              id="groupName"
                              placeholder="Enter group name"
                              value={groupName}
                              onChange={(e) => setGroupName(e.target.value)}
                              maxLength={50}
                            />
                            <div className="text-sm text-gray-500 mt-1">
                              {groupName.length}/50 characters
                            </div>
                          </div>
                          
                          <div>
                            <Label htmlFor="groupDescription">Description</Label>
                            <Textarea
                              id="groupDescription"
                              placeholder="Describe your group (optional)"
                              value={groupDescription}
                              onChange={(e) => setGroupDescription(e.target.value)}
                              maxLength={200}
                              rows={3}
                            />
                            <div className="text-sm text-gray-500 mt-1">
                              {groupDescription.length}/200 characters
                            </div>
                          </div>
                          
                          <div className="flex items-center space-x-2">
                            <Switch
                              id="isPublic"
                              checked={isPublic}
                              onCheckedChange={setIsPublic}
                            />
                            <Label htmlFor="isPublic" className="flex items-center gap-2">
                              {isPublic ? (
                                <><Globe className="h-4 w-4" /> Public Group</>
                              ) : (
                                <><Lock className="h-4 w-4" /> Private Group</>
                              )}
                            </Label>
                          </div>
                          
                          <Button
                            onClick={handleCreateGroup}
                            disabled={creating || !groupName.trim()}
                            className="w-full"
                          >
                            {creating ? "Creating..." : "Create Group"}
                          </Button>
                        </div>
                      </DialogContent>
                    </Dialog>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}










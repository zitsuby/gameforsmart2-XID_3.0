"use client";

import React, { useState, useEffect, useRef } from "react";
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
import { motion, AnimatePresence } from "framer-motion";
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
  Volume2,
  Bell,
  Hash,
  Edit,
  Trash2,
  Archive,
  Info
} from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import GroupSettingsDialog from "@/components/groups/group-settings-dialog";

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
  settings?: {
    members_can_send_messages: boolean;
    members_can_edit_group_info: boolean;
    members_can_add_members: boolean;
    admins_must_approve_members: boolean;
    disappearing_messages: boolean;
    disappearing_timer: number | null;
  };
}

interface Message {
  id: string;
  user_id: string;
  message_text: string;
  message_type: string;
  created_at: string;
  user_profile?: {
    username: string;
    avatar_url: string;
  };
}

interface Member {
  id: string;
  user_id: string;
  role: string;
  joined_at: string;
  profiles: {
    username: string;
    avatar_url: string;
    fullname?: string;
  };
}

export default function GroupsPage() {
  const { user } = useAuth();
  const { t } = useI18n();
  const { toast } = useToast();
  const router = useRouter();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [userGroups, setUserGroups] = useState<Group[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
  const [hasGroups, setHasGroups] = useState(false);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [currentView, setCurrentView] = useState<'groups' | 'chat' | 'members' | 'settings'>('groups');
  
  // Messages
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [sending, setSending] = useState(false);
  
  // Members
  const [members, setMembers] = useState<Member[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  
  // Form states
  const [groupName, setGroupName] = useState("");
  const [groupDescription, setGroupDescription] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [inviteCode, setInviteCode] = useState("");
  const [copiedInvite, setCopiedInvite] = useState(false);

  // Dialog states
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [joinDialogOpen, setJoinDialogOpen] = useState(false);
  const [membersDialogOpen, setMembersDialogOpen] = useState(false);
  const [settingsDialogOpen, setSettingsDialogOpen] = useState(false);

  useEffect(() => {
    if (!user) {
      router.push("/auth/login");
      return;
    }
    fetchUserGroups();
  }, [user]);

  useEffect(() => {
    if (hasGroups && selectedGroup && currentView === 'chat') {
      fetchMessages();
      subscribeToMessages();
    }
  }, [hasGroups, selectedGroup, currentView]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const fetchUserGroups = async () => {
    try {
      setLoading(true);
      console.log("Fetching user groups for user:", user?.id);

      const { data: memberships, error: membershipError } = await supabase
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
            created_at,
            settings
          )
        `)
        .eq('user_id', user?.id);

      if (membershipError) {
        console.error('Error fetching user group memberships:', membershipError);
        throw new Error('Failed to fetch group memberships');
      }

      if (memberships && memberships.length > 0) {
        const groupsData: Group[] = [];

        for (const membership of memberships) {
          if (membership.groups) {
            const { count: memberCount, error: countError } = await supabase
              .from('group_members')
              .select('*', { count: 'exact' })
              .eq('group_id', membership.group_id);

            if (countError) {
              console.error('Error counting members:', countError);
            }

            const group = Array.isArray(membership.groups) ? membership.groups[0] : membership.groups;
            const groupData: Group = {
              id: group.id,
              name: group.name,
              description: group.description || "",
              avatar_url: group.avatar_url || "",
              invite_code: group.invite_code,
              max_members: group.max_members,
              is_public: group.is_public,
              member_count: memberCount || 0,
              member_role: membership.role,
              created_at: group.created_at,
              settings: group.settings || {
                members_can_send_messages: true,
                members_can_edit_group_info: false,
                members_can_add_members: false,
                admins_must_approve_members: false,
                disappearing_messages: false,
                disappearing_timer: null
              }
            };

            groupsData.push(groupData);
          }
        }

        setUserGroups(groupsData);
        setHasGroups(true);
        
        // Auto-select first group if none selected
        if (!selectedGroup && groupsData.length > 0) {
          setSelectedGroup(groupsData[0]);
          setCurrentView('chat');
        }
      } else {
        console.log("User is not in any groups");
        setUserGroups([]);
        setSelectedGroup(null);
        setHasGroups(false);
        setCurrentView('groups');
      }
    } catch (error) {
      console.error("Error fetching user groups:", error);
      toast({
        title: "Error",
        description: "Failed to load group information",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchMessages = async () => {
    if (!selectedGroup) return;

    try {
      const { data: messagesData, error } = await supabase
        .from('group_messages')
        .select(`
          id,
          user_id,
          message_text,
          message_type,
          created_at,
          profiles:user_id (
            username,
            avatar_url
          )
        `)
        .eq('group_id', selectedGroup.id)
        .order('created_at', { ascending: true })
        .limit(100);

      if (error) {
        console.error('Error fetching messages:', error);
        return;
      }

      const formattedMessages: Message[] = messagesData?.map(msg => {
        const profile = Array.isArray(msg.profiles) ? msg.profiles[0] : msg.profiles;
        return {
          id: msg.id,
          user_id: msg.user_id,
          message_text: msg.message_text,
          message_type: msg.message_type,
          created_at: msg.created_at,
          user_profile: {
            username: profile?.username || 'Unknown',
            avatar_url: profile?.avatar_url || ''
          }
        };
      }) || [];

      setMessages(formattedMessages);
    } catch (error) {
      console.error('Error fetching messages:', error);
    }
  };

  const subscribeToMessages = () => {
    if (!selectedGroup) return;

    const subscription = supabase
      .channel('group_messages')
      .on('postgres_changes', 
        { 
          event: 'INSERT', 
          schema: 'public', 
          table: 'group_messages',
          filter: `group_id=eq.${selectedGroup.id}`
        }, 
        (payload) => {
          console.log('New message:', payload);
          fetchMessages(); // Simple refetch for now
        }
      )
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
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
      
      // Check if user already created maximum groups (5)
      const { data: createdGroups, error: checkCreatedError } = await supabase
        .from('groups')
        .select('id')
        .eq('creator_id', user?.id)
        .eq('is_active', true);

      if (checkCreatedError) {
        throw new Error('Failed to check existing groups');
      }

      if (createdGroups && createdGroups.length >= 5) {
        throw new Error('You can only create maximum 5 groups');
      }

      // Check if user is already in maximum groups (15)
      const { data: memberships, error: memberError } = await supabase
        .from('group_members')
        .select('id')
        .eq('user_id', user?.id);

      if (memberError) {
        throw new Error('Failed to check group memberships');
      }

      if (memberships && memberships.length >= 15) {
        throw new Error('You can only join maximum 15 groups');
      }

      // Generate unique invite code
      const generateInviteCode = () => {
        return Math.random().toString(36).substring(2, 10).toUpperCase();
      };

      let inviteCodeGenerated = generateInviteCode();
      
      let codeExists = true;
      let attempts = 0;
      while (codeExists && attempts < 10) {
        const { data: existingCode } = await supabase
          .from('groups')
          .select('id')
          .eq('invite_code', inviteCodeGenerated)
          .single();
        
        if (!existingCode) {
          codeExists = false;
        } else {
          inviteCodeGenerated = generateInviteCode();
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
          invite_code: inviteCodeGenerated,
          is_public: isPublic,
          max_members: 50,
          is_active: true
        })
        .select()
        .single();

      if (createError) {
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
      fetchUserGroups();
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

  const handleJoinGroup = async () => {
    if (!inviteCode.trim()) {
      toast({
        title: "Error",
        description: "Invite code is required",
        variant: "destructive"
      });
      return;
    }

    try {
      // Check if user is already in maximum groups (15)
      const { data: memberships, error: memberError } = await supabase
        .from('group_members')
        .select('id')
        .eq('user_id', user?.id);

      if (memberError) {
        throw new Error('Failed to check group memberships');
      }

      if (memberships && memberships.length >= 15) {
        throw new Error('You can only join maximum 15 groups');
      }

      // Find the group
      const { data: group, error: groupError } = await supabase
        .from('groups')
        .select('id, max_members, name')
        .eq('invite_code', inviteCode.trim().toUpperCase())
        .eq('is_active', true)
        .single();

      if (groupError || !group) {
        throw new Error('Invalid invite code or group not found');
      }

      // Check if user is already in this group
      const { data: existingMembership } = await supabase
        .from('group_members')
        .select('id')
        .eq('group_id', group.id)
        .eq('user_id', user?.id)
        .single();

      if (existingMembership) {
        throw new Error('You are already a member of this group');
      }

      // Check if group is full
      const { count: memberCount, error: countError } = await supabase
        .from('group_members')
        .select('*', { count: 'exact' })
        .eq('group_id', group.id);

      if (countError) {
        throw new Error('Failed to check group capacity');
      }

      if (memberCount && memberCount >= group.max_members) {
        throw new Error('Group is full');
      }

      // Join the group
      const { error: joinError } = await supabase
        .from('group_members')
        .insert({
          group_id: group.id,
          user_id: user?.id,
          role: 'member'
        });

      if (joinError) {
        throw new Error('Failed to join group');
      }

      toast({
        title: "Success",
        description: `Joined ${group.name} successfully!`
      });

      setJoinDialogOpen(false);
      setInviteCode("");
      fetchUserGroups();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    }
  };

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !selectedGroup || sending) return;

    // Check if user can send messages
    if (!selectedGroup.settings?.members_can_send_messages && selectedGroup.member_role === 'member') {
      toast({
        title: "Error",
        description: "Only admins can send messages in this group",
        variant: "destructive"
      });
      return;
    }

    try {
      setSending(true);
      
      const { error } = await supabase
        .from('group_messages')
        .insert({
          group_id: selectedGroup.id,
          user_id: user?.id,
          message_text: newMessage.trim(),
          message_type: 'text'
        });

      if (error) {
        throw new Error('Failed to send message');
      }

      setNewMessage("");
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    } finally {
      setSending(false);
    }
  };

  const copyInviteCode = async () => {
    if (!selectedGroup?.invite_code) return;
    
    try {
      await navigator.clipboard.writeText(selectedGroup.invite_code);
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

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: false 
    });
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

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600 dark:text-gray-400">Loading groups...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-gray-50 dark:bg-gray-900 flex">
      {/* Sidebar - Groups List */}
      <div className="w-80 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-xl font-semibold">Groups ({userGroups.length}/15)</h1>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => setJoinDialogOpen(true)}>
                <UserPlus className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setCreateDialogOpen(true)}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>
          
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input 
              placeholder="Search groups..." 
              className="pl-10 bg-gray-100 dark:bg-gray-700 border-none"
            />
          </div>
        </div>

        {/* Groups List */}
        <ScrollArea className="flex-1">
          {userGroups.length > 0 ? (
            userGroups.map((group) => (
              <div 
                key={group.id}
                className={`p-3 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer border-l-4 ${
                  selectedGroup?.id === group.id ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20' : 'border-transparent'
                }`}
                onClick={() => {
                  setSelectedGroup(group);
                  setCurrentView('chat');
                }}
              >
                <div className="flex items-center gap-3">
                  <Avatar className="h-12 w-12">
                    <AvatarImage src={group.avatar_url} />
                    <AvatarFallback className="bg-gradient-to-r from-blue-500 to-purple-500 text-white">
                      {group.name.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-medium truncate">{group.name}</h3>
                      {group.member_role === 'admin' && <Crown className="h-4 w-4 text-yellow-500" />}
                    </div>
                    <div className="flex items-center gap-2 text-sm text-gray-500">
                      <Users className="h-3 w-3" />
                      <span>{group.member_count} members</span>
                    </div>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="p-6 text-center text-gray-500">
              <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No groups yet</p>
              <p className="text-sm">Create or join a group to get started</p>
            </div>
          )}
        </ScrollArea>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {hasGroups && selectedGroup && currentView === 'chat' ? (
          <>
            {/* Chat Header */}
            <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Avatar className="h-10 w-10">
                  <AvatarImage src={selectedGroup.avatar_url} />
                  <AvatarFallback className="bg-gradient-to-r from-blue-500 to-purple-500 text-white">
                    {selectedGroup.name.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <h2 className="font-medium">{selectedGroup.name}</h2>
                  <p className="text-sm text-gray-500">{selectedGroup.member_count} members</p>
                </div>
              </div>
              
              <div className="flex items-center gap-2">
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={() => {
                    setMembersDialogOpen(true);
                  }}
                >
                  <Users className="h-4 w-4" />
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={copyInviteCode}>
                      <Copy className="h-4 w-4 mr-2" />
                      Copy Invite Code
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setSettingsDialogOpen(true)}>
                      <Settings className="h-4 w-4 mr-2" />
                      Group Settings
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>

            {/* Messages Area */}
            <ScrollArea className="flex-1 p-4 bg-gray-50 dark:bg-gray-900">
              <div className="space-y-4">
                {messages.length === 0 ? (
                  <div className="text-center py-12 text-gray-500">
                    <MessageCircle className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No messages yet</p>
                    <p className="text-sm">Start the conversation!</p>
                  </div>
                ) : (
                  messages.map((message, index) => {
                    const isOwn = message.user_id === user?.id;
                    const showAvatar = index === 0 || messages[index - 1].user_id !== message.user_id;
                    
                    return (
                      <motion.div
                        key={message.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={`flex gap-3 ${isOwn ? 'justify-end' : ''}`}
                      >
                        {!isOwn && (
                          <Avatar className={`h-8 w-8 ${showAvatar ? '' : 'invisible'}`}>
                            <AvatarImage src={message.user_profile?.avatar_url} />
                            <AvatarFallback>
                              {message.user_profile?.username?.charAt(0).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                        )}
                        
                        <div className={`max-w-xs lg:max-w-md ${isOwn ? 'order-2' : ''}`}>
                          {!isOwn && showAvatar && (
                            <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                              {message.user_profile?.username}
                            </p>
                          )}
                          
                          <div className={`rounded-2xl px-4 py-2 ${
                            isOwn 
                              ? 'bg-blue-500 text-white' 
                              : 'bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600'
                          }`}>
                            <p className="text-sm">{message.message_text}</p>
                          </div>
                          
                          <p className={`text-xs text-gray-500 mt-1 ${isOwn ? 'text-right' : ''}`}>
                            {formatTime(message.created_at)}
                          </p>
                        </div>
                      </motion.div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>
            </ScrollArea>

            {/* Message Input */}
            <div className="bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 p-4">
              <div className="flex items-center gap-3">
                <div className="flex-1 relative">
                  <Input
                    placeholder={
                      !selectedGroup?.settings?.members_can_send_messages && selectedGroup?.member_role === 'member'
                        ? "Only admins can send messages"
                        : "Type a message..."
                    }
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    onKeyPress={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendMessage();
                      }
                    }}
                    disabled={!selectedGroup?.settings?.members_can_send_messages && selectedGroup?.member_role === 'member'}
                    className="pr-10"
                  />
                </div>
                
                <Button 
                  size="sm" 
                  onClick={handleSendMessage}
                  disabled={
                    !newMessage.trim() || 
                    sending || 
                    (!selectedGroup?.settings?.members_can_send_messages && selectedGroup?.member_role === 'member')
                  }
                  className="bg-blue-500 hover:bg-blue-600"
                >
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </>
        ) : (
          /* Welcome Screen */
          <div className="flex-1 flex items-center justify-center bg-white dark:bg-gray-800">
            <div className="text-center max-w-md">
              <div className="bg-gradient-to-r from-blue-500 to-purple-600 rounded-full p-6 w-24 h-24 mx-auto mb-6 flex items-center justify-center">
                <Users className="h-12 w-12 text-white" />
              </div>
              <h2 className="text-2xl font-bold mb-4">Welcome to Groups</h2>
              <p className="text-gray-600 dark:text-gray-400 mb-8">
                Connect with other learners and collaborate in study groups. 
                You can create up to 2 groups and join up to 15 groups.
              </p>
              <div className="flex gap-4 justify-center">
                <Button onClick={() => setCreateDialogOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Create Group
                </Button>
                <Button variant="outline" onClick={() => setJoinDialogOpen(true)}>
                  <UserPlus className="h-4 w-4 mr-2" />
                  Join Group
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Dialogs */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Group</DialogTitle>
            <DialogDescription>
              Create your own study group and invite others to join. You can create up to 2 groups.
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

      <Dialog open={joinDialogOpen} onOpenChange={setJoinDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Join Group</DialogTitle>
            <DialogDescription>
              Enter the invite code to join an existing group. You can join up to 15 groups.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="inviteCode">Invite Code</Label>
              <Input
                id="inviteCode"
                placeholder="Enter invite code"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                maxLength={8}
                className="uppercase"
              />
            </div>
            
            <Button
              onClick={handleJoinGroup}
              disabled={!inviteCode.trim()}
              className="w-full"
            >
              Join Group
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Group Settings Dialog */}
      {selectedGroup && (
        <GroupSettingsDialog
          open={settingsDialogOpen}
          onOpenChange={setSettingsDialogOpen}
          group={selectedGroup}
          onGroupUpdate={fetchUserGroups}
        />
      )}
    </div>
  );
}







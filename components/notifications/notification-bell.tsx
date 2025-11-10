"use client";

import React, { useState, useEffect } from "react";
import { Bell, X, Check, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import InvitationNotification from "./invitation-notification";

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  read: boolean;
  created_at: string;
  data?: any; // Additional data (e.g., group_id, inviter info)
}

export default function NotificationBell() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  // Fetch notifications from profiles.notifications JSONB field
  const fetchNotifications = async () => {
    if (!user) return;

    try {
      setLoading(true);
      
      // Fetch user profile with notifications JSONB
      const { data: profileData, error } = await supabase
        .from("profiles")
        .select("notifications")
        .eq("auth_user_id", user.id)
        .single();

      if (error) {
        console.error("Error fetching profile notifications:", error);
        setNotifications([]);
        setUnreadCount(0);
        return;
      }

      // Parse JSONB notifications array
      const notificationsArray = profileData?.notifications || [];
      
      // Convert JSONB format to component format
      const formattedNotifications = notificationsArray
        .slice(0, 20) // Limit to 20 most recent
        .map((notif: any) => ({
          id: notif.id,
          type: notif.type,
          title: notif.title,
          // Backward compatibility: support both 'msg' and 'message'
          message: notif.msg ?? notif.message,
          // Backward compatibility: support both 'read' and 'is_read'
          read: notif.read ?? notif.is_read ?? false,
          // Backward compatibility: support both 'created' and 'created_at'
          created_at: notif.created ?? notif.created_at,
          data: notif.data || {}, // Include data for invitation handling
        }));

      setNotifications(formattedNotifications);
      setUnreadCount(formattedNotifications.filter((n) => !n.read).length);
      
      console.log("✅ [NOTIFICATIONS] Loaded:", {
        total: formattedNotifications.length,
        unread: formattedNotifications.filter((n) => !n.read).length,
      });
    } catch (error: any) {
      console.error("Error fetching notifications:", {
        error: error,
        message: error?.message || "Unknown error",
        code: error?.code || "No error code",
        details: error?.details || "No details",
      });
      setNotifications([]);
      setUnreadCount(0);
    } finally {
      setLoading(false);
    }
  };

  // Mark notification as read in JSONB
  const markAsRead = async (notificationId: string) => {
    if (!user) return;

    try {
      // Get current profile data
      const { data: profileData, error: fetchError } = await supabase
        .from("profiles")
        .select("id, notifications")
        .eq("auth_user_id", user.id)
        .single();

      if (fetchError || !profileData) {
        console.error("Error fetching profile:", fetchError);
        return;
      }

      // Update notification in JSONB array
      const updatedNotifications = (profileData.notifications || []).map(
        (notif: any) =>
          notif.id === notificationId
            ? { ...notif, is_read: true, read_at: new Date().toISOString() }
            : notif
      );

      // Update profile with modified notifications
      const { error: updateError } = await supabase
        .from("profiles")
        .update({ notifications: updatedNotifications })
        .eq("id", profileData.id);

      if (updateError) {
        console.error("Error updating notification:", updateError);
        return;
      }

      // Update local state
      setNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (error) {
      console.error("Error marking notification as read:", error);
    }
  };

  // Mark all as read in JSONB
  const markAllAsRead = async () => {
    if (!user || unreadCount === 0) return;

    try {
      // Get current profile data
      const { data: profileData, error: fetchError } = await supabase
        .from("profiles")
        .select("id, notifications")
        .eq("auth_user_id", user.id)
        .single();

      if (fetchError || !profileData) {
        console.error("Error fetching profile:", fetchError);
        return;
      }

      // Mark all notifications as read in JSONB array
      const updatedNotifications = (profileData.notifications || []).map(
        (notif: any) => ({
          ...notif,
          is_read: true,
          read_at: notif.is_read ? notif.read_at : new Date().toISOString(),
        })
      );

      // Update profile with modified notifications
      const { error: updateError } = await supabase
        .from("profiles")
        .update({ notifications: updatedNotifications })
        .eq("id", profileData.id);

      if (updateError) {
        console.error("Error updating notifications:", updateError);
        return;
      }

      // Update local state
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);

      toast({
        title: "Success",
        description: "All notifications marked as read",
      });
    } catch (error) {
      console.error("Error marking all notifications as read:", error);
    }
  };

  // Delete notification from JSONB
  const deleteNotification = async (notificationId: string) => {
    if (!user) return;

    try {
      // Get current profile data
      const { data: profileData, error: fetchError } = await supabase
        .from("profiles")
        .select("id, notifications")
        .eq("auth_user_id", user.id)
        .single();

      if (fetchError || !profileData) {
        console.error("Error fetching profile:", fetchError);
        return;
      }

      // Remove notification from JSONB array
      const updatedNotifications = (profileData.notifications || []).filter(
        (notif: any) => notif.id !== notificationId
      );

      // Update profile with modified notifications
      const { error: updateError } = await supabase
        .from("profiles")
        .update({ notifications: updatedNotifications })
        .eq("id", profileData.id);

      if (updateError) {
        console.error("Error deleting notification:", updateError);
        return;
      }

      // Update local state
      const deletedNotification = notifications.find(
        (n) => n.id === notificationId
      );
      setNotifications((prev) => prev.filter((n) => n.id !== notificationId));

      if (deletedNotification && !deletedNotification.read) {
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
    } catch (error) {
      console.error("Error deleting notification:", error);
    }
  };

  // Handle invitation response
  const handleInvitationHandled = (notificationId: string) => {
    // Remove the notification from the list
    setNotifications((prev) => prev.filter((n) => n.id !== notificationId));
    // Update unread count
    const notification = notifications.find((n) => n.id === notificationId);
    if (notification && !notification.read) {
      setUnreadCount((prev) => Math.max(0, prev - 1));
    }
    // Delete the notification from database
    deleteNotification(notificationId);
  };

  // Format time ago
  const formatTimeAgo = (dateString: string) => {
    const now = new Date();
    const date = new Date(dateString);
    const diffInMs = now.getTime() - date.getTime();
    const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
    const diffInHours = Math.floor(diffInMinutes / 60);
    const diffInDays = Math.floor(diffInHours / 24);

    if (diffInMinutes < 1) return "Just now";
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    if (diffInHours < 24) return `${diffInHours}h ago`;
    if (diffInDays < 7) return `${diffInDays}d ago`;

    return date.toLocaleDateString();
  };

  // Get notification icon
  const getNotificationIcon = (type: string) => {
    switch (type) {
      case "join_approved":
        return <Check className="w-4 h-4 text-green-500" />;
      case "join_rejected":
        return <X className="w-4 h-4 text-red-500" />;
      case "join_request":
        return <Bell className="w-4 h-4 text-orange-500" />;
      case "group_invitation":
        return <Bell className="w-4 h-4 text-blue-500" />;
      case "member_kicked":
        return <X className="w-4 h-4 text-red-600" />;
      case "member_promoted":
        return <Check className="w-4 h-4 text-green-600" />;
      case "member_demoted":
        return <X className="w-4 h-4 text-orange-600" />;
      case "member_added":
        return <Check className="w-4 h-4 text-blue-500" />;
      default:
        return <Bell className="w-4 h-4 text-blue-500" />;
    }
  };

  // Get notification color
  const getNotificationColor = (type: string) => {
    switch (type) {
      case "join_approved":
        return "border-l-green-400 bg-green-50";
      case "join_rejected":
        return "border-l-red-400 bg-red-50";
      case "join_request":
        return "border-l-orange-400 bg-orange-50";
      case "group_invitation":
        return "border-l-blue-400 bg-blue-50";
      case "member_kicked":
        return "border-l-red-600 bg-red-50";
      case "member_promoted":
        return "border-l-green-600 bg-green-50";
      case "member_demoted":
        return "border-l-orange-600 bg-orange-50";
      case "member_added":
        return "border-l-blue-400 bg-blue-50";
      default:
        return "border-l-blue-400 bg-blue-50";
    }
  };

  // Check if notification is group-related
  const isGroupNotification = (type: string) => {
    return [
      "join_approved",
      "join_rejected",
      "join_request",
      "member_kicked",
      "member_promoted",
      "member_demoted",
      "member_added",
    ].includes(type);
  };

  useEffect(() => {
    if (user) {
      fetchNotifications();
    }
  }, [user]);

  // Refresh notifications when popover opens
  useEffect(() => {
    if (isOpen && user) {
      fetchNotifications();
    }
  }, [isOpen, user]);

  if (!user) return null;

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="relative">
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <Badge
              variant="destructive"
              className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 text-xs"
            >
              {unreadCount > 99 ? "99+" : unreadCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="end">
        <div className="border-b border-gray-200 p-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-gray-900">Notifications</h3>
            {unreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={markAllAsRead}
                className="text-xs"
              >
                Mark all read
              </Button>
            )}
          </div>
        </div>

        <ScrollArea className="h-96">
          {loading ? (
            <div className="p-4 text-center">
              <div className="animate-spin rounded-full h-6 w-6 border-2 border-blue-600 border-t-transparent mx-auto"></div>
              <p className="text-sm text-gray-500 mt-2">Loading...</p>
            </div>
          ) : notifications.length === 0 ? (
            <div className="p-8 text-center">
              <Bell className="w-8 h-8 text-gray-400 mx-auto mb-2" />
              <p className="text-sm text-gray-500">No notifications yet</p>
            </div>
          ) : (
            <div className="p-2">
              <AnimatePresence>
                {notifications.map((notification, index) => (
                  <motion.div
                    key={notification.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -100 }}
                    transition={{ duration: 0.2, delay: index * 0.05 }}
                  >
                    {notification.type === "group_invitation" ? (
                      <div className="mb-2">
                        <InvitationNotification
                          notification={notification}
                          onInvitationHandled={handleInvitationHandled}
                        />
                      </div>
                    ) : (
                      <Card
                        className={`mb-2 border-l-4 cursor-pointer hover:shadow-md transition-all duration-200 ${getNotificationColor(
                          notification.type
                        )} ${
                          !notification.read
                            ? "bg-opacity-100"
                            : "bg-opacity-50"
                        }`}
                        onClick={() =>
                          !notification.read && markAsRead(notification.id)
                        }
                      >
                        <CardContent className="p-3">
                          <div className="flex items-start justify-between">
                            <div className="flex items-start space-x-3 flex-1">
                              {/* Avatar for group notifications, icon for others */}
                              {isGroupNotification(notification.type) ? (
                                <div className="flex-shrink-0">
                                  <Avatar className="h-10 w-10 border-2 border-blue-200">
                                    {notification.data?.group_avatar || notification.data?.avatar_url ? (
                                      <AvatarImage
                                        src={notification.data.group_avatar || notification.data.avatar_url}
                                        alt={notification.data?.group_name || "Group"}
                                      />
                                    ) : (
                                      <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-600 text-white font-semibold text-sm">
                                        {(notification.data?.group_name || "G").charAt(0).toUpperCase()}
                                      </AvatarFallback>
                                    )}
                                  </Avatar>
                                </div>
                              ) : (
                                <div className="flex-shrink-0 mt-0.5">
                                  {getNotificationIcon(notification.type)}
                                </div>
                              )}
                              
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center space-x-2 mb-1">
                                  <h4 className="text-sm font-medium text-gray-900">
                                    {notification.title}
                                  </h4>
                                  {!notification.read && (
                                    <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                                  )}
                                </div>
                                <p className="text-sm text-gray-600 mb-2">
                                  {notification.message}
                                </p>
                                <div className="flex items-center justify-between">
                                  <span className="text-xs text-gray-500">
                                    {formatTimeAgo(notification.created_at)}
                                  </span>
                                </div>
                              </div>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteNotification(notification.id);
                              }}
                              className="ml-2 h-6 w-6 p-0 hover:bg-red-100"
                            >
                              <X className="w-3 h-3 text-gray-400 hover:text-red-500" />
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}

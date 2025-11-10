"use client";

import React, { useState } from "react";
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
import { 
  GamepadIcon,
  Users,
  Clock,
  Trophy,
  ExternalLink,
  Copy,
  Check,
  X
} from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";

// Interface for dashboard usage (notification based)
interface DashboardInvitationProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invitation: {
    id: string;
    title: string;
    message: string;
    data: {
      game_title: string;
      game_pin: string;
      session_id?: string;
      group_id: string;
      group_name: string;
      inviter_name: string;
      inviter_id: string;
      inviter_avatar?: string | null;
      invitation_type: string;
      created_at: string;
    };
    created_at: string;
  };
  onAccept?: (invitationId: string) => void;
  onReject?: (invitationId: string) => void;
}

// Interface for host usage (direct props)
interface HostInvitationProps {
  isOpen: boolean;
  onClose: () => void;
  gameTitle: string;
  gamePin: string;
  sessionId?: string;
  gameId?: string;
}

type GroupInvitationDialogProps = DashboardInvitationProps | HostInvitationProps;

// Type guard to check which interface is being used
function isDashboardProps(props: GroupInvitationDialogProps): props is DashboardInvitationProps {
  return 'invitation' in props && 'onOpenChange' in props;
}

export function GroupInvitationDialog(props: GroupInvitationDialogProps) {
  const [copied, setCopied] = useState(false);
  const [processing, setProcessing] = useState(false);

  // Determine which props interface we're using
  const isDashboard = isDashboardProps(props);
  
  // Extract values based on props type
  const isOpen = isDashboard ? props.open : props.isOpen;
  const onClose = isDashboard ? props.onOpenChange : props.onClose;
  
  const gameTitle = isDashboard ? props.invitation.data.game_title : props.gameTitle;
  const gamePin = isDashboard ? props.invitation.data.game_pin : props.gamePin;
  const groupName = isDashboard ? props.invitation.data.group_name : "Group";
  const inviterName = isDashboard ? props.invitation.data.inviter_name : "Host";
  const createdAt = isDashboard ? props.invitation.created_at : new Date().toISOString();
  const message = isDashboard ? props.invitation.message : "";

  const copyGamePin = async () => {
    try {
      await navigator.clipboard.writeText(gamePin);
      setCopied(true);
      toast.success("PIN berhasil disalin!");
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error("Failed to copy:", error);
      toast.error("Gagal menyalin PIN");
    }
  };

  const handleJoinGame = async () => {
    setProcessing(true);
    try {
      // For dashboard props, accept the invitation first
      if (isDashboard && props.onAccept) {
        await props.onAccept(props.invitation.id);
      }
      
      // Join the game
      const joinUrl = `/join?pin=${gamePin}`;
      window.location.href = joinUrl;
      
      toast.success("Bergabung dengan game!");
      onClose(false);
    } catch (error) {
      console.error("Error joining game:", error);
      toast.error("Gagal bergabung dengan game");
    } finally {
      setProcessing(false);
    }
  };

  const handleRejectInvitation = async () => {
    setProcessing(true);
    try {
      // For dashboard props, reject the invitation
      if (isDashboard && props.onReject) {
        await props.onReject(props.invitation.id);
      }
      
      toast.success("Undangan ditolak");
      onClose(false);
    } catch (error) {
      console.error("Error rejecting invitation:", error);
      toast.error("Gagal menolak undangan");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-purple-600" />
            {isDashboard ? "Undangan Quiz Game" : "Invitation Preview"}
          </DialogTitle>
          <DialogDescription>
            {isDashboard ? "Kamu diundang untuk bermain quiz bersama" : "Preview how your invitation will look"}
          </DialogDescription>
        </DialogHeader>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4"
        >
          {/* Inviter Info */}
          <div className="flex items-center gap-3 p-3 bg-blue-50 rounded-lg">
            <div className="relative">
              <Avatar className="h-10 w-10 border-2 border-blue-300">
                <AvatarFallback className="bg-gradient-to-r from-blue-500 to-purple-500 text-white font-bold">
                  {inviterName.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-blue-500 rounded-full flex items-center justify-center">
                <GamepadIcon className="w-2.5 h-2.5 text-white" />
              </div>
            </div>
            
            <div className="flex-1">
              <p className="font-semibold text-gray-800">{inviterName}</p>
              <p className="text-sm text-gray-600">dari grup "{groupName}"</p>
            </div>

            <Badge variant="secondary" className="bg-blue-100 text-blue-700">
              Quiz Invitation
            </Badge>
          </div>

          {/* Game Info */}
          <div className="bg-white border-2 border-purple-200 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-blue-500 rounded-lg flex items-center justify-center flex-shrink-0">
                <Trophy className="w-5 h-5 text-white" />
              </div>
              
              <div className="flex-1">
                <h4 className="font-bold text-gray-800 text-lg leading-tight mb-2">
                  {gameTitle}
                </h4>
                
                <div className="flex items-center gap-4 text-sm text-gray-600 mb-3">
                  <div className="flex items-center gap-1">
                    <Users className="w-4 h-4" />
                    <span>Multiplayer</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock className="w-4 h-4" />
                    <span>Live Quiz</span>
                  </div>
                </div>
                
                {/* Game PIN */}
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-gray-700">PIN Game:</span>
                  <div className="flex items-center gap-2 bg-gray-100 rounded-lg px-3 py-1">
                    <code className="font-mono font-bold text-purple-600">
                      {gamePin}
                    </code>
                    <motion.button
                      whileTap={{ scale: 0.95 }}
                      onClick={copyGamePin}
                      className="text-gray-500 hover:text-gray-700 transition-colors"
                    >
                      {copied ? (
                        <Check className="w-4 h-4 text-green-500" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </motion.button>
                  </div>
                </div>
              </div>
            </div>
          </div>


          {/* Timestamp */}
          <div className="text-xs text-gray-500 text-center">
            {isDashboard ? `Diundang pada ${new Date(createdAt).toLocaleString('id-ID')}` : "Preview undangan quiz"}
          </div>
        </motion.div>

        <DialogFooter className="gap-2">
          {isDashboard ? (
            <>
              <Button
                variant="outline"
                onClick={handleRejectInvitation}
                disabled={processing}
                className="flex-1 border-red-200 text-red-600 hover:bg-red-50"
              >
                <X className="w-4 h-4 mr-2" />
                Tolak
              </Button>
              
              <Button
                onClick={handleJoinGame}
                disabled={processing}
                className="flex-1 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
              >
                <GamepadIcon className="w-4 h-4 mr-2" />
                {processing ? "Bergabung..." : "Join Game"}
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="outline"
                onClick={() => onClose(false)}
                className="flex-1"
              >
                Tutup Preview
              </Button>
              
              <Button
                onClick={handleJoinGame}
                className="flex-1 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
              >
                <ExternalLink className="w-4 h-4 mr-2" />
                Test Join Game
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

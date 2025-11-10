"use client";

import React from "react";
import { Card, CardContent } from "@/components/ui/card";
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
  Check
} from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { useState } from "react";

interface GroupInvitationMessageProps {
  inviterName: string;
  inviterAvatar?: string;
  gameTitle: string;
  gamePin: string;
  sessionId?: string;
  timestamp: string;
  className?: string;
}

export function GroupInvitationMessage({
  inviterName,
  inviterAvatar,
  gameTitle,
  gamePin,
  sessionId,
  timestamp,
  className = ""
}: GroupInvitationMessageProps) {
  const [copied, setCopied] = useState(false);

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

  const joinGame = () => {
    const joinUrl = `/join?pin=${gamePin}`;
    window.location.href = joinUrl;
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={`w-full ${className}`}
    >
      <Card className="border-2 border-blue-200 bg-gradient-to-br from-blue-50 via-purple-50 to-indigo-50 shadow-lg hover:shadow-xl transition-all duration-300">
        <CardContent className="p-6">
          {/* Header */}
          <div className="flex items-center gap-3 mb-4">
            <div className="relative">
              <Avatar className="h-12 w-12 border-2 border-blue-300 shadow-md">
                <AvatarImage src={inviterAvatar} />
                <AvatarFallback className="bg-gradient-to-r from-blue-500 to-purple-500 text-white font-bold">
                  {inviterName.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center">
                <GamepadIcon className="w-3 h-3 text-white" />
              </div>
            </div>
            
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-gray-800">{inviterName}</h3>
                <Badge variant="secondary" className="text-xs bg-blue-100 text-blue-700">
                  Quiz Invitation
                </Badge>
              </div>
              <p className="text-sm text-gray-600">
                mengundang untuk bermain quiz
              </p>
            </div>

            <div className="text-xs text-gray-500">
              {new Date(timestamp).toLocaleTimeString('id-ID', {
                hour: '2-digit',
                minute: '2-digit'
              })}
            </div>
          </div>

          {/* Game Info Card */}
          <div className="bg-white rounded-xl p-4 mb-4 border border-blue-200 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-blue-500 rounded-xl flex items-center justify-center flex-shrink-0">
                <Trophy className="w-6 h-6 text-white" />
              </div>
              
              <div className="flex-1 min-w-0">
                <h4 className="font-bold text-gray-800 text-lg leading-tight mb-1">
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
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-sm font-medium text-gray-700">PIN Game:</span>
                  <div className="flex items-center gap-2 bg-gray-100 rounded-lg px-3 py-1">
                    <code className="font-mono font-bold text-lg text-purple-600">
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

                {/* Action Buttons */}
                <div className="flex gap-2">
                  <Button
                    onClick={joinGame}
                    className="flex-1 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white font-semibold text-sm py-2.5 rounded-lg transition-all duration-300 shadow-md hover:shadow-lg"
                  >
                    <GamepadIcon className="w-4 h-4 mr-2" />
                    Join Game
                  </Button>
                  
                  <Button
                    onClick={() => {
                      const shareText = `🎯 Ayo main quiz "${gameTitle}"!\n\nPIN: ${gamePin}\n\nJoin di: ${window.location.origin}/join?pin=${gamePin}`;
                      navigator.share?.({
                        title: `Quiz: ${gameTitle}`,
                        text: shareText,
                      }).catch(() => {
                        navigator.clipboard.writeText(shareText);
                        toast.success("Link berhasil disalin!");
                      });
                    }}
                    variant="outline"
                    className="border-2 border-blue-500 text-blue-600 hover:bg-blue-50 text-sm py-2.5 rounded-lg transition-all duration-300"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between text-xs text-gray-500">
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
              <span>Game sedang menunggu pemain</span>
            </div>
            <span>Klik untuk bergabung!</span>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

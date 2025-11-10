"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Copy, Check, Share, QrCode, RefreshCw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";

interface InviteCodeDisplayProps {
  inviteCode: string;
  groupName: string;
  onRegenerateCode?: () => void;
  isAdmin?: boolean;
  regenerating?: boolean;
}

export function InviteCodeDisplay({ 
  inviteCode, 
  groupName, 
  onRegenerateCode,
  isAdmin = false,
  regenerating = false
}: InviteCodeDisplayProps) {
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const copyInviteCode = async () => {
    try {
      await navigator.clipboard.writeText(inviteCode);
      setCopied(true);
      toast({
        title: "Copied!",
        description: "Invite code copied to clipboard"
      });
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to copy invite code",
        variant: "destructive"
      });
    }
  };

  const shareInviteCode = async () => {
    const shareData = {
      title: `Join ${groupName} on Gameforsmart`,
      text: `Join our study group "${groupName}" using invite code: ${inviteCode}`,
      url: `${window.location.origin}/groups?invite=${inviteCode}`
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        // Fallback: copy to clipboard
        await navigator.clipboard.writeText(`${shareData.text}\n${shareData.url}`);
        toast({
          title: "Copied!",
          description: "Invite link copied to clipboard"
        });
      }
    } catch (error) {
      console.error("Error sharing:", error);
    }
  };

  return (
    <Card className="border-0 shadow-lg bg-gradient-to-r from-purple-50 to-blue-50 dark:from-purple-900/20 dark:to-blue-900/20">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-purple-700 dark:text-purple-300">
          <Share className="h-5 w-5" />
          Invite Code
        </CardTitle>
        <CardDescription>
          Share this code with others to invite them to your group
        </CardDescription>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* Invite Code Display */}
        <motion.div 
          className="relative"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          <div className="bg-white dark:bg-gray-800 rounded-lg border-2 border-dashed border-purple-300 dark:border-purple-600 p-6 text-center">
            <div className="text-3xl font-mono font-bold text-purple-600 dark:text-purple-400 tracking-widest mb-2">
              {inviteCode}
            </div>
            <div className="text-sm text-gray-600 dark:text-gray-400">
              Group Invite Code
            </div>
          </div>
        </motion.div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-2">
          <Button
            onClick={copyInviteCode}
            variant="outline"
            className="flex-1 bg-white/50 hover:bg-white/80"
          >
            {copied ? <Check className="h-4 w-4 mr-2" /> : <Copy className="h-4 w-4 mr-2" />}
            {copied ? "Copied!" : "Copy Code"}
          </Button>
          
          <Button
            onClick={shareInviteCode}
            variant="outline"
            className="flex-1 bg-white/50 hover:bg-white/80"
          >
            <Share className="h-4 w-4 mr-2" />
            Share Invite
          </Button>
          
          {isAdmin && onRegenerateCode && (
            <Button
              onClick={onRegenerateCode}
              variant="outline"
              disabled={regenerating}
              className="flex-1 bg-white/50 hover:bg-white/80"
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${regenerating ? 'animate-spin' : ''}`} />
              {regenerating ? "Regenerating..." : "New Code"}
            </Button>
          )}
        </div>

        {/* QR Code Placeholder */}
        <div className="text-center pt-2">
          <Button variant="ghost" size="sm" className="text-purple-600 dark:text-purple-400">
            <QrCode className="h-4 w-4 mr-2" />
            Generate QR Code (Coming Soon)
          </Button>
        </div>

        {/* Instructions */}
        <div className="bg-white/50 dark:bg-gray-800/50 rounded-lg p-3 text-sm text-gray-600 dark:text-gray-400">
          <p className="font-medium mb-1">How to use:</p>
          <ul className="list-disc list-inside space-y-1 text-xs">
            <li>Share this code with people you want to invite</li>
            <li>They can join by entering the code on the Groups page</li>
            <li>Code is unique to your group and doesn't expire</li>
            {isAdmin && <li>As admin, you can regenerate the code if needed</li>}
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}










"use client"

import React from 'react'
import { useAdminNotifications } from '@/hooks/use-admin-notifications'
import { useGroupNotifications } from '@/hooks/use-group-notifications'
import { useGameInviteCleanup, useCleanupEndedSessionNotifications } from '@/hooks/use-game-invite-cleanup'
import { AccountStatusPopup } from '@/components/account-status-popup'
import { Toaster } from 'sonner'

interface NotificationProviderProps {
  children: React.ReactNode
}

export function NotificationProvider({ children }: NotificationProviderProps) {
  // Admin notifications have been disabled per request
  // Only keeping edit, create, setting host, and profile notifications
  // useAdminNotifications()
  
  // Enable group invitation notifications
  useGroupNotifications()
  
  // Enable game invite cleanup when session ends
  useGameInviteCleanup()
  
  // Cleanup ended session notifications on mount
  useCleanupEndedSessionNotifications()

  return (
    <>
      {children}
      <AccountStatusPopup />
      <Toaster 
        position="top-right"
        expand={true}
        richColors={true}
        closeButton={true}
        toastOptions={{
          style: {
            background: 'white',
            border: '1px solid #e5e7eb',
            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)'
          },
          className: 'font-medium'
        }}
      />
    </>
  )
}

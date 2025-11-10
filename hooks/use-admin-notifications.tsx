"use client"

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/auth-context'
import { toast } from 'sonner'

interface AdminNotification {
  id: string
  type: 'ban' | 'warn' | 'suspend' | 'delete'
  message: string
  reason: string
  admin_username: string
  created_at: string
}

export function useAdminNotifications() {
  const { user } = useAuth()
  const [notifications, setNotifications] = useState<AdminNotification[]>([])

  useEffect(() => {
    if (!user) return

    // Listen untuk admin actions yang mengarah ke user ini
    const channel = supabase
      .channel('admin_actions')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'admin_actions',
          filter: `target_user_id=eq.${user.id}`
        },
        async (payload) => {
          const action = payload.new
          
          // Fetch admin info
          const { data: adminData } = await supabase
            .from('profiles')
            .select('username')
            .eq('id', action.admin_id)
            .single()

          const notification: AdminNotification = {
            id: action.id,
            type: action.action_type.replace('user_', '') as 'ban' | 'warn' | 'suspend' | 'delete',
            message: action.description || '',
            reason: action.reason || action.metadata?.reason || 'Tidak ada alasan',
            admin_username: adminData?.username || 'Admin',
            created_at: action.created_at
          }

          // Show toast notification
          showNotification(notification)
          
          // Add to notifications list
          setNotifications(prev => [notification, ...prev])
        }
      )
      .subscribe()

    // Listen untuk profile changes (ban/suspend status)
    const profileChannel = supabase
      .channel('profile_changes')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
          filter: `id=eq.${user.id}`
        },
        async (payload) => {
          const newProfile = payload.new
          const oldProfile = payload.old

          // Check if banned
          if (!oldProfile.is_banned && newProfile.is_banned) {
            toast.error(`🚫 Akun Anda telah diblokir: ${newProfile.banned_reason || 'Pelanggaran kebijakan'}`, {
              duration: 10000,
              action: {
                label: 'Tutup',
                onClick: () => {}
              }
            })
          }

          // Check if suspended
          if (!oldProfile.is_suspended && newProfile.is_suspended) {
            toast.warning(`⏸️ Akun Anda telah ditangguhkan: ${newProfile.suspended_reason || 'Pelanggaran kebijakan'}`, {
              duration: 10000,
              action: {
                label: 'Tutup',
                onClick: () => {}
              }
            })
          }

          // Check if warnings increased
          if (newProfile.warnings_count > oldProfile.warnings_count) {
            toast.warning(`⚠️ Anda mendapat peringatan (${newProfile.warnings_count} total)`, {
              duration: 8000,
              action: {
                label: 'Tutup',
                onClick: () => {}
              }
            })
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
      supabase.removeChannel(profileChannel)
    }
  }, [user])

  const showNotification = (notification: AdminNotification) => {
    switch (notification.type) {
      case 'ban':
        toast.error(`🚫 Akun Anda telah diblokir oleh ${notification.admin_username}`, {
          description: `Alasan: ${notification.reason}`,
          duration: 15000,
          action: {
            label: 'Detail',
            onClick: () => {
              toast.info('Silakan hubungi admin untuk informasi lebih lanjut', {
                duration: 5000
              })
            }
          }
        })
        break

      case 'warn':
        toast.warning(`⚠️ Peringatan dari ${notification.admin_username}`, {
          description: `Alasan: ${notification.reason}`,
          duration: 10000,
          action: {
            label: 'Mengerti',
            onClick: () => {}
          }
        })
        break

      case 'suspend':
        toast.warning(`⏸️ Akun Anda ditangguhkan oleh ${notification.admin_username}`, {
          description: `Alasan: ${notification.reason}`,
          duration: 12000,
          action: {
            label: 'Detail',
            onClick: () => {
              toast.info('Akun Anda sementara tidak dapat digunakan', {
                duration: 5000
              })
            }
          }
        })
        break

      case 'delete':
        toast.error(`❌ Akun Anda akan dihapus oleh ${notification.admin_username}`, {
          description: `Alasan: ${notification.reason}. Anda akan logout otomatis.`,
          duration: 20000,
          action: {
            label: 'Logout',
            onClick: () => {
              supabase.auth.signOut()
              window.location.href = '/auth/login'
            }
          }
        })
        break
    }
  }

  return {
    notifications,
    clearNotifications: () => setNotifications([])
  }
}

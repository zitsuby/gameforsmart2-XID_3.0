"use client"

import { useEffect } from 'react'
import { useAuth } from '@/contexts/auth-context'
import { supabase } from '@/lib/supabase'
import { toast } from 'sonner'

interface GroupQuizInvitation {
  id: string
  type: 'group_quiz_invitation'
  title: string
  message: string
  data: {
    // Quiz information
    title: string
    pin: string
    session_id?: string
    
    // Group information
    group_id: string
    group_name: string
    group_avatar?: string
    
    // Inviter information
    inviter: string
    inviter_id: string
    inviter_avatar?: string
  }
  created_at: string
}

export function useGroupNotifications() {
  const { user } = useAuth()

  useEffect(() => {
    if (!user) return

    // Listen for new group quiz invitations
    const channel = supabase
      .channel('group_quiz_invitations')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'user_notifications',
          filter: `user_id=eq.${user.id}`
        },
        async (payload) => {
          const notification = payload.new as GroupQuizInvitation
          
          // Only handle group quiz invitations
          if (notification.type === 'group_quiz_invitation' && notification.data) {
            showGroupQuizInvitation(notification)
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [user])

  const showGroupQuizInvitation = (notification: GroupQuizInvitation) => {
    const { inviter, inviter_avatar, title, pin, group_name, group_avatar } = notification.data

    // Create custom card notification using toast.custom
    toast.custom(
      (t) => (
        <div 
          className="bg-white border-2 border-purple-200 rounded-xl shadow-lg p-4 max-w-sm w-full transform transition-all duration-300 hover:shadow-xl"
          style={{
            animation: 'slideIn 0.4s ease-out',
            background: 'linear-gradient(135deg, #ffffff 0%, #f8f9ff 100%)'
          }}
        >
          {/* Header with Group Info */}
          <div className="flex items-center gap-3 mb-3">
            {/* Group Avatar */}
            <div className="relative">
              {group_avatar ? (
                <img 
                  src={group_avatar} 
                  alt={group_name}
                  className="w-10 h-10 rounded-full object-cover border-2 border-purple-200"
                />
              ) : (
                <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-blue-500 rounded-full flex items-center justify-center shadow-sm">
                  <span className="text-white font-bold text-sm">👥</span>
                </div>
              )}
              {/* Inviter Avatar (small overlay) */}
              {inviter_avatar && (
                <img 
                  src={inviter_avatar} 
                  alt={inviter}
                  className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full object-cover border-2 border-white"
                />
              )}
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-gray-900 text-sm">🎯 Undangan Quiz</h3>
              <p className="text-xs text-purple-600 font-medium">dari grup {group_name}</p>
            </div>
          </div>

          {/* Content */}
          <div className="mb-4">
            <p className="text-sm text-gray-800 font-medium mb-1 line-clamp-2">{title}</p>
            <p className="text-xs text-gray-600">
              <span className="font-semibold">{inviter}</span> mengundang kamu bermain quiz ini
            </p>
            
            {/* PIN */}
            <div className="mt-2 flex items-center gap-2">
              <span className="text-xs text-gray-500">PIN:</span>
              <code className="bg-gray-100 px-2 py-1 rounded text-xs font-mono font-bold text-purple-600 select-all">
                {pin}
              </code>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-2">
            <button
              onClick={() => {
                window.location.href = `/join?pin=${pin}`
                toast.dismiss(t)
              }}
              className="flex-1 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white text-sm font-semibold px-4 py-2.5 rounded-lg transition-all duration-200 hover:shadow-md hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2"
            >
              <span>✨</span> Join
            </button>
            <button
              onClick={() => toast.dismiss(t)}
              className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-600 text-sm font-medium px-4 py-2.5 rounded-lg transition-all duration-200 hover:shadow-sm hover:scale-[1.02] active:scale-[0.98]"
            >
              Tolak
            </button>
          </div>
        </div>
      ),
      {
        duration: 15000, // 15 seconds
        position: 'top-right'
      }
    )
  }

  return {
    // Return any utility functions if needed in the future
  }
}

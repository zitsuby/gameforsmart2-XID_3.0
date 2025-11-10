"use client"

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAccountProtection } from '@/hooks/use-account-protection'
import { motion } from 'framer-motion'
import { Shield, Ban, Clock, AlertTriangle } from 'lucide-react'

interface RouteGuardProps {
  children: React.ReactNode
  requiredAccess: 'host' | 'tryout' | 'create' | 'join' | 'edit'
  fallbackPath?: string
}

export function RouteGuard({ children, requiredAccess, fallbackPath = '/dashboard' }: RouteGuardProps) {
  const router = useRouter()
  const { canAccessFeature, loading, isBlocked, isSuspended, accountStatus } = useAccountProtection()
  const [isChecking, setIsChecking] = useState(true)
  const [accessDenied, setAccessDenied] = useState(false)
  const [denialReason, setDenialReason] = useState('')

  useEffect(() => {
    if (!loading && accountStatus) {
      const access = canAccessFeature(requiredAccess)
      
      if (!access.allowed) {
        setAccessDenied(true)
        setDenialReason(access.reason || 'Akses ditolak')
        
        // Redirect after showing denial message
        const timer = setTimeout(() => {
          router.push(`${fallbackPath}?blocked=${isBlocked ? 'banned' : isSuspended ? 'suspended' : 'warning'}&reason=${encodeURIComponent(access.reason || 'Akses ditolak')}`)
        }, 3000)

        return () => clearTimeout(timer)
      } else {
        setIsChecking(false)
      }
    }
  }, [loading, accountStatus, requiredAccess, canAccessFeature, router, fallbackPath, isBlocked, isSuspended])

  if (loading || isChecking) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <motion.div 
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center"
        >
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Memeriksa akses...</p>
        </motion.div>
      </div>
    )
  }

  if (accessDenied) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full bg-white rounded-xl shadow-2xl border border-gray-200 overflow-hidden"
        >
          {/* Header */}
          <div className={`p-6 text-white ${
            isBlocked ? 'bg-red-500' : 
            isSuspended ? 'bg-orange-500' : 
            'bg-yellow-500'
          }`}>
            <div className="flex items-center gap-3">
              {isBlocked && <Ban className="w-8 h-8" />}
              {isSuspended && <Clock className="w-8 h-8" />}
              {!isBlocked && !isSuspended && <AlertTriangle className="w-8 h-8" />}
              <div>
                <h1 className="text-xl font-bold">
                  {isBlocked ? '🚫 Akses Diblokir' : 
                   isSuspended ? '⏸️ Akses Ditangguhkan' : 
                   '⚠️ Akses Dibatasi'}
                </h1>
                <p className="text-white/90 text-sm">
                  Anda tidak dapat mengakses halaman ini
                </p>
              </div>
            </div>
          </div>

          {/* Content */}
          <div className="p-6 space-y-4">
            <div className={`p-4 rounded-lg border ${
              isBlocked ? 'bg-red-50 border-red-200' : 
              isSuspended ? 'bg-orange-50 border-orange-200' : 
              'bg-yellow-50 border-yellow-200'
            }`}>
              <div className="flex items-start gap-3">
                <Shield className={`w-5 h-5 mt-0.5 ${
                  isBlocked ? 'text-red-600' : 
                  isSuspended ? 'text-orange-600' : 
                  'text-yellow-600'
                }`} />
                <div>
                  <p className={`font-medium ${
                    isBlocked ? 'text-red-800' : 
                    isSuspended ? 'text-orange-800' : 
                    'text-yellow-800'
                  }`}>
                    Alasan Pembatasan:
                  </p>
                  <p className={`text-sm mt-1 ${
                    isBlocked ? 'text-red-700' : 
                    isSuspended ? 'text-orange-700' : 
                    'text-yellow-700'
                  }`}>
                    {denialReason}
                  </p>
                </div>
              </div>
            </div>

            <div className="text-center text-gray-600">
              <p className="text-sm mb-2">
                Anda akan diarahkan kembali ke dashboard dalam 3 detik...
              </p>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <motion.div 
                  className={`h-2 rounded-full ${
                    isBlocked ? 'bg-red-500' : 
                    isSuspended ? 'bg-orange-500' : 
                    'bg-yellow-500'
                  }`}
                  initial={{ width: '0%' }}
                  animate={{ width: '100%' }}
                  transition={{ duration: 3 }}
                />
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    )
  }

  return <>{children}</>
}

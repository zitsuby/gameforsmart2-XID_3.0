"use client"

import React, { useState, useEffect } from 'react'
import { useAccountProtection } from '@/hooks/use-account-protection'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { 
  Ban, 
  AlertTriangle, 
  Clock, 
  Shield, 
  X,
  Info,
  CheckCircle,
  XCircle
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'

export function AccountStatusPopup() {
  const { accountStatus, loading, isBlocked, isSuspended, warningCount } = useAccountProtection()
  const [isVisible, setIsVisible] = useState(false)
  const [hasShown, setHasShown] = useState(false)

  useEffect(() => {
    if (!loading && accountStatus && !hasShown) {
      // Show popup if user has any restrictions
      if (isBlocked || isSuspended || warningCount > 0) {
        setIsVisible(true)
        setHasShown(true)
      }
    }
  }, [loading, accountStatus, isBlocked, isSuspended, warningCount, hasShown])

  // Listen for real-time status changes
  useEffect(() => {
    if (!loading && accountStatus) {
      // Always show popup when status changes to restricted
      if (isBlocked || isSuspended) {
        setIsVisible(true)
      }
    }
  }, [loading, accountStatus, isBlocked, isSuspended])

  const handleClose = () => {
    setIsVisible(false)
  }

  const getStatusInfo = () => {
    if (isBlocked) {
      return {
        type: 'banned',
        title: '🚫 Akun Diblokir',
        color: 'red',
        bgColor: 'bg-red-500',
        borderColor: 'border-red-500',
        textColor: 'text-red-800',
        bgLight: 'bg-red-50',
        message: 'Akun Anda telah diblokir secara permanen',
        reason: accountStatus.banned_reason,
        date: accountStatus.banned_at,
        restrictions: [
          'Tidak dapat mengakses semua fitur',
          'Tidak dapat membuat atau join game',
          'Tidak dapat berinteraksi dengan pengguna lain',
          'Status bersifat permanen'
        ]
      }
    }

    if (isSuspended) {
      return {
        type: 'suspended',
        title: '⏸️ Akun Ditangguhkan',
        color: 'orange',
        bgColor: 'bg-orange-500',
        borderColor: 'border-orange-500',
        textColor: 'text-orange-800',
        bgLight: 'bg-orange-50',
        message: 'Akun Anda sedang ditangguhkan sementara',
        reason: accountStatus.suspended_reason,
        date: accountStatus.suspended_at,
        restrictions: [
          'Tidak dapat host game atau buat kuis',
          'Masih dapat mengikuti tryout',
          'Dapat mengakses dashboard dan profil',
          'Status akan dicabut otomatis'
        ]
      }
    }

    if (warningCount > 0) {
      return {
        type: 'warning',
        title: '⚠️ Peringatan Akun',
        color: 'yellow',
        bgColor: 'bg-yellow-500',
        borderColor: 'border-yellow-500',
        textColor: 'text-yellow-800',
        bgLight: 'bg-yellow-50',
        message: `Akun Anda memiliki ${warningCount} peringatan`,
        reason: 'Akumulasi pelanggaran',
        restrictions: warningCount >= 3 ? [
          'Akses ke fitur host dibatasi',
          'Fitur tryout masih tersedia',
          '5 peringatan = penangguhan otomatis',
          '7 peringatan = pemblokiran otomatis'
        ] : [
          'Semua fitur masih dapat diakses',
          'Harap perbaiki perilaku Anda',
          '3+ peringatan = pembatasan akses',
          'Peringatan akan berkurang seiring waktu'
        ]
      }
    }

    return null
  }

  const statusInfo = getStatusInfo()

  if (loading || !statusInfo || !isVisible) {
    return null
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
        style={{ backgroundColor: 'rgba(0, 0, 0, 0.7)' }}
      >
        <motion.div
          initial={{ scale: 0.8, opacity: 0, y: 50 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.8, opacity: 0, y: 50 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          className={`relative w-full max-w-lg mx-auto ${statusInfo.bgLight} border-2 ${statusInfo.borderColor} rounded-xl shadow-2xl overflow-hidden`}
        >
          {/* Header dengan gradient */}
          <div className={`${statusInfo.bgColor} text-white px-6 py-4 relative`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {statusInfo.type === 'banned' && <Ban className="w-6 h-6" />}
                {statusInfo.type === 'suspended' && <Clock className="w-6 h-6" />}
                {statusInfo.type === 'warning' && <AlertTriangle className="w-6 h-6" />}
                <h2 className="text-xl font-bold">{statusInfo.title}</h2>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleClose}
                className="text-white hover:bg-white/20 h-8 w-8 p-0"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
            
            {/* Status badge */}
            <div className="mt-2">
              <Badge className="bg-white/20 text-white border-white/30">
                {statusInfo.type === 'banned' && 'PERMANEN'}
                {statusInfo.type === 'suspended' && 'SEMENTARA'}
                {statusInfo.type === 'warning' && `${warningCount} PERINGATAN`}
              </Badge>
            </div>
          </div>

          {/* Content */}
          <div className="px-6 py-6 space-y-4">
            {/* Main message */}
            <div className={`p-4 ${statusInfo.bgLight} border ${statusInfo.borderColor} rounded-lg`}>
              <p className={`font-medium ${statusInfo.textColor} mb-2`}>
                {statusInfo.message}
              </p>
              {statusInfo.reason && (
                <p className={`text-sm ${statusInfo.textColor}/80`}>
                  <strong>Alasan:</strong> {statusInfo.reason}
                </p>
              )}
              {statusInfo.date && (
                <p className={`text-xs ${statusInfo.textColor}/70 mt-1`}>
                  <strong>Tanggal:</strong> {new Date(statusInfo.date).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric'
                  })}
                </p>
              )}
            </div>

            {/* Restrictions */}
            <div>
              <h4 className="font-semibold text-gray-800 mb-2 flex items-center gap-2">
                <Shield className="w-4 h-4" />
                {statusInfo.type === 'banned' ? 'Pembatasan Akses:' : 
                 statusInfo.type === 'suspended' ? 'Pembatasan Sementara:' : 
                 'Status Peringatan:'}
              </h4>
              <div className="space-y-2">
                {statusInfo.restrictions.map((restriction, index) => (
                  <div key={index} className="flex items-start gap-2 text-sm text-gray-700">
                    {statusInfo.type === 'banned' ? (
                      <XCircle className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
                    ) : statusInfo.type === 'suspended' ? (
                      restriction.includes('Tidak') ? 
                        <XCircle className="w-4 h-4 text-orange-500 mt-0.5 flex-shrink-0" /> :
                        <CheckCircle className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                    ) : (
                      warningCount >= 3 && restriction.includes('dibatasi') ?
                        <XCircle className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" /> :
                        <Info className="w-4 h-4 text-yellow-500 mt-0.5 flex-shrink-0" />
                    )}
                    <span>{restriction}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-3 pt-4 border-t border-gray-200">
              <Button
                onClick={handleClose}
                className={`flex-1 ${statusInfo.bgColor} hover:opacity-90 text-white`}
              >
                Saya Mengerti
              </Button>
              {statusInfo.type === 'banned' && (
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => {
                    // Open email client for appeal
                    window.location.href = 'mailto:admin@GameForSmart.com?subject=Banding Pemblokiran Akun'
                  }}
                >
                  Ajukan Banding
                </Button>
              )}
            </div>
          </div>

          {/* Decorative elements */}
          <div className="absolute top-0 right-0 w-32 h-32 opacity-10">
            {statusInfo.type === 'banned' && <Ban className="w-full h-full" />}
            {statusInfo.type === 'suspended' && <Clock className="w-full h-full" />}
            {statusInfo.type === 'warning' && <AlertTriangle className="w-full h-full" />}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}

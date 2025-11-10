"use client"

import React from 'react'
import { useAccountProtection } from '@/hooks/use-account-protection'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { 
  Ban, 
  AlertTriangle, 
  Clock, 
  Shield, 
  Info,
  X 
} from 'lucide-react'

export function AccountStatusBanner() {
  const { accountStatus, loading, isBlocked, isSuspended, warningCount } = useAccountProtection()

  if (loading || !accountStatus) {
    return null
  }

  if (isBlocked) {
    return (
      <Alert className="border-red-200 bg-red-50 mb-6">
        <Ban className="h-4 w-4 text-red-600" />
        <AlertTitle className="text-red-800 flex items-center gap-2">
          🚫 Akun Diblokir Permanen
          <Badge className="bg-red-100 text-red-800">BLOCKED</Badge>
        </AlertTitle>
        <AlertDescription className="text-red-700 space-y-2">
          <p className="font-medium">
            Akun Anda telah diblokir secara permanen oleh admin.
          </p>
          {accountStatus.banned_reason && (
            <p>
              <strong>Alasan:</strong> {accountStatus.banned_reason}
            </p>
          )}
          {accountStatus.banned_at && (
            <p className="text-sm">
              <strong>Tanggal Blokir:</strong> {new Date(accountStatus.banned_at).toLocaleDateString('id-ID')}
            </p>
          )}
          <div className="bg-red-100 p-3 rounded-lg mt-3">
            <h4 className="font-semibold text-red-800 mb-2">Akun Diblokir berarti:</h4>
            <ul className="text-sm text-red-700 space-y-1">
              <li>• Tidak dapat mengakses semua fitur platform</li>
              <li>• Tidak dapat membuat atau join tryout</li>
              <li>• Tidak dapat berinteraksi dengan pengguna lain</li>
              <li>• Status bersifat permanen hingga admin mencabut</li>
              <li>• Perlu hubungi admin untuk mengajukan banding</li>
            </ul>
          </div>
          <p className="text-sm mt-3">
            Silakan hubungi admin untuk informasi lebih lanjut atau mengajukan banding.
          </p>
        </AlertDescription>
      </Alert>
    )
  }

  if (isSuspended) {
    return (
      <Alert className="border-orange-200 bg-orange-50 mb-6">
        <Clock className="h-4 w-4 text-orange-600" />
        <AlertTitle className="text-orange-800 flex items-center gap-2">
          ⏸️ Akun Ditangguhkan Sementara
          <Badge className="bg-orange-100 text-orange-800">SUSPENDED</Badge>
        </AlertTitle>
        <AlertDescription className="text-orange-700 space-y-2">
          <p className="font-medium">
            Akun Anda sedang ditangguhkan sementara oleh admin.
          </p>
          {accountStatus.suspended_reason && (
            <p>
              <strong>Alasan:</strong> {accountStatus.suspended_reason}
            </p>
          )}
          {accountStatus.suspended_at && (
            <p className="text-sm">
              <strong>Tanggal Penangguhan:</strong> {new Date(accountStatus.suspended_at).toLocaleDateString('id-ID')}
            </p>
          )}
          <div className="bg-orange-100 p-3 rounded-lg mt-3">
            <h4 className="font-semibold text-orange-800 mb-2">Akun Ditangguhkan berarti:</h4>
            <ul className="text-sm text-orange-700 space-y-1">
              <li>• Akses terbatas ke beberapa fitur platform</li>
              <li>• Tidak dapat membuat tryout baru</li>
              <li>• Tidak dapat host game</li>
              <li>• Masih bisa mengakses dashboard dan profil</li>
              <li>• Status bersifat sementara</li>
              <li>• Biasanya berlangsung 1-7 hari tergantung pelanggaran</li>
            </ul>
          </div>
          <p className="text-sm mt-3">
            Penangguhan akan dicabut otomatis atau oleh admin setelah masa hukuman selesai.
          </p>
        </AlertDescription>
      </Alert>
    )
  }

  if (warningCount > 0) {
    return (
      <Alert className="border-yellow-200 bg-yellow-50 mb-6">
        <AlertTriangle className="h-4 w-4 text-yellow-600" />
        <AlertTitle className="text-yellow-800 flex items-center gap-2">
          ⚠️ Akun Mendapat Peringatan
          <Badge className="bg-yellow-100 text-yellow-800">
            {warningCount} PERINGATAN
          </Badge>
        </AlertTitle>
        <AlertDescription className="text-yellow-700 space-y-2">
          <p className="font-medium">
            Akun Anda memiliki {warningCount} peringatan dari admin.
          </p>
          {warningCount >= 3 && (
            <div className="bg-yellow-100 p-3 rounded-lg mt-3">
              <h4 className="font-semibold text-yellow-800 mb-2">Peringatan Tinggi:</h4>
              <ul className="text-sm text-yellow-700 space-y-1">
                <li>• Akses ke fitur tryout dan host dibatasi</li>
                <li>• Peringatan ke-5 akan mengakibatkan penangguhan</li>
                <li>• Peringatan ke-7 akan mengakibatkan pemblokiran</li>
                <li>• Harap perbaiki perilaku Anda</li>
              </ul>
            </div>
          )}
          <p className="text-sm">
            Peringatan akan berkurang seiring waktu jika tidak ada pelanggaran baru.
          </p>
        </AlertDescription>
      </Alert>
    )
  }

  return null
}

export function AccountStatusInfo() {
  return (
    <Alert className="border-blue-200 bg-blue-50 mb-6">
      <Info className="h-4 w-4 text-blue-600" />
      <AlertTitle className="text-blue-800">
        Perbedaan Status Akun
      </AlertTitle>
      <AlertDescription className="text-blue-700 space-y-4">
        <div className="grid md:grid-cols-2 gap-4">
          <div className="bg-red-100 p-3 rounded-lg">
            <h4 className="font-semibold text-red-800 flex items-center gap-2 mb-2">
              <Ban className="w-4 h-4" />
              DIBLOKIR (Banned)
            </h4>
            <ul className="text-sm text-red-700 space-y-1">
              <li>• Status permanen</li>
              <li>• Tidak bisa akses apapun</li>
              <li>• Butuh admin untuk cabut</li>
              <li>• Untuk pelanggaran berat</li>
            </ul>
          </div>
          
          <div className="bg-orange-100 p-3 rounded-lg">
            <h4 className="font-semibold text-orange-800 flex items-center gap-2 mb-2">
              <Clock className="w-4 h-4" />
              DITANGGUHKAN (Suspended)
            </h4>
            <ul className="text-sm text-orange-700 space-y-1">
              <li>• Status sementara</li>
              <li>• Akses terbatas</li>
              <li>• Auto-cabut setelah masa hukuman</li>
              <li>• Untuk pelanggaran sedang</li>
            </ul>
          </div>
        </div>
        
        <div className="bg-yellow-100 p-3 rounded-lg">
          <h4 className="font-semibold text-yellow-800 flex items-center gap-2 mb-2">
            <AlertTriangle className="w-4 h-4" />
            PERINGATAN (Warning)
          </h4>
          <ul className="text-sm text-yellow-700 space-y-1">
            <li>• Sistem poin peringatan</li>
            <li>• 3+ peringatan = akses terbatas</li>
            <li>• 5 peringatan = penangguhan</li>
            <li>• 7 peringatan = pemblokiran</li>
          </ul>
        </div>
      </AlertDescription>
    </Alert>
  )
}

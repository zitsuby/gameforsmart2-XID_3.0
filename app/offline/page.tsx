'use client'

import { Wifi, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default function OfflinePage() {
  const handleRetry = () => {
    window.location.reload()
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
      <div className="max-w-md mx-auto text-center p-8">
        <div className="mb-8">
          <div className="relative">
            <Wifi className="w-24 h-24 mx-auto text-gray-300 dark:text-gray-600" />
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-6 h-6 bg-red-500 rounded-full flex items-center justify-center">
                <div className="w-2 h-2 bg-white rounded-full"></div>
              </div>
            </div>
          </div>
        </div>
        
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
          Tidak Ada Koneksi Internet
        </h1>
        
        <p className="text-gray-600 dark:text-gray-300 mb-8">
          Sepertinya Anda sedang offline. Periksa koneksi internet Anda dan coba lagi.
        </p>
        
        <Button 
          onClick={handleRetry}
          className="w-full"
          size="lg"
        >
          <RefreshCw className="w-4 h-4 mr-2" />
          Coba Lagi
        </Button>
        
        <div className="mt-8 text-sm text-gray-500 dark:text-gray-400">
          <p>GameForSmart akan tersedia kembali saat koneksi dipulihkan</p>
        </div>
      </div>
    </div>
  )
}

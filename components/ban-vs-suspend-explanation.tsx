"use client"

import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { 
  Ban, 
  Clock, 
  AlertTriangle, 
  Shield, 
  Info,
  CheckCircle,
  XCircle,
  Users,
  MessageCircle,
  Play,
  Edit
} from 'lucide-react'

export function BanVsSuspendExplanation() {
  return (
    <div className="space-y-6">
      <Alert className="border-blue-200 bg-blue-50">
        <Info className="h-4 w-4 text-blue-600" />
        <AlertTitle className="text-blue-800">
          Sistem Moderasi Platform
        </AlertTitle>
        <AlertDescription className="text-blue-700">
          Platform menggunakan sistem moderasi bertingkat untuk menjaga keamanan dan kenyamanan semua pengguna.
        </AlertDescription>
      </Alert>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Akun Diblokir */}
        <Card className="border-red-200 bg-red-50">
          <CardHeader>
            <CardTitle className="text-red-800 flex items-center gap-2">
              <Ban className="w-5 h-5" />
              AKUN DIBLOKIR (Banned)
              <Badge className="bg-red-100 text-red-800">PERMANEN</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <h4 className="font-semibold text-red-800 mb-2">Karakteristik:</h4>
              <ul className="text-sm text-red-700 space-y-1">
                <li className="flex items-center gap-2">
                  <XCircle className="w-3 h-3" />
                  Status bersifat permanen
                </li>
                <li className="flex items-center gap-2">
                  <XCircle className="w-3 h-3" />
                  Tidak dapat login ke platform
                </li>
                <li className="flex items-center gap-2">
                  <XCircle className="w-3 h-3" />
                  Semua akses fitur terblokir
                </li>
                <li className="flex items-center gap-2">
                  <XCircle className="w-3 h-3" />
                  Perlu intervensi admin untuk dicabut
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold text-red-800 mb-2">Akses yang Terblokir:</h4>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="flex items-center gap-1 text-red-600">
                  <Play className="w-3 h-3" />
                  <span>Host Game</span>
                </div>
                <div className="flex items-center gap-1 text-red-600">
                  <Users className="w-3 h-3" />
                  <span>Join Game</span>
                </div>
                <div className="flex items-center gap-1 text-red-600">
                  <Edit className="w-3 h-3" />
                  <span>Buat Kuis</span>
                </div>
                <div className="flex items-center gap-1 text-red-600">
                  <MessageCircle className="w-3 h-3" />
                  <span>Chat</span>
                </div>
              </div>
            </div>

            <div>
              <h4 className="font-semibold text-red-800 mb-2">Alasan Pemblokiran:</h4>
              <ul className="text-sm text-red-700 space-y-1">
                <li>• Pelanggaran berat (spam masif, konten ilegal)</li>
                <li>• Akumulasi 7+ peringatan</li>
                <li>• Akun bot/fake yang merugikan</li>
                <li>• Tindakan yang membahayakan platform</li>
              </ul>
            </div>

            <Alert className="border-red-300 bg-red-100">
              <AlertTriangle className="h-4 w-4 text-red-600" />
              <AlertDescription className="text-red-700 text-sm">
                <strong>Cara Mengajukan Banding:</strong> Hubungi admin melalui email support dengan bukti yang mendukung.
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>

        {/* Akun Ditangguhkan */}
        <Card className="border-orange-200 bg-orange-50">
          <CardHeader>
            <CardTitle className="text-orange-800 flex items-center gap-2">
              <Clock className="w-5 h-5" />
              AKUN DITANGGUHKAN (Suspended)
              <Badge className="bg-orange-100 text-orange-800">SEMENTARA</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <h4 className="font-semibold text-orange-800 mb-2">Karakteristik:</h4>
              <ul className="text-sm text-orange-700 space-y-1">
                <li className="flex items-center gap-2">
                  <Clock className="w-3 h-3" />
                  Status bersifat sementara (1-30 hari)
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle className="w-3 h-3" />
                  Masih dapat login dan akses dashboard
                </li>
                <li className="flex items-center gap-2">
                  <XCircle className="w-3 h-3" />
                  Akses fitur utama dibatasi
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle className="w-3 h-3" />
                  Auto-cabut setelah masa hukuman
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold text-orange-800 mb-2">Akses yang Dibatasi:</h4>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="flex items-center gap-1 text-orange-600">
                  <XCircle className="w-3 h-3" />
                  <span>Host Game</span>
                </div>
                <div className="flex items-center gap-1 text-green-600">
                  <CheckCircle className="w-3 h-3" />
                  <span>Join Game</span>
                </div>
                <div className="flex items-center gap-1 text-orange-600">
                  <XCircle className="w-3 h-3" />
                  <span>Buat Kuis</span>
                </div>
                <div className="flex items-center gap-1 text-green-600">
                  <CheckCircle className="w-3 h-3" />
                  <span>Lihat Profil</span>
                </div>
              </div>
            </div>

            <div>
              <h4 className="font-semibold text-orange-800 mb-2">Alasan Penangguhan:</h4>
              <ul className="text-sm text-orange-700 space-y-1">
                <li>• Pelanggaran sedang (spam ringan, konten kurang pantas)</li>
                <li>• Akumulasi 5-6 peringatan</li>
                <li>• Laporan berulang dari pengguna lain</li>
                <li>• Perilaku yang mengganggu komunitas</li>
              </ul>
            </div>

            <Alert className="border-orange-300 bg-orange-100">
              <Info className="h-4 w-4 text-orange-600" />
              <AlertDescription className="text-orange-700 text-sm">
                <strong>Masa Penangguhan:</strong> Biasanya 1-7 hari tergantung tingkat pelanggaran. Status akan dicabut otomatis.
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      </div>

      {/* Sistem Peringatan */}
      <Card className="border-yellow-200 bg-yellow-50">
        <CardHeader>
          <CardTitle className="text-yellow-800 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5" />
            SISTEM PERINGATAN (Warning System)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-3 gap-4">
            <div>
              <h4 className="font-semibold text-yellow-800 mb-2">Tingkat 1-2 Peringatan:</h4>
              <ul className="text-sm text-yellow-700 space-y-1">
                <li>• Akses normal ke semua fitur</li>
                <li>• Notifikasi peringatan</li>
                <li>• Tidak ada pembatasan</li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-yellow-800 mb-2">Tingkat 3-4 Peringatan:</h4>
              <ul className="text-sm text-yellow-700 space-y-1">
                <li>• Akses dibatasi untuk host game</li>
                <li>• Tryout masih dapat diakses</li>
                <li>• Monitoring ketat aktivitas</li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-yellow-800 mb-2">Tingkat 5+ Peringatan:</h4>
              <ul className="text-sm text-yellow-700 space-y-1">
                <li>• 5 peringatan = penangguhan otomatis</li>
                <li>• 7 peringatan = pemblokiran otomatis</li>
                <li>• Review manual oleh admin</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Proses Banding */}
      <Card className="border-blue-200 bg-blue-50">
        <CardHeader>
          <CardTitle className="text-blue-800 flex items-center gap-2">
            <Shield className="w-5 h-5" />
            Proses Banding & Pemulihan Akun
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <h4 className="font-semibold text-blue-800 mb-2">Untuk Akun Diblokir:</h4>
              <ol className="text-sm text-blue-700 space-y-1 list-decimal list-inside">
                <li>Kirim email ke admin dengan bukti</li>
                <li>Jelaskan kronologi lengkap</li>
                <li>Tunggu review maksimal 7 hari kerja</li>
                <li>Keputusan admin bersifat final</li>
              </ol>
            </div>
            <div>
              <h4 className="font-semibold text-blue-800 mb-2">Untuk Akun Ditangguhkan:</h4>
              <ol className="text-sm text-blue-700 space-y-1 list-decimal list-inside">
                <li>Tunggu masa penangguhan berakhir</li>
                <li>Atau hubungi admin jika tidak setuju</li>
                <li>Perbaiki perilaku untuk menghindari eskalasi</li>
                <li>Status akan dicabut otomatis</li>
              </ol>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

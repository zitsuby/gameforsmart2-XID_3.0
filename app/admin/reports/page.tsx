"use client"

import React, { useState, useEffect } from 'react'
import { useAuth } from '@/contexts/auth-context'
import { supabase } from '@/lib/supabase'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { 
  AlertTriangle, 
  Eye, 
  CheckCircle, 
  XCircle, 
  Clock, 
  User, 
  Calendar,
  Search,
  Filter,
  Flag,
  Terminal,
  Activity,
  Download,
  BarChart3,
  Shield,
  FileText
} from 'lucide-react'

interface Report {
  id: string
  reporter_id: string
  reported_user_id?: string
  reported_content_type: string
  reported_content_id?: string
  report_type: string
  title: string
  description: string
  evidence_url?: string
  status: string
  admin_notes?: string
  resolved_by?: string
  resolved_at?: string
  created_at: string
  updated_at: string
  reporter: {
    id: string
    username: string
    avatar_url?: string
  }
  reported_user?: {
    id: string
    username: string
    avatar_url?: string
  }
  resolver?: {
    id: string
    username: string
  }
}

export default function AdminReportsPage() {
  const { user } = useAuth()
  const [reports, setReports] = useState<Report[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedReport, setSelectedReport] = useState<Report | null>(null)
  const [filters, setFilters] = useState({
    status: 'all',
    reportType: 'all',
    search: ''
  })
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0
  })
  const [resolveData, setResolveData] = useState({
    status: '',
    adminNotes: '',
    createViolation: false,
    violationType: '',
    violationReason: '',
    violationSeverity: 'low'
  })

  // Check if user is admin
  useEffect(() => {
    if (user) {
      checkAdminAccess()
    }
  }, [user])

  const checkAdminAccess = async () => {
    if (!user) return

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('auth_user_id', user.id)
      .single()

    if (profile?.role !== 'admin') {
      window.location.href = '/dashboard'
      return
    }

    fetchReports()
  }

  const fetchReports = async () => {
    try {
      setLoading(true)
      const token = (await supabase.auth.getSession()).data.session?.access_token

      if (!token) {
        return
      }

      const params = new URLSearchParams({
        page: pagination.page.toString(),
        limit: pagination.limit.toString(),
        adminView: 'true',
        ...(filters.status !== 'all' && { status: filters.status }),
        ...(filters.reportType !== 'all' && { reportType: filters.reportType })
      })

      const response = await fetch(`/api/reports/list?${params}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      const data = await response.json()

      if (data.success) {
        setReports(data.reports)
        setPagination(data.pagination)
      } else {
      }
    } catch (error) {
      console.error('Error fetching reports:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleResolveReport = async () => {
    if (!selectedReport) return

    try {
      const token = (await supabase.auth.getSession()).data.session?.access_token

      if (!token) {
        return
      }

      const response = await fetch(`/api/reports/${selectedReport.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          status: resolveData.status,
          adminNotes: resolveData.adminNotes,
          createViolation: resolveData.createViolation,
          violationType: resolveData.violationType,
          violationReason: resolveData.violationReason,
          violationSeverity: resolveData.violationSeverity
        })
      })

      const data = await response.json()

      if (data.success) {
        setSelectedReport(null)
        setResolveData({
          status: '',
          adminNotes: '',
          createViolation: false,
          violationType: '',
          violationReason: '',
          violationSeverity: 'low'
        })
        fetchReports()
      } else {
      }
    } catch (error) {
      console.error('Error resolving report:', error)
    }
  }

  const getStatusBadge = (status: string) => {
    const variants = {
      pending: 'bg-yellow-100 text-yellow-800',
      investigating: 'bg-blue-100 text-blue-800',
      resolved: 'bg-green-100 text-green-800',
      dismissed: 'bg-gray-100 text-gray-800'
    }

    const icons = {
      pending: <Clock className="w-3 h-3 mr-1" />,
      investigating: <Eye className="w-3 h-3 mr-1" />,
      resolved: <CheckCircle className="w-3 h-3 mr-1" />,
      dismissed: <XCircle className="w-3 h-3 mr-1" />
    }

    return (
      <Badge className={variants[status as keyof typeof variants] || 'bg-gray-100 text-gray-800'}>
        {icons[status as keyof typeof icons]}
        {status === 'pending' && 'Menunggu'}
        {status === 'investigating' && 'Sedang Ditinjau'}
        {status === 'resolved' && 'Selesai'}
        {status === 'dismissed' && 'Ditolak'}
      </Badge>
    )
  }

  const getReportTypeLabel = (type: string) => {
    const labels = {
      harassment: 'Pelecehan',
      inappropriate_content: 'Konten Tidak Pantas',
      cheating: 'Kecurangan',
      spam: 'Spam',
      hate_speech: 'Ujaran Kebencian',
      impersonation: 'Penyamaran',
      copyright: 'Hak Cipta',
      other: 'Lainnya'
    }
    return labels[type as keyof typeof labels] || type
  }

  useEffect(() => {
    fetchReports()
  }, [pagination.page, filters])

  const exportReportsData = () => {
    const data = {
      reports: reports.map(report => ({
        ...report,
        reporter_username: report.reporter?.username,
        reported_user_username: report.reported_user?.username,
        resolver_username: report.resolver?.username
      })),
      filters,
      pagination,
      exportedAt: new Date().toISOString()
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `laporan-${new Date().toISOString().split('T')[0]}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (loading && reports.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="container mx-auto p-6">
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-600 mx-auto mb-4"></div>
              <p className="text-gray-600">Memuat laporan admin...</p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto p-6 space-y-6">
        {/* Header Modern dengan Design Menarik */}
        <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="p-3 bg-blue-100 border border-blue-200 rounded-lg shadow-sm">
                <Flag className="w-8 h-8 text-blue-600" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-blue-600 mb-2">
                  Kelola Laporan
                </h1>
                <p className="text-gray-600 flex items-center gap-2">
                  <Shield className="w-4 h-4" />
                  Kelola laporan dari pengguna dan tindakan pelanggaran
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <Button 
                onClick={exportReportsData}
                variant="outline" 
                className="flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                Export Data
              </Button>
              <Badge className="bg-blue-100 text-blue-700 border-blue-200 px-4 py-2 flex items-center gap-2">
                <Activity className="w-4 h-4" />
                {pagination.total} TOTAL LAPORAN
              </Badge>
              <div className="w-3 h-3 bg-blue-500 rounded-full animate-pulse shadow-lg shadow-blue-500/50"></div>
            </div>
          </div>
        </div>

      {/* Enhanced Filters dengan Design Modern */}
      <Card className="bg-white shadow-lg">
        <CardHeader className="bg-gradient-to-r from-blue-50 to-gray-50 border-b border-gray-200">
          <CardTitle className="text-blue-600 flex items-center">
            <Filter className="w-5 h-5 mr-2" />
            Filter & Pencarian Laporan
          </CardTitle>
          <p className="text-gray-600 text-sm">
            Gunakan filter untuk mencari laporan spesifik
          </p>
        </CardHeader>
        <CardContent className="p-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Cari berdasarkan judul, deskripsi, atau username..."
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                className="pl-10 bg-white border-gray-300 focus:border-blue-500 focus:ring-blue-500/20"
              />
            </div>
            <Select
              value={filters.status}
              onValueChange={(value) => setFilters({ ...filters, status: value })}
            >
              <SelectTrigger className="w-[200px] bg-white border-gray-300">
                <Clock className="w-4 h-4 mr-2 text-gray-500" />
                <SelectValue placeholder="Filter Status" />
              </SelectTrigger>
              <SelectContent className="bg-white border-gray-200">
                <SelectItem value="all">Semua Status</SelectItem>
                <SelectItem value="pending">Menunggu</SelectItem>
                <SelectItem value="investigating">Sedang Ditinjau</SelectItem>
                <SelectItem value="resolved">Selesai</SelectItem>
                <SelectItem value="dismissed">Ditolak</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={filters.reportType}
              onValueChange={(value) => setFilters({ ...filters, reportType: value })}
            >
              <SelectTrigger className="w-[220px] bg-white border-gray-300">
                <FileText className="w-4 h-4 mr-2 text-gray-500" />
                <SelectValue placeholder="Filter Jenis" />
              </SelectTrigger>
              <SelectContent className="bg-white border-gray-200">
                <SelectItem value="all">Semua Jenis</SelectItem>
                <SelectItem value="harassment">Pelecehan</SelectItem>
                <SelectItem value="inappropriate_content">Konten Tidak Pantas</SelectItem>
                <SelectItem value="cheating">Kecurangan</SelectItem>
                <SelectItem value="spam">Spam</SelectItem>
                <SelectItem value="hate_speech">Ujaran Kebencian</SelectItem>
                <SelectItem value="other">Lainnya</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Enhanced Reports List */}
      <div className="space-y-4">
        {reports.length === 0 ? (
          <Card className="bg-white shadow-lg">
            <CardContent className="p-12 text-center">
              <Flag className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Tidak Ada Laporan</h3>
              <p className="text-gray-600">Belum ada laporan yang sesuai dengan filter yang dipilih.</p>
            </CardContent>
          </Card>
        ) : (
          reports.map((report) => (
            <Card key={report.id} className="bg-white shadow-lg hover:shadow-xl transition-all duration-300 border border-gray-200">
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-start gap-3 mb-3">
                      <div className="p-2 bg-blue-100 border border-blue-200 rounded-lg">
                        <FileText className="w-5 h-5 text-blue-600" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <h3 className="font-bold text-lg text-gray-900">{report.title}</h3>
                          {getStatusBadge(report.status)}
                        </div>
                        <Badge variant="outline" className="mb-2">
                          {getReportTypeLabel(report.report_type)}
                        </Badge>
                      </div>
                    </div>
                    
                    <p className="text-gray-700 mb-4 line-clamp-2 leading-relaxed">
                      {report.description}
                    </p>
                    
                    <div className="flex items-center gap-6 text-sm text-gray-600">
                      <div className="flex items-center gap-2">
                        <div className="p-1 bg-green-100 rounded">
                          <User className="w-3 h-3 text-green-600" />
                        </div>
                        <span className="font-medium">Pelapor:</span>
                        <span>{report.reporter?.username}</span>
                      </div>
                      {report.reported_user && (
                        <div className="flex items-center gap-2">
                          <div className="p-1 bg-red-100 rounded">
                            <AlertTriangle className="w-3 h-3 text-red-600" />
                          </div>
                          <span className="font-medium">Target:</span>
                          <span>{report.reported_user.username}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-2">
                        <div className="p-1 bg-blue-100 rounded">
                          <Calendar className="w-3 h-3 text-blue-600" />
                        </div>
                        <span>{new Date(report.created_at).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric'
                        })}</span>
                      </div>
                    </div>
                  </div>
                  
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedReport(report)}
                        className="ml-4 bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200"
                      >
                        <Eye className="w-4 h-4 mr-2" />
                        Detail & Proses
                      </Button>
                    </DialogTrigger>
                  <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                    <DialogHeader>
                      <DialogTitle>Detail Laporan</DialogTitle>
                    </DialogHeader>
                    
                    {selectedReport && (
                      <div className="space-y-4">
                        <div>
                          <Label className="font-semibold">Judul</Label>
                          <p>{selectedReport.title}</p>
                        </div>
                        
                        <div>
                          <Label className="font-semibold">Deskripsi</Label>
                          <p className="whitespace-pre-wrap">{selectedReport.description}</p>
                        </div>
                        
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <Label className="font-semibold">Jenis Laporan</Label>
                            <p>{getReportTypeLabel(selectedReport.report_type)}</p>
                          </div>
                          <div>
                            <Label className="font-semibold">Status</Label>
                            <div className="mt-1">{getStatusBadge(selectedReport.status)}</div>
                          </div>
                        </div>
                        
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <Label className="font-semibold">Pelapor</Label>
                            <p>{selectedReport.reporter?.username}</p>
                          </div>
                          {selectedReport.reported_user && (
                            <div>
                              <Label className="font-semibold">Yang Dilaporkan</Label>
                              <p>{selectedReport.reported_user.username}</p>
                            </div>
                          )}
                        </div>
                        
                        {selectedReport.evidence_url && (
                          <div>
                            <Label className="font-semibold">Bukti</Label>
                            <a
                              href={selectedReport.evidence_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-600 hover:underline block mt-1"
                            >
                              Lihat Bukti
                            </a>
                          </div>
                        )}
                        
                        {selectedReport.admin_notes && (
                          <div>
                            <Label className="font-semibold">Catatan Admin</Label>
                            <p className="whitespace-pre-wrap">{selectedReport.admin_notes}</p>
                          </div>
                        )}
                        
                        {/* Resolve Report Form */}
                        {['pending', 'investigating'].includes(selectedReport.status) && (
                          <div className="border-t pt-4 space-y-4">
                            <h4 className="font-semibold">Proses Laporan</h4>
                            
                            <div>
                              <Label>Status</Label>
                              <Select
                                value={resolveData.status}
                                onValueChange={(value) => setResolveData({ ...resolveData, status: value })}
                              >
                                <SelectTrigger>
                                  <SelectValue placeholder="Pilih status" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="investigating">Sedang Ditinjau</SelectItem>
                                  <SelectItem value="resolved">Selesai</SelectItem>
                                  <SelectItem value="dismissed">Ditolak</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            
                            <div>
                              <Label>Catatan Admin</Label>
                              <Textarea
                                value={resolveData.adminNotes}
                                onChange={(e) => setResolveData({ ...resolveData, adminNotes: e.target.value })}
                                placeholder="Catatan untuk laporan ini..."
                                rows={3}
                              />
                            </div>
                            
                            {selectedReport.reported_user && ['resolved'].includes(resolveData.status) && (
                              <div className="space-y-3">
                                <div className="flex items-center space-x-2">
                                  <Switch
                                    id="create-violation"
                                    checked={resolveData.createViolation}
                                    onCheckedChange={(checked) => setResolveData({ ...resolveData, createViolation: checked })}
                                  />
                                  <Label htmlFor="create-violation">Buat pelanggaran untuk pengguna</Label>
                                </div>
                                
                                {resolveData.createViolation && (
                                  <div className="space-y-3 pl-6 border-l-2 border-gray-200">
                                    <div>
                                      <Label>Jenis Pelanggaran</Label>
                                      <Select
                                        value={resolveData.violationType}
                                        onValueChange={(value) => setResolveData({ ...resolveData, violationType: value })}
                                      >
                                        <SelectTrigger>
                                          <SelectValue placeholder="Pilih jenis pelanggaran" />
                                        </SelectTrigger>
                                        <SelectContent>
                                          <SelectItem value="warning">Peringatan</SelectItem>
                                          <SelectItem value="temporary_ban">Banned Sementara</SelectItem>
                                          <SelectItem value="permanent_ban">Banned Permanen</SelectItem>
                                          <SelectItem value="content_removal">Hapus Konten</SelectItem>
                                        </SelectContent>
                                      </Select>
                                    </div>
                                    
                                    <div>
                                      <Label>Tingkat Keparahan</Label>
                                      <Select
                                        value={resolveData.violationSeverity}
                                        onValueChange={(value) => setResolveData({ ...resolveData, violationSeverity: value })}
                                      >
                                        <SelectTrigger>
                                          <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                          <SelectItem value="low">Rendah</SelectItem>
                                          <SelectItem value="medium">Sedang</SelectItem>
                                          <SelectItem value="high">Tinggi</SelectItem>
                                          <SelectItem value="critical">Kritis</SelectItem>
                                        </SelectContent>
                                      </Select>
                                    </div>
                                    
                                    <div>
                                      <Label>Alasan Pelanggaran</Label>
                                      <Textarea
                                        value={resolveData.violationReason}
                                        onChange={(e) => setResolveData({ ...resolveData, violationReason: e.target.value })}
                                        placeholder="Alasan pelanggaran..."
                                        rows={2}
                                      />
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                            
                            <div className="flex justify-end space-x-2">
                              <Button
                                onClick={handleResolveReport}
                                disabled={!resolveData.status}
                              >
                                Proses Laporan
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </DialogContent>
                </Dialog>
              </div>
            </CardContent>
          </Card>
          ))
        )}
      </div>

      {/* Enhanced Pagination */}
      {pagination.totalPages > 1 && (
        <Card className="bg-white shadow-lg">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="text-sm text-gray-600">
                Menampilkan {Math.min((pagination.page - 1) * pagination.limit + 1, pagination.total)} - {Math.min(pagination.page * pagination.limit, pagination.total)} dari {pagination.total} laporan
              </div>
              <div className="flex items-center space-x-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPagination({ ...pagination, page: pagination.page - 1 })}
                  disabled={pagination.page === 1}
                  className="flex items-center gap-2"
                >
                  <BarChart3 className="w-4 h-4" />
                  Sebelumnya
                </Button>
                <span className="flex items-center px-4 py-2 text-sm font-medium bg-blue-50 text-blue-700 rounded-lg border border-blue-200">
                  Halaman {pagination.page} dari {pagination.totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPagination({ ...pagination, page: pagination.page + 1 })}
                  disabled={pagination.page === pagination.totalPages}
                  className="flex items-center gap-2"
                >
                  Selanjutnya
                  <BarChart3 className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
      </div>
    </div>
  )
}

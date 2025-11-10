"use client"

import React, { useState, useEffect } from 'react'
import { useAuth } from '@/contexts/auth-context'
import { supabase } from '@/lib/supabase'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { Flag, AlertTriangle } from 'lucide-react'

interface ReportFormProps {
  trigger?: React.ReactNode
  reportedUserId?: string
  reportedContentType: 'user' | 'quiz' | 'game_session' | 'message'
  reportedContentId?: string
  onReportSubmitted?: () => void
}

interface ReportCategory {
  id: string
  name: string
  description: string
}

export default function ReportForm({
  trigger,
  reportedUserId,
  reportedContentType,
  reportedContentId,
  onReportSubmitted
}: ReportFormProps) {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [categories, setCategories] = useState<ReportCategory[]>([])
  const [formData, setFormData] = useState({
    reportType: '',
    title: '',
    description: '',
    evidenceUrl: ''
  })

  // Fetch report categories
  useEffect(() => {
    fetchCategories()
  }, [])

  const fetchCategories = async () => {
    try {
      const response = await fetch('/api/admin/reports/categories')
      const data = await response.json()

      if (data.success) {
        setCategories(data.categories)
      }
    } catch (error) {
      console.error('Error fetching categories:', error)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!user) {
      // Toast notification removed per request
      return
    }

    if (!formData.reportType || !formData.title || !formData.description) {
      // Toast notification removed per request
      return
    }

    setLoading(true)

    try {
      const token = (await supabase.auth.getSession()).data.session?.access_token

      if (!token) {
        // Toast notification removed per request
        return
      }

      const response = await fetch('/api/reports/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          reportedUserId,
          reportedContentType,
          reportedContentId,
          reportType: formData.reportType,
          title: formData.title.trim(),
          description: formData.description.trim(),
          evidenceUrl: formData.evidenceUrl.trim() || null
        })
      })

      const data = await response.json()

      if (data.success) {
        // Toast notification removed per request
        setFormData({
          reportType: '',
          title: '',
          description: '',
          evidenceUrl: ''
        })
        setOpen(false)
        onReportSubmitted?.()
      } else {
        // Toast notification removed per request
      }
    } catch (error) {
      console.error('Error submitting report:', error)
      // Toast notification removed per request
    } finally {
      setLoading(false)
    }
  }

  const getCategoryDescription = (name: string) => {
    const category = categories.find(cat => cat.name === name)
    return category?.description || ''
  }

  const getContentTypeLabel = () => {
    const labels = {
      user: 'pengguna',
      quiz: 'kuis',
      game_session: 'sesi permainan',
      message: 'pesan'
    }
    return labels[reportedContentType] || reportedContentType
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="outline" size="sm">
            <Flag className="w-4 h-4 mr-2" />
            Laporkan
          </Button>
        )}
      </DialogTrigger>
      
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-red-500" />
            Laporkan {getContentTypeLabel()}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="reportType">
              Jenis Pelanggaran <span className="text-red-500">*</span>
            </Label>
            <Select
              value={formData.reportType}
              onValueChange={(value) => setFormData({ ...formData, reportType: value })}
              required
            >
              <SelectTrigger aria-describedby="reportType-description">
                <SelectValue placeholder="Pilih jenis pelanggaran" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((category) => (
                  <SelectItem key={category.id} value={category.name}>
                    <div>
                      <div className="font-medium">
                        {category.name === 'harassment' && 'Pelecehan'}
                        {category.name === 'inappropriate_content' && 'Konten Tidak Pantas'}
                        {category.name === 'cheating' && 'Kecurangan'}
                        {category.name === 'spam' && 'Spam'}
                        {category.name === 'hate_speech' && 'Ujaran Kebencian'}
                        {category.name === 'impersonation' && 'Penyamaran'}
                        {category.name === 'copyright' && 'Hak Cipta'}
                        {category.name === 'other' && 'Lainnya'}
                      </div>
                      <div className="text-xs text-gray-500">
                        {category.description}
                      </div>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {formData.reportType && (
              <p id="reportType-description" className="text-xs text-gray-500 mt-1">
                {getCategoryDescription(formData.reportType)}
              </p>
            )}
          </div>

          <div>
            <Label htmlFor="title">
              Judul Laporan <span className="text-red-500">*</span>
            </Label>
            <Input
              id="title"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="Ringkasan singkat masalah..."
              maxLength={200}
              required
            />
            <p className="text-xs text-gray-500 mt-1">
              {formData.title.length}/200 karakter
            </p>
          </div>

          <div>
            <Label htmlFor="description">
              Deskripsi Detail <span className="text-red-500">*</span>
            </Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Jelaskan secara detail apa yang terjadi, kapan, dan bagaimana..."
              rows={4}
              maxLength={1000}
              required
            />
            <p className="text-xs text-gray-500 mt-1">
              {formData.description.length}/1000 karakter
            </p>
          </div>

          <div>
            <Label htmlFor="evidenceUrl">
              URL Bukti (Opsional)
            </Label>
            <Input
              id="evidenceUrl"
              type="url"
              value={formData.evidenceUrl}
              onChange={(e) => setFormData({ ...formData, evidenceUrl: e.target.value })}
              placeholder="https://example.com/screenshot.png"
            />
            <p className="text-xs text-gray-500 mt-1">
              Link ke screenshot, video, atau bukti lain (jika ada)
            </p>
          </div>

          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-yellow-600 mt-0.5 flex-shrink-0" />
              <div className="text-xs text-yellow-800">
                <p className="font-medium mb-1">Penting:</p>
                <ul className="space-y-1">
                  <li>• Pastikan laporan Anda akurat dan berdasarkan fakta</li>
                  <li>• Laporan palsu dapat berakibat pada sanksi terhadap akun Anda</li>
                  <li>• Tim kami akan meninjau laporan dalam 1-3 hari kerja</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="flex justify-end space-x-2 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={loading}
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={loading || !formData.reportType || !formData.title || !formData.description}
            >
              {loading ? 'Mengirim...' : 'Kirim Laporan'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

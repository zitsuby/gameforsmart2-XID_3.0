import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { validationSchemas } from '@/lib/security-validation'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
      
      // Validate input with security schema
      const validation = validationSchemas.report.validate(body)
      if (!validation.isValid) {
        return NextResponse.json(
          { error: 'Validation failed', details: validation.errors },
          { status: 400 }
        )
      }
      // Use sanitized data from validation
      const {
        reportedUserId,
        reportedContentType,
        reportedContentId,
        reportType,
        title,
        description,
        evidenceUrl
      } = validation.sanitizedData

    // Get the current user
    const authHeader = request.headers.get('authorization')
    if (!authHeader) {
      return NextResponse.json(
        { error: 'Authorization header required' },
        { status: 401 }
      )
    }

    // Extract token from "Bearer <token>"
    const token = authHeader.replace('Bearer ', '')
    
    // Set auth token for this request
    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Invalid authorization token' },
        { status: 401 }
      )
    }

    // Validate required fields
    if (!reportedContentType || !reportType || !title || !description) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Validate report type
    const validReportTypes = [
      'harassment',
      'inappropriate_content', 
      'cheating',
      'spam',
      'hate_speech',
      'impersonation',
      'copyright',
      'other'
    ]
    
    if (!validReportTypes.includes(reportType)) {
      return NextResponse.json(
        { error: 'Invalid report type' },
        { status: 400 }
      )
    }

    // Validate content type
    const validContentTypes = ['user', 'quiz', 'game_session', 'message']
    if (!validContentTypes.includes(reportedContentType)) {
      return NextResponse.json(
        { error: 'Invalid content type' },
        { status: 400 }
      )
    }

    // Create the report using the safe function
    const { data: reportId, error: insertError } = await supabase
      .rpc('create_report', {
        reporter_id_param: user.id,
        reported_content_type_param: reportedContentType,
        report_type_param: reportType,
        title_param: title,
        description_param: description,
        reported_user_id_param: reportedUserId || null,
        reported_content_id_param: reportedContentId || null,
        evidence_url_param: evidenceUrl || null
      })

    if (insertError) {
      console.error('Error creating report:', insertError)
      return NextResponse.json(
        { error: 'Failed to create report' },
        { status: 500 }
      )
    }

    // Get the created report details
    const { data: report, error: fetchError } = await supabase
      .from('reports')
      .select('id, status, created_at')
      .eq('id', reportId)
      .single()

    if (fetchError) {
      console.error('Error fetching created report:', fetchError)
      return NextResponse.json(
        { error: 'Report created but failed to fetch details' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      report: {
        id: report.id,
        status: report.status,
        created_at: report.created_at
      }
    })

  } catch (error) {
    console.error('Error in create report API:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

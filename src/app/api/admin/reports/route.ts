import { NextRequest, NextResponse } from 'next/server'
import {
  getAuthenticatedUser,
  unauthorizedResponse,
  forbiddenResponse,
  badRequestResponse,
  notFoundResponse,
  serverErrorResponse,
  handleApiError,
} from '@/lib/api-auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { parsePagination } from '@/lib/validation'

async function requireAdmin() {
  const auth = await getAuthenticatedUser()
  if (!auth) return { error: unauthorizedResponse() }
  if (!auth.isAdmin) return { error: forbiddenResponse('Admin access required') }
  return { auth }
}

export async function GET(request: NextRequest) {
  try {
    const { error } = await requireAdmin()
    if (error) return error

    const admin = createAdminClient()
    const { searchParams } = new URL(request.url)
    const { limit, offset } = parsePagination(searchParams, 30, 100)
    const status = searchParams.get('status')

    let query = admin
      .from('reports')
      .select(`
        id, target_type, target_id, reason, details, status, created_at, resolved_at,
        reporter:users!reports_reporter_id_fkey (id, username)
      `)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    if (status === 'open' || status === 'resolved' || status === 'dismissed') {
      query = query.eq('status', status)
    }

    const { data, error: fetchError } = await query
    if (fetchError) {
      console.error('Admin reports fetch error:', fetchError)
      return serverErrorResponse()
    }

    // Attach a preview of the reported content.
    const reports = await Promise.all(
      (data || []).map(async (report) => {
        let content: string | null = null
        if (report.target_type === 'post') {
          const { data: post } = await admin
            .from('posts')
            .select('content')
            .eq('id', report.target_id)
            .maybeSingle()
          content = post?.content ?? '[deleted]'
        } else if (report.target_type === 'comment') {
          const { data: comment } = await admin
            .from('post_comments')
            .select('content')
            .eq('id', report.target_id)
            .maybeSingle()
          content = comment?.content ?? '[deleted]'
        } else {
          const { data: user } = await admin
            .from('users')
            .select('username')
            .eq('id', report.target_id)
            .maybeSingle()
          content = user ? `@${user.username}` : '[deleted]'
        }
        return { ...report, content_preview: content }
      })
    )

    return NextResponse.json({ success: true, data: { reports } })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { auth, error } = await requireAdmin()
    if (error || !auth) return error ?? unauthorizedResponse()

    const admin = createAdminClient()
    const body = await request.json().catch(() => null) as
      | { reportId?: string; action?: string; removeContent?: boolean }
      | null

    const reportId = body?.reportId
    const action = body?.action
    const removeContent = body?.removeContent === true

    if (typeof reportId !== 'string' || !reportId) {
      return badRequestResponse('reportId is required')
    }
    if (action !== 'resolve' && action !== 'dismiss') {
      return badRequestResponse('action must be resolve or dismiss')
    }

    const { data: report } = await admin
      .from('reports')
      .select('id, status, target_type, target_id')
      .eq('id', reportId)
      .single()

    if (!report) return notFoundResponse('Report not found')

    if (action === 'resolve' && removeContent && report.status === 'open') {
      if (report.target_type === 'post') {
        await admin.from('posts').delete().eq('id', report.target_id)
      } else if (report.target_type === 'comment') {
        await admin.from('post_comments').delete().eq('id', report.target_id)
      } else {
        await admin.auth.admin.updateUserById(report.target_id, {
          ban_duration: '876000h',
        })
      }
    }

    const { error: updateError } = await admin
      .from('reports')
      .update({
        status: action === 'resolve' ? 'resolved' : 'dismissed',
        resolved_at: new Date().toISOString(),
        resolved_by: auth.user.id,
      })
      .eq('id', reportId)

    if (updateError) return serverErrorResponse()

    return NextResponse.json({ success: true })
  } catch (error) {
    return handleApiError(error)
  }
}

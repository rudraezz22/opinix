import { NextRequest, NextResponse } from 'next/server'
import {
  getAuthenticatedUser,
  unauthorizedResponse,
  serverErrorResponse,
  handleApiError,
} from '@/lib/api-auth'
import { parsePagination } from '@/lib/validation'

export async function GET(request: NextRequest) {
  try {
    const auth = await getAuthenticatedUser()
    if (!auth) return unauthorizedResponse()

    const { supabase, user } = auth
    const { searchParams } = new URL(request.url)
    const unreadOnly = searchParams.get('unread') === 'true'
    const { page, limit, offset } = parsePagination(searchParams)

    let query = supabase
      .from('notifications')
      .select(
        `
        id, type, title, message, is_read, created_at,
        related_user_id, related_post_id, related_dilemma_id,
        actor:users!notifications_related_user_id_fkey (id, username)
      `,
        { count: 'exact' }
      )
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    if (unreadOnly) {
      query = query.eq('is_read', false)
    }

    const { data, error, count } = await query

    if (error) return serverErrorResponse()

    return NextResponse.json({
      success: true,
      data: {
        notifications: data || [],
        pagination: {
          page,
          limit,
          total: count || 0,
          totalPages: Math.ceil((count || 0) / limit),
        },
      },
    })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await getAuthenticatedUser()
    if (!auth) return unauthorizedResponse()

    const { supabase, user } = auth
    const body = await request.json().catch(() => null) as
      | { notificationId?: string; markAllRead?: boolean }
      | null

    if (!body) return serverErrorResponse('Invalid request body')

    if (body.markAllRead) {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', user.id)
        .eq('is_read', false)

      if (error) return serverErrorResponse()
      return NextResponse.json({ success: true })
    }

    if (typeof body.notificationId === 'string' && body.notificationId) {
      // Scoped to user_id so marking another user's notification is a no-op.
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', body.notificationId)
        .eq('user_id', user.id)

      if (error) return serverErrorResponse()
      return NextResponse.json({ success: true })
    }

    return serverErrorResponse('notificationId or markAllRead is required')
  } catch (error) {
    return handleApiError(error)
  }
}

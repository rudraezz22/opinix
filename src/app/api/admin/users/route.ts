import { NextRequest, NextResponse } from 'next/server'
import {
  getAuthenticatedUser,
  unauthorizedResponse,
  forbiddenResponse,
  badRequestResponse,
  serverErrorResponse,
  handleApiError,
} from '@/lib/api-auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { parsePagination, sanitizeText } from '@/lib/validation'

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
    const queryParam = sanitizeText(searchParams.get('q'), 30)

    let query = admin
      .from('users')
      .select(`
        id, username, created_at, is_admin, is_suspended, suspended_at,
        profiles (display_name, avatar_url, is_public)
      `)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    if (queryParam) {
      query = query.ilike('username', `%${queryParam}%`)
    }

    const [{ data: users, error: usersError }, { count }] = await Promise.all([
      query,
      admin.from('users').select('*', { count: 'exact', head: true }),
    ])

    if (usersError) return serverErrorResponse()

    return NextResponse.json({
      success: true,
      data: {
        users: users || [],
        pagination: {
          page: Math.floor(offset / limit) + 1,
          limit,
          total: count || 0,
        },
      },
    })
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
      | { userId?: string; action?: string }
      | null

    const userId = body?.userId
    const action = body?.action

    if (typeof userId !== 'string' || !userId) return badRequestResponse('userId is required')
    if (!['suspend', 'unsuspend'].includes(String(action))) {
      return badRequestResponse('action must be suspend or unsuspend')
    }
    if (userId === auth.user.id) {
      return badRequestResponse('You cannot suspend your own account')
    }

    const suspended = action === 'suspend'
    const { error: updateError } = await admin
      .from('users')
      .update({
        is_suspended: suspended,
        suspended_at: suspended ? new Date().toISOString() : null,
      })
      .eq('id', userId)

    if (updateError) return serverErrorResponse()

    // Also ban/unban the auth account so suspended users cannot sign in again.
    await admin.auth.admin.updateUserById(userId, {
      ban_duration: suspended ? '876000h' : 'none',
    })

    return NextResponse.json({ success: true, data: { suspended } })
  } catch (error) {
    return handleApiError(error)
  }
}

import { NextRequest, NextResponse } from 'next/server'
import {
  getAuthenticatedUser,
  unauthorizedResponse,
  badRequestResponse,
  serverErrorResponse,
  handleApiError,
} from '@/lib/api-auth'
import { rateLimitRequest } from '@/lib/rate-limit'

export async function GET() {
  try {
    const auth = await getAuthenticatedUser()
    if (!auth) return unauthorizedResponse()

    const { supabase, user } = auth

    const { data, error } = await supabase
      .from('blocks')
      .select(`
        id, created_at,
        blocked:users!blocks_blocked_id_fkey (id, username)
      `)
      .eq('blocker_id', user.id)

    if (error) return serverErrorResponse()

    return NextResponse.json({
      success: true,
      data: { blockedUsers: data || [] },
    })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function POST(request: NextRequest) {
  try {
    const rate = rateLimitRequest(request, 'blocks:toggle', 30, 60 * 10)
    if (!rate.ok) return serverErrorResponse('Too many requests. Please slow down.')

    const auth = await getAuthenticatedUser()
    if (!auth) return unauthorizedResponse()

    const { supabase, user } = auth
    const body = await request.json().catch(() => null) as
      | { username?: string; userId?: string }
      | null

    let targetUserId = body?.userId

    if ((!targetUserId || typeof targetUserId !== 'string') && body?.username) {
      const { data: targetUser } = await supabase
        .from('users')
        .select('id')
        .eq('username', body.username)
        .single()
      targetUserId = targetUser?.id
    }

    if (typeof targetUserId !== 'string' || !targetUserId) {
      return badRequestResponse('Target user not found')
    }
    if (targetUserId === user.id) {
      return badRequestResponse('You cannot block yourself')
    }

    // Race-safe toggle using the UNIQUE(blocker_id, blocked_id) constraint.
    const { error: insertError } = await supabase
      .from('blocks')
      .insert({ blocker_id: user.id, blocked_id: targetUserId })

    if (insertError) {
      const { error: deleteError } = await supabase
        .from('blocks')
        .delete()
        .eq('blocker_id', user.id)
        .eq('blocked_id', targetUserId)

      if (deleteError) return serverErrorResponse()

      // Unblock also removes any follow in either direction.
      await supabase
        .from('follows')
        .delete()
        .or(
          `and(follower_id.eq.${user.id},following_id.eq.${targetUserId}),and(follower_id.eq.${targetUserId},following_id.eq.${user.id})`
        )

      return NextResponse.json({ success: true, data: { blocked: false } })
    }

    // Blocking severs follows in both directions.
    await supabase
      .from('follows')
      .delete()
      .or(
        `and(follower_id.eq.${user.id},following_id.eq.${targetUserId}),and(follower_id.eq.${targetUserId},following_id.eq.${user.id})`
      )

    return NextResponse.json({ success: true, data: { blocked: true } })
  } catch (error) {
    return handleApiError(error)
  }
}

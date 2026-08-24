import { NextRequest, NextResponse } from 'next/server'
import {
  getAuthenticatedUser,
  unauthorizedResponse,
  badRequestResponse,
  serverErrorResponse,
  forbiddenResponse,
  handleApiError,
} from '@/lib/api-auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { rateLimitRequest } from '@/lib/rate-limit'
import { ApiResponse } from '@/types'

export async function GET(request: NextRequest) {
  try {
    const auth = await getAuthenticatedUser()
    if (!auth) return unauthorizedResponse()

    const { supabase, user } = auth
    const { searchParams } = new URL(request.url)
    const username = searchParams.get('username')
    const type = searchParams.get('type') || 'followers'

    let targetUserId = user.id

    if (username) {
      const { data: targetUser } = await supabase
        .from('users')
        .select('id')
        .eq('username', username)
        .single()

      if (!targetUser) {
        return NextResponse.json<ApiResponse<null>>(
          { success: false, error: 'User not found' },
          { status: 404 }
        )
      }
      targetUserId = targetUser.id
    }

    const column = type === 'following' ? 'follower_id' : 'following_id'
    const joinColumn = type === 'following' ? 'following_id' : 'follower_id'

    const { data, error } = await supabase
      .from('follows')
      .select(`
        user:users!follows_${joinColumn}_fkey (
          id, username,
          profiles (display_name, avatar_url, bio)
        )
      `)
      .eq(column, targetUserId)
      .limit(200)

    if (error) return serverErrorResponse()

    const [followersRes, followingRes] = await Promise.all([
      supabase
        .from('follows')
        .select('*', { count: 'exact', head: true })
        .eq('following_id', targetUserId),
      supabase
        .from('follows')
        .select('*', { count: 'exact', head: true })
        .eq('follower_id', targetUserId),
    ])

    let isFollowing = false
    if (targetUserId !== user.id) {
      const { data: followRecord } = await supabase
        .from('follows')
        .select('id')
        .eq('follower_id', user.id)
        .eq('following_id', targetUserId)
        .maybeSingle()
      isFollowing = !!followRecord
    }

    return NextResponse.json({
      success: true,
      data: {
        users: data?.map((f) => f.user).filter(Boolean) || [],
        followers_count: followersRes.count || 0,
        following_count: followingRes.count || 0,
        is_following: isFollowing,
      },
    })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function POST(request: NextRequest) {
  try {
    const rate = rateLimitRequest(request, 'follows:toggle', 60, 60 * 10)
    if (!rate.ok) return serverErrorResponse('Too many requests. Please slow down.')

    const auth = await getAuthenticatedUser()
    if (!auth) return unauthorizedResponse()

    const { supabase, user } = auth
    const body = await request.json()
    const username: unknown = body?.username

    if (typeof username !== 'string' || !username) {
      return badRequestResponse('Username is required')
    }

    const { data: targetUser } = await supabase
      .from('users')
      .select('id')
      .eq('username', username)
      .single()

    if (!targetUser) {
      return NextResponse.json<ApiResponse<null>>(
        { success: false, error: 'User not found' },
        { status: 404 }
      )
    }

    if (targetUser.id === user.id) {
      return badRequestResponse('Cannot follow yourself')
    }

    // Block enforcement in both directions.
    const { data: blockRow } = await supabase
      .from('blocks')
      .select('id')
      .or(
        `and(blocker_id.eq.${user.id},blocked_id.eq.${targetUser.id}),and(blocker_id.eq.${targetUser.id},blocked_id.eq.${user.id})`
      )
      .maybeSingle()

    if (blockRow) {
      return forbiddenResponse('You cannot follow this user')
    }

    // Race-safe toggle: try to insert; a UNIQUE violation means already
    // following, so remove instead.
    const { error: insertError } = await supabase.from('follows').insert({
      follower_id: user.id,
      following_id: targetUser.id,
    })

    if (insertError) {
      const { error: deleteError } = await supabase
        .from('follows')
        .delete()
        .eq('follower_id', user.id)
        .eq('following_id', targetUser.id)

      if (deleteError) return serverErrorResponse()

      return NextResponse.json({ success: true, data: { following: false } })
    }

    try {
      const admin = createAdminClient()
      const { data: follower } = await supabase
        .from('users')
        .select('username')
        .eq('id', user.id)
        .single()

      await admin.from('notifications').insert({
        user_id: targetUser.id,
        type: 'follow',
        title: 'New follower',
        message: `@${follower?.username || 'someone'} started following you`,
        related_user_id: user.id,
      })
    } catch (notificationError) {
      console.error('Follow notification failed:', notificationError)
    }

    return NextResponse.json({
      success: true,
      data: { following: true },
    })
  } catch (error) {
    return handleApiError(error)
  }
}

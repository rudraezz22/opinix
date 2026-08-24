import { NextRequest, NextResponse } from 'next/server'
import {
  getAuthenticatedUser,
  unauthorizedResponse,
  badRequestResponse,
  notFoundResponse,
  serverErrorResponse,
  forbiddenResponse,
  handleApiError,
} from '@/lib/api-auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { rateLimitRequest } from '@/lib/rate-limit'
import type { SupabaseClient } from '@supabase/supabase-js'
import { ApiResponse } from '@/types'

const COMMENT_COLUMNS = `
  id, post_id, user_id, content, created_at,
  author:users!post_comments_user_id_fkey (
    id, username,
    profiles (display_name, avatar_url)
  )
`

async function isBlockedEitherWay(
  supabase: SupabaseClient,
  userId: string,
  otherId: string
) {
  const { data } = await supabase
    .from('blocks')
    .select('id')
    .or(
      `and(blocker_id.eq.${userId},blocked_id.eq.${otherId}),and(blocker_id.eq.${otherId},blocked_id.eq.${userId})`
    )
    .maybeSingle()
  return Boolean(data)
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: postId } = await context.params
    const auth = await getAuthenticatedUser()
    if (!auth) return unauthorizedResponse()

    const { supabase } = auth

    const { data: comments, error } = await supabase
      .from('post_comments')
      .select(COMMENT_COLUMNS)
      .eq('post_id', postId)
      .order('created_at', { ascending: true })

    if (error) return serverErrorResponse()

    return NextResponse.json<ApiResponse<unknown>>({
      success: true,
      data: comments || [],
    })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: postId } = await context.params
    const rate = rateLimitRequest(request, 'comments:create', 20, 60 * 10)
    if (!rate.ok) return serverErrorResponse('You are commenting too fast. Slow down.')

    const auth = await getAuthenticatedUser()
    if (!auth) return unauthorizedResponse()

    const { supabase, user } = auth
    const body = await request.json()
    const content: unknown = body?.content

    if (typeof content !== 'string' || !content.trim()) {
      return badRequestResponse('Comment content is required')
    }
    if (content.length > 1000) return badRequestResponse('Comment too long')

    const { data: post } = await supabase
      .from('posts')
      .select('author_id')
      .eq('id', postId)
      .single()

    if (!post) return notFoundResponse('Post not found')

    if (post.author_id !== user.id) {
      const blocked = await isBlockedEitherWay(supabase, user.id, post.author_id)
      if (blocked) {
        return forbiddenResponse('You cannot comment on this post')
      }
    }

    const { data: comment, error } = await supabase
      .from('post_comments')
      .insert({
        post_id: postId,
        user_id: user.id,
        content: content.trim(),
      })
      .select(COMMENT_COLUMNS)
      .single()

    if (error || !comment) return serverErrorResponse()

    if (post.author_id !== user.id) {
      try {
        const admin = createAdminClient()
        const { data: commenter } = await supabase
          .from('users')
          .select('username')
          .eq('id', user.id)
          .single()

        await admin.from('notifications').insert({
          user_id: post.author_id,
          type: 'comment',
          title: 'New comment',
          message: `@${commenter?.username || 'someone'} commented on your post`,
          related_user_id: user.id,
          related_post_id: postId,
        })
      } catch (notificationError) {
        console.error('Comment notification failed:', notificationError)
      }
    }

    return NextResponse.json<ApiResponse<unknown>>({
      success: true,
      data: comment,
    })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: postId } = await context.params
    const auth = await getAuthenticatedUser()
    if (!auth) return unauthorizedResponse()

    const { supabase, user } = auth
    const { searchParams } = new URL(request.url)
    const commentId = searchParams.get('commentId')

    if (!commentId) return badRequestResponse('commentId is required')

    // Fetch the comment together with its post so we can authorize:
    // - comment authors can delete their own comments
    // - post authors can moderate any comment under their own posts
    const { data: comment } = await supabase
      .from('post_comments')
      .select(`
        user_id,
        post:posts!inner (author_id)
      `)
      .eq('id', commentId)
      .eq('post_id', postId)
      .single()

    if (!comment) return notFoundResponse('Comment not found')

    interface CommentWithPost {
      user_id: string
      post: { author_id: string } | { author_id: string }[] | null
    }
    const typedComment = comment as unknown as CommentWithPost
    const postAuthorId = Array.isArray(typedComment.post)
      ? typedComment.post[0]?.author_id
      : typedComment.post?.author_id

    const canDelete =
      typedComment.user_id === user.id || postAuthorId === user.id || auth.isAdmin

    if (!canDelete) {
      return NextResponse.json<ApiResponse<null>>(
        { success: false, error: 'Forbidden' },
        { status: 403 }
      )
    }

    const { error } = await supabase.from('post_comments').delete().eq('id', commentId)
    if (error) return serverErrorResponse()

    return NextResponse.json<ApiResponse<null>>({ success: true })
  } catch (error) {
    return handleApiError(error)
  }
}

import { NextRequest, NextResponse } from 'next/server'
import {
  getAuthenticatedUser,
  unauthorizedResponse,
  notFoundResponse,
  serverErrorResponse,
  handleApiError,
} from '@/lib/api-auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { rateLimitRequest } from '@/lib/rate-limit'
import { ApiResponse } from '@/types'

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: postId } = await context.params
    const auth = await getAuthenticatedUser()
    if (!auth) return unauthorizedResponse()

    const { supabase, user } = auth

    const { data: post } = await supabase
      .from('posts')
      .select('author_id')
      .eq('id', postId)
      .single()

    if (!post) return notFoundResponse('Post not found')

    // Toggle via insert-first: the UNIQUE(post_id, user_id) constraint makes
    // this race-safe. A constraint violation means it is already liked, so we
    // delete instead.
    const { error: insertError } = await supabase.from('post_likes').insert({
      post_id: postId,
      user_id: user.id,
    })

    if (insertError) {
      const { error: deleteError } = await supabase
        .from('post_likes')
        .delete()
        .eq('post_id', postId)
        .eq('user_id', user.id)

      if (deleteError) return serverErrorResponse()

      return NextResponse.json<ApiResponse<unknown>>({
        success: true,
        data: { liked: false },
      })
    }

    if (post.author_id !== user.id) {
      try {
        // Never notify a user about activity from someone they blocked.
        const admin = createAdminClient()
        const { data: blockExists } = await admin
          .from('blocks')
          .select('id')
          .or(
            `and(blocker_id.eq.${post.author_id},blocked_id.eq.${user.id}),and(blocker_id.eq.${user.id},blocked_id.eq.${post.author_id})`
          )
          .maybeSingle()

        if (!blockExists) {
          const { data: liker } = await supabase
            .from('users')
            .select('username')
            .eq('id', user.id)
            .single()

          await admin.from('notifications').insert({
            user_id: post.author_id,
            type: 'like',
            title: 'New like',
            message: `@${liker?.username || 'someone'} liked your post`,
            related_user_id: user.id,
            related_post_id: postId,
          })
        }
      } catch (notificationError) {
        console.error('Like notification failed:', notificationError)
      }
    }

    return NextResponse.json<ApiResponse<unknown>>({
      success: true,
      data: { liked: true },
    })
  } catch (error) {
    return handleApiError(error)
  }
}

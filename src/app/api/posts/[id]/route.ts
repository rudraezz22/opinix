import { NextRequest, NextResponse } from 'next/server'
import {
  getAuthenticatedUser,
  unauthorizedResponse,
  badRequestResponse,
  notFoundResponse,
  serverErrorResponse,
  handleApiError,
} from '@/lib/api-auth'
import { ApiResponse } from '@/types'
import { rateLimitRequest } from '@/lib/rate-limit'

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params
    const auth = await getAuthenticatedUser()
    if (!auth) return unauthorizedResponse()

    const { supabase, user } = auth

    const { data: post, error } = await supabase
      .from('posts')
      .select(`
        id, content, image_url, author_id, created_at, updated_at,
        author:users!posts_author_id_fkey (
          id, username,
          profiles (display_name, avatar_url)
        ),
        post_likes (id, user_id),
        post_comments (
          id, content, created_at, user_id,
          author:users!post_comments_user_id_fkey (
            id, username,
            profiles (display_name, avatar_url)
          )
        )
      `)
      .eq('id', id)
      .single()

    if (error || !post) return notFoundResponse('Post not found')

    const { data: saved } = await supabase
      .from('saved_posts')
      .select('id')
      .eq('post_id', id)
      .eq('user_id', user.id)
      .maybeSingle()

    return NextResponse.json({
      success: true,
      data: {
        ...post,
        like_count: post.post_likes?.length || 0,
        comment_count: post.post_comments?.length || 0,
        is_liked:
          post.post_likes?.some((l: { user_id: string }) => l.user_id === user.id) || false,
        is_saved: Boolean(saved),
      },
    })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params
    const rate = rateLimitRequest(request, 'posts:update', 20, 60 * 10)
    if (!rate.ok) return serverErrorResponse('Too many requests')

    const auth = await getAuthenticatedUser()
    if (!auth) return unauthorizedResponse()

    const { supabase, user } = auth
    const body = await request.json()
    const content: unknown = body?.content

    if (typeof content !== 'string' || !content.trim()) {
      return badRequestResponse('Content is required')
    }
    if (content.length > 2000) {
      return badRequestResponse('Content must be under 2000 characters')
    }

    const { data: existing } = await supabase
      .from('posts')
      .select('author_id')
      .eq('id', id)
      .single()

    if (!existing) return notFoundResponse('Post not found')
    if (existing.author_id !== user.id) {
      return NextResponse.json<ApiResponse<null>>(
        { success: false, error: 'Forbidden' },
        { status: 403 }
      )
    }

    const { data: post, error } = await supabase
      .from('posts')
      .update({ content: content.trim(), updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single()

    if (error) return serverErrorResponse()

    return NextResponse.json<ApiResponse<unknown>>({ success: true, data: post })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params
    const auth = await getAuthenticatedUser()
    if (!auth) return unauthorizedResponse()

    const { supabase, user } = auth

    const { data: existing } = await supabase
      .from('posts')
      .select('author_id, image_url')
      .eq('id', id)
      .single()

    if (!existing) return notFoundResponse('Post not found')

    const isModerator = auth.isAdmin
    if (existing.author_id !== user.id && !isModerator) {
      return NextResponse.json<ApiResponse<null>>(
        { success: false, error: 'Forbidden' },
        { status: 403 }
      )
    }

    // Delete the stored image first so no orphaned files remain.
    if (existing.image_url) {
      try {
        const imageUrl = new URL(existing.image_url)
        const objectPath = decodeURIComponent(imageUrl.pathname).replace(
          /^.*\/object\/public\//,
          ''
        )
        if (objectPath) {
          const { createAdminClient } = await import('@/lib/supabase/admin')
          const admin = createAdminClient()
          await admin.storage.from(objectPath.split('/')[0]).remove([objectPath.split('/').slice(1).join('/')])
        }
      } catch (storageError) {
        console.error('Failed to delete post image:', storageError)
      }
    }

    const { error } = await supabase.from('posts').delete().eq('id', id)
    if (error) return serverErrorResponse()

    return NextResponse.json<ApiResponse<null>>({ success: true })
  } catch (error) {
    return handleApiError(error)
  }
}

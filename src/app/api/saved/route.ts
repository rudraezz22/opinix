import { NextRequest, NextResponse } from 'next/server'
import {
  getAuthenticatedUser,
  unauthorizedResponse,
  badRequestResponse,
  notFoundResponse,
  serverErrorResponse,
  handleApiError,
} from '@/lib/api-auth'
import { parsePagination } from '@/lib/validation'
import { rateLimitRequest } from '@/lib/rate-limit'

export async function GET(request: NextRequest) {
  try {
    const auth = await getAuthenticatedUser()
    if (!auth) return unauthorizedResponse()

    const { supabase, user } = auth
    const { searchParams } = new URL(request.url)
    const { page, limit, offset } = parsePagination(searchParams)

    const { data: savedRows, error, count } = await supabase
      .from('saved_posts')
      .select(
        `
        post_id, created_at,
        post:posts!saved_posts_post_id_fkey (
          id, content, image_url, author_id, created_at, updated_at,
          author:users!posts_author_id_fkey (
            id, username,
            profiles (display_name, avatar_url)
          ),
          post_likes (id, user_id),
          post_comments (id)
        )
      `,
        { count: 'exact' }
      )
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    if (error) {
      console.error('Fetch saved posts error:', error)
      return serverErrorResponse()
    }

    const posts = (savedRows || [])
      .map((row) => Array.isArray(row.post) ? row.post[0] : row.post)
      .filter(Boolean)
      .map((post) => ({
        ...post,
        like_count: post.post_likes?.length || 0,
        comment_count: post.post_comments?.length || 0,
        is_liked:
          post.post_likes?.some((l: { user_id: string }) => l.user_id === user.id) || false,
        is_saved: true,
        post_likes: undefined,
        post_comments: undefined,
      }))

    return NextResponse.json({
      success: true,
      data: {
        posts,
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

export async function POST(request: NextRequest) {
  try {
    const rate = rateLimitRequest(request, 'saved:toggle', 60, 60 * 10)
    if (!rate.ok) return serverErrorResponse('Too many requests. Please slow down.')

    const auth = await getAuthenticatedUser()
    if (!auth) return unauthorizedResponse()

    const { supabase, user } = auth
    const body = await request.json().catch(() => null) as { postId?: string } | null
    const postId = body?.postId

    if (typeof postId !== 'string' || !postId) {
      return badRequestResponse('postId is required')
    }

    const { data: post } = await supabase.from('posts').select('id').eq('id', postId).single()
    if (!post) return notFoundResponse('Post not found')

    // Race-safe toggle using the UNIQUE(post_id, user_id) constraint.
    const { error: insertError } = await supabase
      .from('saved_posts')
      .insert({ post_id: postId, user_id: user.id })

    if (insertError) {
      const { error: deleteError } = await supabase
        .from('saved_posts')
        .delete()
        .eq('post_id', postId)
        .eq('user_id', user.id)

      if (deleteError) return serverErrorResponse()
      return NextResponse.json({ success: true, data: { saved: false } })
    }

    return NextResponse.json({ success: true, data: { saved: true } })
  } catch (error) {
    return handleApiError(error)
  }
}

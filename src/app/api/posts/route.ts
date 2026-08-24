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
import type { SupabaseClient } from '@supabase/supabase-js'
import { ApiResponse } from '@/types'

const POST_LIST_COLUMNS = `
  id, content, image_url, author_id, created_at, updated_at,
  author:users!posts_author_id_fkey (
    id, username,
    profiles (display_name, avatar_url)
  )
`

async function getBlockedUserIds(supabase: SupabaseClient, userId: string) {
  const { data } = await supabase
    .from('blocks')
    .select('blocker_id, blocked_id')
    .or(`blocker_id.eq.${userId},blocked_id.eq.${userId}`)

  if (!data) return []
  return data.map((row: { blocker_id: string; blocked_id: string }) =>
    row.blocker_id === userId ? row.blocked_id : row.blocker_id
  )
}

export async function GET(request: NextRequest) {
  try {
    const auth = await getAuthenticatedUser()
    if (!auth) return unauthorizedResponse()

    const { supabase, user } = auth
    const { searchParams } = new URL(request.url)
    const { page, limit, offset } = parsePagination(searchParams)
    const feedType = searchParams.get('type') || 'following'
    const username = searchParams.get('username')

    let authorIds: string[] | null = null
    let excludedAuthorIds: string[] = []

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
      authorIds = [targetUser.id]
    } else {
      excludedAuthorIds = await getBlockedUserIds(supabase, user.id)

      if (feedType === 'following') {
        const { data: following } = await supabase
          .from('follows')
          .select('following_id')
          .eq('follower_id', user.id)

        authorIds = [user.id, ...(following?.map((f) => f.following_id) || [])].filter(
          (id) => !excludedAuthorIds.includes(id)
        )

        if (authorIds.length === 0) {
          return NextResponse.json({
            success: true,
            data: {
              posts: [],
              pagination: { page, limit, total: 0, totalPages: 0 },
            },
          })
        }
      }
    }

    let query = supabase
      .from('posts')
      .select(POST_LIST_COLUMNS, { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    if (authorIds) {
      query = query.in('author_id', authorIds)
    } else if (excludedAuthorIds.length > 0) {
      query = query.not('author_id', 'in', `(${excludedAuthorIds.join(',')})`)
    }

    const { data: posts, error, count } = await query

    if (error) {
      console.error('Fetch posts error:', error)
      return serverErrorResponse()
    }

    const pagePosts = posts || []
    const postIds = pagePosts.map((p) => p.id as string)

    let likedIds = new Set<string>()
    let savedIds = new Set<string>()
    const likeCounts = new Map<string, number>()
    const commentCounts = new Map<string, number>()

    if (postIds.length > 0) {
      const [likesRes, commentsRes, savedRes] = await Promise.all([
        supabase.from('post_likes').select('post_id, user_id').in('post_id', postIds),
        supabase.from('post_comments').select('post_id').in('post_id', postIds),
        supabase.from('saved_posts').select('post_id').in('post_id', postIds).eq('user_id', user.id),
      ])

      for (const like of likesRes.data ?? []) {
        likeCounts.set(like.post_id, (likeCounts.get(like.post_id) ?? 0) + 1)
        if (like.user_id === user.id) likedIds.add(like.post_id)
      }
      for (const comment of commentsRes.data ?? []) {
        commentCounts.set(comment.post_id, (commentCounts.get(comment.post_id) ?? 0) + 1)
      }
      for (const saved of savedRes.data ?? []) {
        savedIds.add(saved.post_id)
      }
    }

    const enriched = pagePosts.map((post) => ({
      ...post,
      like_count: likeCounts.get(post.id) ?? 0,
      comment_count: commentCounts.get(post.id) ?? 0,
      is_liked: likedIds.has(post.id),
      is_saved: savedIds.has(post.id),
    }))

    return NextResponse.json<ApiResponse<unknown>>({
      success: true,
      data: {
        posts: enriched,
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
    const rate = rateLimitRequest(request, 'posts:create', 10, 60 * 10)
    if (!rate.ok) {
      return NextResponse.json(
        { success: false, error: 'Too many posts created. Please wait a bit.' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil(rate.retryAfter)) } }
      )
    }

    const auth = await getAuthenticatedUser()
    if (!auth) return unauthorizedResponse()

    const { supabase, user } = auth
    const body = await request.json()
    const content: unknown = body?.content
    const imageUrl: unknown = body?.image_url

    if ((typeof content !== 'string' || !content.trim()) && !imageUrl) {
      return badRequestResponse('Post must have text or an image')
    }

    if (typeof content === 'string' && content.length > 2000) {
      return badRequestResponse('Content must be under 2000 characters')
    }

    if (imageUrl != null && typeof imageUrl !== 'string') {
      return badRequestResponse('Invalid image')
    }

    const { data: post, error } = await supabase
      .from('posts')
      .insert({
        content: typeof content === 'string' ? content.trim() : '',
        image_url: typeof imageUrl === 'string' ? imageUrl : null,
        author_id: user.id,
      })
      .select(POST_LIST_COLUMNS)
      .single()

    if (error || !post) {
      console.error('Create post error:', error)
      return serverErrorResponse('Failed to create post')
    }

    return NextResponse.json({
      success: true,
      data: { ...post, like_count: 0, comment_count: 0, is_liked: false, is_saved: false },
    })
  } catch (error) {
    return handleApiError(error)
  }
}

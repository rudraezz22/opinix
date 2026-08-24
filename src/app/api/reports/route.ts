import { NextRequest, NextResponse } from 'next/server'
import {
  getAuthenticatedUser,
  unauthorizedResponse,
  badRequestResponse,
  serverErrorResponse,
  handleApiError,
} from '@/lib/api-auth'
import { sanitizeText } from '@/lib/validation'
import { rateLimitRequest } from '@/lib/rate-limit'

const REASONS = ['spam', 'harassment', 'inappropriate', 'violence', 'misinformation', 'other']

export async function POST(request: NextRequest) {
  try {
    const rate = rateLimitRequest(request, 'reports:create', 10, 60 * 60)
    if (!rate.ok) return serverErrorResponse('Too many reports submitted. Please try later.')

    const auth = await getAuthenticatedUser()
    if (!auth) return unauthorizedResponse()

    const { supabase, user } = auth
    const body = await request.json().catch(() => null) as
      | { targetType?: string; targetId?: string; reason?: string; details?: string }
      | null

    const targetType = body?.targetType
    const targetId = body?.targetId
    const reason = body?.reason

    if (!['post', 'comment', 'user'].includes(String(targetType))) {
      return badRequestResponse('Invalid report target type')
    }
    if (typeof targetId !== 'string' || !targetId) {
      return badRequestResponse('Report target is required')
    }

    // Verify the reported content actually exists.
    if (targetType === 'post') {
      const { data } = await supabase.from('posts').select('id').eq('id', targetId).single()
      if (!data) return badRequestResponse('Post not found')
    } else if (targetType === 'comment') {
      const { data } = await supabase.from('post_comments').select('id').eq('id', targetId).single()
      if (!data) return badRequestResponse('Comment not found')
    } else {
      const { data } = await supabase.from('users').select('id').eq('id', targetId).single()
      if (!data) return badRequestResponse('User not found')
    }

    const cleanReason =
      typeof reason === 'string' && REASONS.includes(reason) ? reason : 'other'

    const { error } = await supabase.from('reports').insert({
      reporter_id: user.id,
      target_type: targetType,
      target_id: targetId,
      reason: cleanReason,
      details:
        typeof body?.details === 'string' ? sanitizeText(body.details, 500) : null,
    })

    if (error) return serverErrorResponse()

    return NextResponse.json({ success: true })
  } catch (error) {
    return handleApiError(error)
  }
}

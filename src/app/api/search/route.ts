import { NextRequest, NextResponse } from 'next/server'
import {
  getAuthenticatedUser,
  unauthorizedResponse,
  badRequestResponse,
  tooManyRequestsResponse,
  handleApiError,
} from '@/lib/api-auth'
import { sanitizeText } from '@/lib/validation'
import { rateLimitRequest } from '@/lib/rate-limit'

export async function GET(request: NextRequest) {
  try {
    const rate = rateLimitRequest(request, 'search', 60, 60)
    if (!rate.ok) return tooManyRequestsResponse(rate.retryAfter)

    const auth = await getAuthenticatedUser()
    if (!auth) return unauthorizedResponse()

    const { supabase } = auth
    const { searchParams } = new URL(request.url)
    const query = sanitizeText(searchParams.get('q'), 50)

    if (query.length < 2) {
      return badRequestResponse('Search query must be at least 2 characters')
    }

    const pattern = `%${query}%`

    // Users ranked: exact username match first, then prefix, then substring.
    const { data: users, error: usersError } = await supabase
      .from('users')
      .select(`
        id, username,
        profiles (display_name, avatar_url, bio)
      `)
      .or(`username.ilike.${pattern},profiles.display_name.ilike.${pattern}`)
      .limit(20)

    if (usersError) {
      console.error('User search error:', usersError)
      return handleApiError(usersError)
    }

    const { data: dilemmas, error: dilemmasError } = await supabase
      .from('dilemmas')
      .select(`
        id, question, choices, category, created_at,
        response_count:responses (count)
      `)
      .ilike('question', pattern)
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(10)

    if (dilemmasError) {
      console.error('Dilemma search error:', dilemmasError)
    }

    const lowerQuery = query.toLowerCase()
    const rankedUsers = (users || []).sort((a, b) => {
      const aExact = a.username === query ? 0 : a.username.startsWith(query) ? 1 : 2
      const bExact = b.username === query ? 0 : b.username.startsWith(query) ? 1 : 2
      return aExact - bExact
    })

    return NextResponse.json({
      success: true,
      data: {
        query: lowerQuery,
        users: rankedUsers,
        dilemmas: (dilemmas || []).map((d) => ({
          id: d.id,
          question: d.question,
          choices: d.choices,
          category: d.category,
          created_at: d.created_at,
          totalVotes: Array.isArray(d.response_count)
            ? d.response_count.length
            : d.response_count ?? 0,
        })),
      },
    })
  } catch (error) {
    return handleApiError(error)
  }
}

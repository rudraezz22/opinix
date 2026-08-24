import { NextRequest, NextResponse } from 'next/server'
import {
  getAuthenticatedUser,
  unauthorizedResponse,
  badRequestResponse,
  serverErrorResponse,
  handleApiError,
} from '@/lib/api-auth'
import { parsePagination } from '@/lib/validation'
import { rateLimitRequest } from '@/lib/rate-limit'
import { ApiResponse, CreateDilemmaInput } from '@/types'

function calculateChoiceVotes(responses: { choice_index: number }[], choiceCount: number): number[] {
  const votes = new Array(choiceCount).fill(0)
  responses.forEach((response) => {
    if (response.choice_index >= 0 && response.choice_index < choiceCount) {
      votes[response.choice_index]++
    }
  })
  return votes
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const { page, limit, offset } = parsePagination(searchParams, 10)
    const category = searchParams.get('category')

    const auth = await getAuthenticatedUser()
    const supabase = auth?.supabase ?? (await (await import('@/lib/supabase/server')).createClient())

    let query = supabase
      .from('dilemmas')
      .select(`
        *,
        author:users!dilemmas_author_id_fkey (
          id, username,
          profiles (display_name, avatar_url)
        ),
        responses (choice_index)
      `, { count: 'exact' })
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    if (category && category !== 'all') {
      query = query.eq('category', category)
    }

    const { data: dilemmas, error, count } = await query

    if (error) {
      console.error('Get dilemmas error:', error)
      return serverErrorResponse()
    }

    const dilemmasWithStats = (dilemmas || []).map((dilemma: { id: string; is_anonymous?: boolean; author?: unknown; choices: string[]; responses?: { choice_index: number }[] | null }) => ({
      ...dilemma,
      author: dilemma.is_anonymous ? null : dilemma.author,
      stats: {
        totalVotes: dilemma.responses?.length || 0,
        choiceVotes: calculateChoiceVotes(
          dilemma.responses || [],
          dilemma.choices?.length || 2
        ),
      },
      responses: undefined,
    }))

    return NextResponse.json<ApiResponse<unknown>>({
      success: true,
      data: {
        dilemmas: dilemmasWithStats,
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
    const rate = rateLimitRequest(request, 'dilemmas:create', 10, 60 * 10)
    if (!rate.ok) return serverErrorResponse('Too many dilemmas created. Please wait a bit.')

    const auth = await getAuthenticatedUser()
    if (!auth) return unauthorizedResponse()

    const { supabase, user } = auth
    const body = (await request.json()) as CreateDilemmaInput
    const { question, choices, category, isAnonymous } = body ?? {}

    if (typeof question !== 'string' || !question.trim() || !Array.isArray(choices) || choices.length < 2) {
      return badRequestResponse('Question and at least 2 choices required')
    }
    if (question.length > 300) {
      return badRequestResponse('Question must be under 300 characters')
    }
    if (choices.length > 6) {
      return badRequestResponse('Maximum 6 choices allowed')
    }

    const cleanedChoices: string[] = []
    for (const choice of choices) {
      if (typeof choice !== 'string') return badRequestResponse('Invalid choice')
      const cleaned = choice.trim().slice(0, 120)
      if (!cleaned) return badRequestResponse('Choices cannot be empty')
      cleanedChoices.push(cleaned)
    }

    const cleanCategory = typeof category === 'string' && category.trim()
      ? category.trim().slice(0, 30).toLowerCase()
      : 'general'

    const { data: dilemma, error } = await supabase
      .from('dilemmas')
      .insert({
        question: question.trim(),
        choices: cleanedChoices,
        category: cleanCategory,
        is_anonymous: isAnonymous === true,
        author_id: user.id,
      })
      .select(`
        *,
        author:users!dilemmas_author_id_fkey (
          id, username,
          profiles (display_name, avatar_url)
        )
      `)
      .single()

    if (error) {
      console.error('Create dilemma error:', error)
      return serverErrorResponse()
    }

    return NextResponse.json<ApiResponse<unknown>>({
      success: true,
      data: {
        ...dilemma,
        stats: { totalVotes: 0, choiceVotes: new Array(cleanedChoices.length).fill(0) },
      },
    })
  } catch (error) {
    return handleApiError(error)
  }
}

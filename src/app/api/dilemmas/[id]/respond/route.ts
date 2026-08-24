import { NextRequest, NextResponse } from 'next/server'
import {
  getAuthenticatedUser,
  unauthorizedResponse,
  badRequestResponse,
  notFoundResponse,
  serverErrorResponse,
  handleApiError,
} from '@/lib/api-auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { rateLimitRequest } from '@/lib/rate-limit'
import type { SupabaseClient } from '@supabase/supabase-js'
import { analyzeResponse, PERSONALITY_TRAITS } from '@/lib/personality-supabase'
import { ApiResponse } from '@/types'

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: dilemmaId } = await context.params
    const rate = rateLimitRequest(request, 'dilemmas:respond', 60, 60 * 10)
    if (!rate.ok) return serverErrorResponse('Too many responses. Please slow down.')

    const auth = await getAuthenticatedUser()
    if (!auth) return unauthorizedResponse()

    const { supabase, user } = auth
    const { choiceIndex } = await request.json()

    if (typeof choiceIndex !== 'number' || choiceIndex < 0) {
      return badRequestResponse('Invalid choice index')
    }

    const { data: dilemma } = await supabase
      .from('dilemmas')
      .select('*')
      .eq('id', dilemmaId)
      .eq('is_active', true)
      .single()

    if (!dilemma) return notFoundResponse('Dilemma not found or inactive')
    if (choiceIndex >= dilemma.choices.length) {
      return badRequestResponse('Choice index out of range')
    }

    const { data: existing } = await supabase
      .from('responses')
      .select('id')
      .eq('user_id', user.id)
      .eq('dilemma_id', dilemmaId)
      .maybeSingle()

    if (existing) return badRequestResponse('Already responded to this dilemma')

    const { data: response, error } = await supabase
      .from('responses')
      .insert({
        choice_index: choiceIndex,
        user_id: user.id,
        dilemma_id: dilemmaId,
      })
      .select()
      .single()

    if (error) return serverErrorResponse()

    await updatePersonalityTraits(supabase, user.id, dilemma.question, choiceIndex, dilemma.choices)

    const { data: allResponses } = await supabase
      .from('responses')
      .select('choice_index')
      .eq('dilemma_id', dilemmaId)

    const totalCount = allResponses?.length || 1
    const choiceCount = allResponses?.filter((r) => r.choice_index === choiceIndex).length || 1
    const isRare = totalCount > 10 && choiceCount / totalCount < 0.1

    if (isRare) {
      try {
        const admin = createAdminClient()
        await admin.from('notifications').insert({
          user_id: user.id,
          type: 'rare_answer',
          title: 'Rare Answer!',
          message: `Only ${Math.round((choiceCount / totalCount) * 100)}% of people chose your answer!`,
          related_dilemma_id: dilemmaId,
        })
      } catch {
        // Non-critical
      }
    }

    return NextResponse.json<ApiResponse<unknown>>({
      success: true,
      data: {
        response,
        isRare,
        stats: {
          totalVotes: totalCount,
          choicePercentage: Math.round((choiceCount / totalCount) * 100),
          choiceVotes: calculateChoiceVotes(allResponses || [], dilemma.choices.length),
        },
      },
    })
  } catch (error) {
    return handleApiError(error)
  }
}

function calculateChoiceVotes(
  responses: { choice_index: number }[],
  choiceCount: number
): number[] {
  const votes = new Array(choiceCount).fill(0)
  responses.forEach((r) => {
    if (r.choice_index >= 0 && r.choice_index < choiceCount) votes[r.choice_index]++
  })
  return votes
}

async function updatePersonalityTraits(
  supabase: SupabaseClient,
  userId: string,
  question: string,
  choiceIndex: number,
  choices: string[]
) {
  const analysis = analyzeResponse(question, choiceIndex, choices)

  for (const [traitKey, score] of Object.entries(analysis.traits)) {
    const traitName = PERSONALITY_TRAITS[traitKey as keyof typeof PERSONALITY_TRAITS].name

    const { data: existing } = await supabase
      .from('personality_traits')
      .select('score, confidence')
      .eq('user_id', userId)
      .eq('trait', traitName)
      .maybeSingle()

    const newScore = existing
      ? Math.min(1, existing.score + score * analysis.confidence * 0.1)
      : score * analysis.confidence

    await supabase.from('personality_traits').upsert(
      {
        user_id: userId,
        trait: traitName,
        score: newScore,
        confidence: Math.min(analysis.confidence, 1),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,trait' }
    )
  }
}

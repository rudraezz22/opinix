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

export async function GET() {
  try {
    const auth = await getAuthenticatedUser()
    if (!auth) return unauthorizedResponse()

    const { supabase, user } = auth

    const { data, error } = await supabase
      .from('mutual_dilemmas')
      .select(`
        id, status, sender_response, receiver_response, created_at,
        sender:users!mutual_dilemmas_sender_id_fkey (id, username),
        receiver:users!mutual_dilemmas_receiver_id_fkey (id, username),
        dilemma:dilemmas (id, question, choices)
      `)
      .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
      .order('created_at', { ascending: false })
      .limit(50)

    if (error) return serverErrorResponse()

    return NextResponse.json({ success: true, data: data || [] })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function POST(request: NextRequest) {
  try {
    const rate = rateLimitRequest(request, 'mutual-dilemmas:create', 10, 60 * 60)
    if (!rate.ok) {
      return serverErrorResponse('Too many challenges sent. Please wait a while.')
    }

    const auth = await getAuthenticatedUser()
    if (!auth) return unauthorizedResponse()

    const { supabase, user } = auth
    const body = await request.json().catch(() => null) as
      | { username?: string; dilemmaId?: string }
      | null

    if (typeof body?.username !== 'string' || !body.username) {
      return badRequestResponse('Recipient is required')
    }
    if (typeof body?.dilemmaId !== 'string' || !body.dilemmaId) {
      return badRequestResponse('Choose one of your answered dilemmas to send')
    }

    // Sender must have answered the dilemma themselves.
    const { data: ownResponse } = await supabase
      .from('responses')
      .select('choice_index')
      .eq('dilemma_id', body.dilemmaId)
      .eq('user_id', user.id)
      .maybeSingle()

    if (!ownResponse) {
      return badRequestResponse('You can only send dilemmas you have answered yourself')
    }

    const { data: target } = await supabase
      .from('users')
      .select('id')
      .eq('username', body.username)
      .single()

    if (!target) return notFoundResponse('User not found')
    if (target.id === user.id) return badRequestResponse('You cannot challenge yourself')

    const { data: targetProfile } = await supabase
      .from('profiles')
      .select('allow_dms, is_public')
      .eq('user_id', target.id)
      .single()

    if (targetProfile && !targetProfile.allow_dms) {
      return forbiddenResponse('This user does not accept dilemma challenges')
    }

    const { data: blockRow } = await supabase
      .from('blocks')
      .select('id')
      .or(
        `and(blocker_id.eq.${user.id},blocked_id.eq.${target.id}),and(blocker_id.eq.${target.id},blocked_id.eq.${user.id})`
      )
      .maybeSingle()

    if (blockRow) return forbiddenResponse('You cannot challenge this user')

    // Avoid duplicate pending challenges between the same pair + dilemma.
    const { data: existing } = await supabase
      .from('mutual_dilemmas')
      .select('id, status')
      .eq('sender_id', user.id)
      .eq('receiver_id', target.id)
      .eq('dilemma_id', body.dilemmaId)
      .in('status', ['pending'])
      .maybeSingle()

    if (existing) {
      return badRequestResponse('You already have a pending challenge with this dilemma')
    }

    const { error } = await supabase.from('mutual_dilemmas').insert({
      sender_id: user.id,
      receiver_id: target.id,
      dilemma_id: body.dilemmaId,
      status: 'pending',
    })

    if (error) return serverErrorResponse()

    try {
      const admin = createAdminClient()
      const { data: sender } = await supabase
        .from('users')
        .select('username')
        .eq('id', user.id)
        .single()

      await admin.from('notifications').insert({
        user_id: target.id,
        type: 'dm_request',
        title: 'New dilemma challenge',
        message: `@${sender?.username || 'someone'} sent you a dilemma challenge`,
        related_user_id: user.id,
        related_dilemma_id: body.dilemmaId,
      })
    } catch (notificationError) {
      console.error('Challenge notification failed:', notificationError)
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await getAuthenticatedUser()
    if (!auth) return unauthorizedResponse()

    const { supabase, user } = auth
    const body = await request.json().catch(() => null) as
      | { id?: string; action?: string; choiceIndex?: number }
      | null

    const id = body?.id
    const action = body?.action

    if (typeof id !== 'string' || !id) return badRequestResponse('id is required')
    if (!['accept', 'decline', 'respond'].includes(String(action))) {
      return badRequestResponse('Invalid action')
    }

    const { data: challenge } = await supabase
      .from('mutual_dilemmas')
      .select('*')
      .eq('id', id)
      .single()

    if (!challenge) return notFoundResponse('Challenge not found')

    const isSender = challenge.sender_id === user.id
    const isReceiver = challenge.receiver_id === user.id
    if (!isSender && !isReceiver) return forbiddenResponse()

    if (action === 'accept' && isReceiver && challenge.status === 'pending') {
      const { error } = await supabase
        .from('mutual_dilemmas')
        .update({ status: 'accepted', updated_at: new Date().toISOString() })
        .eq('id', id)
      if (error) return serverErrorResponse()
      return NextResponse.json({ success: true })
    }

    if (action === 'decline' && isReceiver && challenge.status === 'pending') {
      const { error } = await supabase
        .from('mutual_dilemmas')
        .update({ status: 'declined', updated_at: new Date().toISOString() })
        .eq('id', id)
      if (error) return serverErrorResponse()
      return NextResponse.json({ success: true })
    }

    if (action === 'respond') {
      const choiceIndex = body?.choiceIndex
      if (typeof choiceIndex !== 'number' || choiceIndex < 0) {
        return badRequestResponse('choiceIndex must be a non-negative number')
      }

      const column = isSender ? 'sender_response' : 'receiver_response'
      const otherColumn = isSender ? 'receiver_response' : 'sender_response'

      const update: Record<string, unknown> = { updated_at: new Date().toISOString() }
      update[column] = choiceIndex

      // When both sides have responded, mark the challenge complete so both
      // answers become visible to each other.
      if (challenge[otherColumn] !== null) {
        update.status = 'completed'
      }

      const { error } = await supabase
        .from('mutual_dilemmas')
        .update(update)
        .eq('id', id)

      if (error) return serverErrorResponse()
      return NextResponse.json({ success: true })
    }

    return forbiddenResponse()
  } catch (error) {
    return handleApiError(error)
  }
}

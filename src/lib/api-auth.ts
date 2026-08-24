import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import type { SupabaseClient, User } from '@supabase/supabase-js'

export interface AuthContext {
  supabase: SupabaseClient
  user: User
  isAdmin: boolean
}

export async function getAuthenticatedUser(): Promise<AuthContext | null> {
  const supabase = await createClient()
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error || !user) return null

  // Enforce suspension: suspended users can only read their own session state.
  const { data: userRow } = await supabase
    .from('users')
    .select('username, is_admin, is_suspended')
    .eq('id', user.id)
    .single()

  if (userRow?.is_suspended) {
    throw new SuspendedUserError(user.id, userRow.username ?? null)
  }

  return {
    supabase,
    user,
    isAdmin:
      userRow?.is_admin === true ||
      (process.env.ADMIN_USER_IDS ?? '')
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean)
        .includes(user.id),
  }
}

export class SuspendedUserError extends Error {
  userId: string
  username: string | null

  constructor(userId: string, username: string | null) {
    super('Account suspended')
    this.name = 'SuspendedUserError'
    this.userId = userId
    this.username = username
  }
}

export function isSuspendedUserError(error: unknown): error is SuspendedUserError {
  return error instanceof SuspendedUserError
}

export function unauthorizedResponse() {
  return NextResponse.json(
    { success: false, error: 'Unauthorized' },
    { status: 401 }
  )
}

export function forbiddenResponse(message = 'Forbidden') {
  return NextResponse.json(
    { success: false, error: message },
    { status: 403 }
  )
}

export function badRequestResponse(message: string) {
  return NextResponse.json(
    { success: false, error: message },
    { status: 400 }
  )
}

export function notFoundResponse(message = 'Not found') {
  return NextResponse.json(
    { success: false, error: message },
    { status: 404 }
  )
}

export function serverErrorResponse(message = 'Internal server error') {
  return NextResponse.json(
    { success: false, error: message },
    { status: 500 }
  )
}

export function tooManyRequestsResponse(retryAfterSeconds: number) {
  return NextResponse.json(
    { success: false, error: 'Too many requests. Please slow down.' },
    {
      status: 429,
      headers: { 'Retry-After': String(Math.ceil(retryAfterSeconds)) },
    }
  )
}

export function handleApiError(error: unknown) {
  if (isSuspendedUserError(error)) {
    return forbiddenResponse(
      'Your account has been suspended. Contact support if you believe this is a mistake.'
    )
  }
  console.error('API error:', error)
  return serverErrorResponse()
}

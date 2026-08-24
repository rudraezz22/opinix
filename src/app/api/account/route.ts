import { NextRequest, NextResponse } from 'next/server'
import {
  getAuthenticatedUser,
  badRequestResponse,
  serverErrorResponse,
  handleApiError,
} from '@/lib/api-auth'
import { createAdminClient } from '@/lib/supabase/admin'

export async function DELETE(request: NextRequest) {
  try {
    const auth = await getAuthenticatedUser()
    if (!auth) return NextResponse.json({ success: false }, { status: 401 })

    const body = await request.json().catch(() => null) as { confirm?: string } | null
    if (body?.confirm !== 'DELETE') {
      return badRequestResponse('Type DELETE to confirm account deletion')
    }

    const admin = createAdminClient()

    // Sign out first so session cookies are cleared through the SSR client.
    await auth.supabase.auth.signOut()

    // auth.users cascade deletes the public.users row (FK in migration 002),
    // which cascades to profiles, posts, likes, comments, follows, responses,
    // notifications, blocks and reports.
    const { error } = await admin.auth.admin.deleteUser(auth.user.id)

    if (error) {
      console.error('Account deletion error:', error)
      return serverErrorResponse('Failed to delete account')
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    return handleApiError(error)
  }
}

import { NextRequest, NextResponse } from 'next/server'
import {
  getAuthenticatedUser,
  unauthorizedResponse,
  badRequestResponse,
  notFoundResponse,
  serverErrorResponse,
  handleApiError,
} from '@/lib/api-auth'
import { USERNAME_REGEX, isHexColor, sanitizeMultilineText, sanitizeText } from '@/lib/validation'
import { rateLimitRequest } from '@/lib/rate-limit'

const USER_COLUMNS = `
  id, username, created_at,
  profiles (display_name, bio, avatar_url, theme, primary_color, font_family,
            profile_effect, is_public, show_compatibility, allow_dms)
`

const THEMES = ['dark', 'light', 'midnight', 'sepia']
const FONTS = ['default', 'serif', 'mono']
const EFFECTS = ['none', 'subtle']

export async function GET() {
  try {
    const auth = await getAuthenticatedUser()
    if (!auth) return unauthorizedResponse()

    const { supabase, user } = auth

    const { data: userRecord } = await supabase
      .from('users')
      .select(USER_COLUMNS)
      .eq('id', user.id)
      .single()

    if (!userRecord) {
      return notFoundResponse('User not found')
    }

    return NextResponse.json({ success: true, data: userRecord })
  } catch (error) {
    return handleApiError(error)
  }
}

export async function PUT(request: NextRequest) {
  try {
    const rate = rateLimitRequest(request, 'users:update', 30, 60 * 10)
    if (!rate.ok) return serverErrorResponse('Too many requests. Please slow down.')

    const auth = await getAuthenticatedUser()
    if (!auth) return unauthorizedResponse()

    const { supabase, user } = auth
    const updates = await request.json().catch(() => null)

    if (!updates || typeof updates !== 'object') {
      return badRequestResponse('Invalid request body')
    }
    const body = updates as Record<string, unknown>

    let usernameChanged = false
    if (typeof body.username === 'string' && body.username) {
      const normalized = body.username.toLowerCase().trim()
      if (!USERNAME_REGEX.test(normalized)) {
        return badRequestResponse(
          'Username must be 3-30 characters: lowercase letters, numbers and underscores only'
        )
      }
      usernameChanged = true
    }

    // Profile field validation. Only whitelisted fields are accepted.
    const profileUpdates: Record<string, unknown> = { updated_at: new Date().toISOString() }

    if (body.display_name !== undefined) {
      profileUpdates.display_name = sanitizeText(body.display_name, 50)
    }
    if (body.bio !== undefined) {
      profileUpdates.bio = sanitizeMultilineText(body.bio, 300)
    }
    if (body.avatar_url !== undefined) {
      if (body.avatar_url !== null && typeof body.avatar_url !== 'string') {
        return badRequestResponse('Invalid avatar URL')
      }
      profileUpdates.avatar_url = body.avatar_url
    }
    if (body.theme !== undefined) {
      if (!THEMES.includes(String(body.theme))) return badRequestResponse('Unknown theme')
      profileUpdates.theme = body.theme
    }
    if (body.primary_color !== undefined) {
      if (!isHexColor(body.primary_color)) return badRequestResponse('Invalid color')
      profileUpdates.primary_color = body.primary_color
    }
    if (body.font_family !== undefined) {
      if (!FONTS.includes(String(body.font_family))) return badRequestResponse('Unknown font')
      profileUpdates.font_family = body.font_family
    }
    if (body.profile_effect !== undefined) {
      if (!EFFECTS.includes(String(body.profile_effect))) return badRequestResponse('Unknown effect')
      profileUpdates.profile_effect = body.profile_effect
    }
    for (const flag of ['is_public', 'show_compatibility', 'allow_dms'] as const) {
      if (body[flag] !== undefined) {
        if (typeof body[flag] !== 'boolean') return badRequestResponse(`Invalid value for ${flag}`)
        profileUpdates[flag] = body[flag]
      }
    }

    if (usernameChanged) {
      const normalized = (body.username as string).toLowerCase().trim()
      const { error: usernameError } = await supabase
        .from('users')
        .update({ username: normalized, updated_at: new Date().toISOString() })
        .eq('id', user.id)

      if (usernameError) {
        if (usernameError.code === '23505') {
          return badRequestResponse('Username already taken')
        }
        console.error('Username update error:', usernameError)
        return serverErrorResponse()
      }
    }

    const hasProfileUpdates = Object.keys(profileUpdates).length > 1
    if (hasProfileUpdates) {
      const { error: profileError } = await supabase
        .from('profiles')
        .update(profileUpdates)
        .eq('user_id', user.id)

      if (profileError) {
        console.error('Profile update error:', profileError)
        return serverErrorResponse()
      }
    }

    const { data: updatedUser } = await supabase
      .from('users')
      .select(USER_COLUMNS)
      .eq('id', user.id)
      .single()

    return NextResponse.json({ success: true, data: updatedUser })
  } catch (error) {
    return handleApiError(error)
  }
}

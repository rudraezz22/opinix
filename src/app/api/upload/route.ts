import { NextRequest, NextResponse } from 'next/server'
import {
  getAuthenticatedUser,
  unauthorizedResponse,
  badRequestResponse,
  serverErrorResponse,
  handleApiError,
} from '@/lib/api-auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { rateLimitRequest } from '@/lib/rate-limit'

const ALLOWED_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
}
const MAX_SIZE = 5 * 1024 * 1024 // 5MB

export async function POST(request: NextRequest) {
  try {
    const rate = rateLimitRequest(request, 'upload', 30, 60 * 10)
    if (!rate.ok) return serverErrorResponse('Too many uploads. Please wait a moment.')

    const auth = await getAuthenticatedUser()
    if (!auth) return unauthorizedResponse()

    const { user } = auth
    const formData = await request.formData()
    const file = formData.get('file')
    const bucketRaw = formData.get('bucket')

    if (!(file instanceof File)) return badRequestResponse('No file provided')
    const bucket =
      typeof bucketRaw === 'string' && ['avatars', 'post-images'].includes(bucketRaw)
        ? bucketRaw
        : 'post-images'

    if (!ALLOWED_TYPES[file.type]) {
      return badRequestResponse('Invalid file type. Allowed: JPEG, PNG, WebP, GIF')
    }
    if (file.size > MAX_SIZE) {
      return badRequestResponse('File too large. Maximum size is 5MB')
    }

    // Basic magic-byte sniffing so we do not trust the client-declared type alone.
    const buffer = Buffer.from(await file.arrayBuffer())
    if (!matchesMagicBytes(buffer)) {
      return badRequestResponse('File content does not match its declared image type')
    }

    // Extension is derived from the validated MIME type, never from the
    // client-supplied filename.
    const ext = ALLOWED_TYPES[file.type]
    const fileName = `${user.id}/${Date.now()}.${ext}`

    const admin = createAdminClient()

    const { error: uploadError } = await admin.storage.from(bucket).upload(fileName, buffer, {
      contentType: file.type,
      upsert: false,
    })

    if (uploadError) {
      console.error('Upload error:', uploadError)
      return serverErrorResponse('Failed to upload file')
    }

    const { data } = admin.storage.from(bucket).getPublicUrl(fileName)

    return NextResponse.json({
      success: true,
      data: { url: data.publicUrl, path: fileName },
    })
  } catch (error) {
    return handleApiError(error)
  }
}

function matchesMagicBytes(buffer: Buffer): boolean {
  if (buffer.length < 12) return false

  const jpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
  const png =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  const gif =
    buffer.subarray(0, 3).toString('ascii') === 'GIF' &&
    (buffer.subarray(3, 6).toString('ascii') === '87a' ||
      buffer.subarray(3, 6).toString('ascii') === '89a')
  const webp =
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'

  return jpeg || png || gif || webp
}

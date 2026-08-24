export function parsePagination(searchParams: URLSearchParams, defaultLimit = 20, maxLimit = 50) {
  const page = toPositiveInt(searchParams.get('page'), 1)
  const limit = Math.min(
    Math.max(toPositiveInt(searchParams.get('limit'), defaultLimit), 1),
    maxLimit
  )
  return { page, limit, offset: (page - 1) * limit }
}

export function toPositiveInt(value: string | null, fallback: number): number {
  if (value === null || value.trim() === '') return fallback
  const parsed = Number.parseInt(value, 10)
  if (Number.isNaN(parsed) || parsed < 1) return fallback
  return parsed
}

export const USERNAME_REGEX = /^[a-z0-9_]{3,30}$/
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function sanitizeText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return ''
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLength)
}

export function sanitizeMultilineText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return ''
  return value.replace(/\r\n/g, '\n').trim().slice(0, maxLength)
}

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value)
}

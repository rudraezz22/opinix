interface Bucket {
  count: number
  resetAt: number
}

// In-memory fixed-window rate limiter. Suitable for a single server instance;
// swap for a shared store (e.g. Redis) when running multiple instances.
const buckets = new Map<string, Bucket>()

const MAX_BUCKETS = 10000

function sweep(now: number) {
  if (buckets.size < MAX_BUCKETS) return
  const expired: string[] = []
  buckets.forEach((bucket, key) => {
    if (bucket.resetAt <= now) expired.push(key)
  })
  for (const key of expired) {
    buckets.delete(key)
    if (buckets.size <= MAX_BUCKETS / 2) break
  }
}

export interface RateLimitResult {
  ok: boolean
  retryAfter: number
}

export function rateLimit(
  key: string,
  limit: number,
  windowSeconds: number
): RateLimitResult {
  const now = Date.now()
  sweep(now)

  const bucket = buckets.get(key)
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowSeconds * 1000 })
    return { ok: true, retryAfter: 0 }
  }

  bucket.count += 1
  if (bucket.count > limit) {
    return { ok: false, retryAfter: (bucket.resetAt - now) / 1000 }
  }
  return { ok: true, retryAfter: 0 }
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0].trim()
  return request.headers.get('x-real-ip') ?? 'unknown'
}

export function rateLimitRequest(
  request: Request,
  scope: string,
  limit: number,
  windowSeconds: number
): RateLimitResult {
  return rateLimit(`${scope}:${clientIp(request)}`, limit, windowSeconds)
}

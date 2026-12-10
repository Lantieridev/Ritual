import { NextResponse } from 'next/server'

export interface RateLimiterOptions {
  windowMs: number
  maxRequests: number
  maxKeys?: number
}

export interface RateLimitResult {
  allowed: boolean
  retryAfterSeconds: number
}

export function createRateLimiter({ windowMs, maxRequests, maxKeys = 10_000 }: RateLimiterOptions) {
  const hits = new Map<string, number[]>()

  return {
    check(key: string): RateLimitResult {
      const now = Date.now()
      const cutoff = now - windowMs
      const timestamps = (hits.get(key) ?? []).filter((t) => t > cutoff)

      if (timestamps.length >= maxRequests) {
        const oldest = timestamps[0] ?? now
        const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000))
        hits.set(key, timestamps)
        return { allowed: false, retryAfterSeconds }
      }

      if (!hits.has(key) && hits.size >= maxKeys) {
        const firstKey = hits.keys().next().value
        if (firstKey !== undefined) hits.delete(firstKey)
      }

      timestamps.push(now)
      hits.set(key, timestamps)
      return { allowed: true, retryAfterSeconds: 0 }
    },
  }
}

export function getClientIpFromHeaders(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for')
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim()
    if (first) return first
  }
  const realIp = headers.get('x-real-ip')?.trim()
  if (realIp) return realIp
  return 'unknown'
}

export function rateLimitResponse(retryAfterSeconds: number): NextResponse {
  return NextResponse.json(
    { error: 'Too many requests' },
    {
      status: 429,
      headers: { 'Retry-After': String(retryAfterSeconds) },
    },
  )
}

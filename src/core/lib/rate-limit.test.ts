import { describe, it, expect, vi, afterEach } from 'vitest'
import { createRateLimiter, getClientIpFromHeaders, rateLimitResponse } from './rate-limit'

describe('rate-limit', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('allows requests up to maxRequests and blocks excess with retryAfterSeconds', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'))

    const limiter = createRateLimiter({ windowMs: 60_000, maxRequests: 2 })
    expect(limiter.check('ip-1')).toEqual({ allowed: true, retryAfterSeconds: 0 })
    expect(limiter.check('ip-1')).toEqual({ allowed: true, retryAfterSeconds: 0 })

    const blocked = limiter.check('ip-1')
    expect(blocked.allowed).toBe(false)
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0)
    expect(blocked.retryAfterSeconds).toBeLessThanOrEqual(60)

    // Different key is independent
    expect(limiter.check('ip-2')).toEqual({ allowed: true, retryAfterSeconds: 0 })

    // After window expires, requests are allowed again
    vi.advanceTimersByTime(60_001)
    expect(limiter.check('ip-1')).toEqual({ allowed: true, retryAfterSeconds: 0 })
  })

  it('extracts client IP from x-forwarded-for or x-real-ip', () => {
    const h1 = new Headers({ 'x-forwarded-for': '203.0.113.1, 10.0.0.1' })
    expect(getClientIpFromHeaders(h1)).toBe('203.0.113.1')

    const h2 = new Headers({ 'x-real-ip': '198.51.100.2' })
    expect(getClientIpFromHeaders(h2)).toBe('198.51.100.2')

    expect(getClientIpFromHeaders(new Headers())).toBe('unknown')
  })

  it('builds a 429 response with Retry-After header', async () => {
    const res = rateLimitResponse(42)
    expect(res.status).toBe(429)
    expect(res.headers.get('Retry-After')).toBe('42')
    const body = await res.json()
    expect(body).toEqual({ error: 'Too many requests' })
  })
})

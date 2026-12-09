import { describe, it, expect, vi, beforeEach } from 'vitest'
import { GET } from './route'

const exchangeCodeForSessionMock = vi.fn()

vi.mock('@/src/core/lib/supabase/server', () => ({
  createClient: vi.fn(async () => ({
    auth: {
      exchangeCodeForSession: exchangeCodeForSessionMock,
    },
  })),
}))

describe('GET /auth/callback', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('redirects to safe relative next path when code exchange succeeds', async () => {
    exchangeCodeForSessionMock.mockResolvedValue({ error: null })
    const res = await GET(new Request('https://ritual.app/auth/callback?code=abc&next=/events/123'))

    expect(exchangeCodeForSessionMock).toHaveBeenCalledWith('abc')
    expect(res.status).toBe(307)
    expect(res.headers.get('location')).toBe('https://ritual.app/events/123')
  })

  it.each(['//evil.com', 'https://evil.com', 'evil.com'])(
    'falls back to / for unsafe next path %s',
    async (unsafeNext) => {
      exchangeCodeForSessionMock.mockResolvedValue({ error: null })
      const res = await GET(
        new Request(`https://ritual.app/auth/callback?code=abc&next=${encodeURIComponent(unsafeNext)}`)
      )

      expect(res.status).toBe(307)
      expect(res.headers.get('location')).toBe('https://ritual.app/')
    }
  )

  it('redirects to /login with error when code exchange fails', async () => {
    exchangeCodeForSessionMock.mockResolvedValue({ error: { message: 'Invalid code' } })
    const res = await GET(new Request('https://ritual.app/auth/callback?code=bad'))

    expect(res.status).toBe(307)
    expect(res.headers.get('location')).toMatch(/^https:\/\/ritual\.app\/login\?error=/)
  })

  it('redirects to /login?error=No+code+verifier when code is missing', async () => {
    const res = await GET(new Request('https://ritual.app/auth/callback'))

    expect(exchangeCodeForSessionMock).not.toHaveBeenCalled()
    expect(res.status).toBe(307)
    expect(res.headers.get('location')).toBe('https://ritual.app/login?error=No+code+verifier')
  })
})

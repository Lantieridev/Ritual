import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { AuthSessionMissingError } from '@supabase/supabase-js'

const mockGetUser = vi.fn()
const mockGetClaims = vi.fn()

vi.mock('@supabase/ssr', () => ({
  createServerClient: () => ({
    auth: { getUser: mockGetUser, getClaims: mockGetClaims },
  }),
}))

import { updateSession } from '@/src/core/lib/supabase/middleware'

function makeRequest(path: string) {
  return new NextRequest(new URL(path, 'http://localhost:3000'))
}

describe('updateSession', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('allows an anonymous visitor through on a public path', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: new AuthSessionMissingError() })

    const response = await updateSession(makeRequest('/'))

    expect(response.status).toBe(200)
  })

  it('redirects an anonymous visitor away from a protected path', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: new AuthSessionMissingError() })

    const response = await updateSession(makeRequest('/profile'))

    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toContain('/login')
  })

  it('lets an authenticated user through a protected path', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null })

    const response = await updateSession(makeRequest('/profile'))

    expect(response.status).toBe(200)
  })

  it('redirects an anonymous visitor away from /modo-recital', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: new AuthSessionMissingError() })

    const response = await updateSession(makeRequest('/modo-recital'))

    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toContain('/login')
  })

  it('redirects an anonymous visitor away from /admin/*', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: new AuthSessionMissingError() })

    const response = await updateSession(makeRequest('/admin/moderacion/eventos'))

    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toContain('/login')
  })

  it('does not log an error for the expected anonymous-visitor case (no session)', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    mockGetUser.mockResolvedValue({ data: { user: null }, error: new AuthSessionMissingError() })

    await updateSession(makeRequest('/'))

    expect(consoleError).not.toHaveBeenCalled()
    consoleError.mockRestore()
  })

  it('logs a genuine auth error (not a missing session)', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const realError = { name: 'AuthApiError', __isAuthError: true, message: 'invalid token' }
    mockGetUser.mockResolvedValue({ data: { user: null }, error: realError })

    await updateSession(makeRequest('/'))

    expect(consoleError).toHaveBeenCalledWith(
      'supabase.auth.getUser() failed in middleware:',
      realError
    )
    consoleError.mockRestore()
  })

  describe('two-factor enforcement', () => {
    const withFactor = { id: 'user-1', app_metadata: {}, factors: [{ factor_type: 'totp', status: 'verified' }] }
    const aal = (level: string) => mockGetClaims.mockResolvedValue({ data: { claims: { aal: level } }, error: null })

    it('sends an aal1 session with a verified factor to the challenge, from any page', async () => {
      mockGetUser.mockResolvedValue({ data: { user: withFactor }, error: null })
      aal('aal1')

      const response = await updateSession(makeRequest('/events/42?tab=x'))

      expect(response.status).toBe(307)
      const location = new URL(response.headers.get('location')!)
      expect(location.pathname).toBe('/login/mfa')
      expect(location.searchParams.get('next')).toBe('/events/42?tab=x')
    })

    it('does not carry a next target for non-GET requests (server actions)', async () => {
      mockGetUser.mockResolvedValue({ data: { user: withFactor }, error: null })
      aal('aal1')
      const request = new NextRequest(new URL('/profile', 'http://localhost:3000'), { method: 'POST' })

      const response = await updateSession(request)

      expect(response.status).toBe(307)
      expect(new URL(response.headers.get('location')!).search).toBe('')
    })

    it('answers 401 JSON to API calls instead of redirecting', async () => {
      mockGetUser.mockResolvedValue({ data: { user: withFactor }, error: null })
      aal('aal1')

      const response = await updateSession(makeRequest('/api/graphql'))

      expect(response.status).toBe(401)
    })

    it('lets an aal2 session through', async () => {
      mockGetUser.mockResolvedValue({ data: { user: withFactor }, error: null })
      aal('aal2')

      expect((await updateSession(makeRequest('/profile'))).status).toBe(200)
    })

    it('fails closed when the assurance level cannot be read', async () => {
      mockGetUser.mockResolvedValue({ data: { user: withFactor }, error: null })
      mockGetClaims.mockResolvedValue({ data: null, error: new Error('jwks down') })

      expect((await updateSession(makeRequest('/profile'))).status).toBe(307)
    })

    it('keeps the challenge page and the auth callback reachable at aal1', async () => {
      mockGetUser.mockResolvedValue({ data: { user: withFactor }, error: null })
      aal('aal1')

      expect((await updateSession(makeRequest('/login/mfa'))).status).toBe(200)
      expect((await updateSession(makeRequest('/auth/callback'))).status).toBe(200)
    })

    it('ignores unverified factors', async () => {
      const user = { id: 'user-1', factors: [{ factor_type: 'totp', status: 'unverified' }] }
      mockGetUser.mockResolvedValue({ data: { user }, error: null })

      expect((await updateSession(makeRequest('/profile'))).status).toBe(200)
      expect(mockGetClaims).not.toHaveBeenCalled()
    })

    it('never challenges the demo account', async () => {
      mockGetUser.mockResolvedValue({ data: { user: { ...withFactor, app_metadata: { is_demo: true } } }, error: null })
      aal('aal1')

      expect((await updateSession(makeRequest('/profile'))).status).toBe(200)
    })
  })
})

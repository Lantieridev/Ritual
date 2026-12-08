import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockCreateClient = vi.fn()
const mockRedirect = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`)
})

vi.mock('@/src/core/lib/supabase/server', () => ({ createClient: () => mockCreateClient() }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('next/navigation', () => ({ redirect: (url: string) => mockRedirect(url) }))

import { confirmTotpEnrollment, disableTotp, startTotpEnrollment, verifyLoginCode } from '@/src/core/auth/mfa-actions'

const verifiedFactor = { id: 'factor-1', factor_type: 'totp', status: 'verified' }

function form(values: Record<string, string>) {
  const f = new FormData()
  for (const [k, v] of Object.entries(values)) f.set(k, v)
  return f
}

function supabase(user: unknown, mfa: Record<string, unknown> = {}) {
  const client = {
    auth: {
      getUser: vi.fn(async () => ({ data: { user } })),
      refreshSession: vi.fn(async () => ({ error: null })),
      mfa: {
        listFactors: vi.fn(async () => ({ data: { all: [verifiedFactor], totp: [verifiedFactor] }, error: null })),
        enroll: vi.fn(async () => ({ data: { id: 'new-factor', totp: { qr_code: 'data:image/svg+xml;utf-8,<svg/>', secret: 'ABCDEF' } }, error: null })),
        challengeAndVerify: vi.fn(async () => ({ data: {}, error: null })),
        unenroll: vi.fn(async () => ({ data: {}, error: null })),
        ...mfa,
      },
    },
  }
  mockCreateClient.mockResolvedValue(client)
  return client
}

const regular = { id: 'u1', app_metadata: {}, factors: [] }
const regularWithFactor = { ...regular, factors: [verifiedFactor] }
const demo = { id: 'demo', app_metadata: { is_demo: true }, factors: [] }

beforeEach(() => vi.clearAllMocks())

describe('startTotpEnrollment', () => {
  it('rejects the demo account without touching the Auth MFA API', async () => {
    const client = supabase(demo)
    const result = await startTotpEnrollment()
    expect(result).toEqual({ error: expect.stringContaining('demo') })
    expect(client.auth.mfa.enroll).not.toHaveBeenCalled()
    expect(client.auth.mfa.listFactors).not.toHaveBeenCalled()
  })

  it('rejects an anonymous caller', async () => {
    const client = supabase(null)
    expect(await startTotpEnrollment()).toEqual({ error: expect.any(String) })
    expect(client.auth.mfa.enroll).not.toHaveBeenCalled()
  })

  it('refuses to enroll a second factor when one is already verified', async () => {
    const client = supabase(regularWithFactor)
    expect(await startTotpEnrollment()).toEqual({ error: expect.stringContaining('ya está activada') })
    expect(client.auth.mfa.enroll).not.toHaveBeenCalled()
  })

  it('clears abandoned unverified factors, then returns the QR and secret', async () => {
    const stale = { id: 'stale', factor_type: 'totp', status: 'unverified' }
    const client = supabase(regular, {
      listFactors: vi.fn(async () => ({ data: { all: [stale], totp: [] }, error: null })),
    })
    const result = await startTotpEnrollment()
    expect(client.auth.mfa.unenroll).toHaveBeenCalledWith({ factorId: 'stale' })
    expect(client.auth.mfa.enroll).toHaveBeenCalledWith({ factorType: 'totp', friendlyName: 'Ritual' })
    expect(result).toEqual({ factorId: 'new-factor', qrCode: expect.stringContaining('svg'), secret: 'ABCDEF' })
  })

  it('returns a sanitized error when enrollment fails', async () => {
    supabase(regular, { enroll: vi.fn(async () => ({ data: null, error: { message: 'db exploded at 10.0.0.3' } })) })
    const result = await startTotpEnrollment()
    expect(result).toEqual({ error: expect.any(String) })
    expect(JSON.stringify(result)).not.toContain('10.0.0.3')
  })
})

describe('confirmTotpEnrollment', () => {
  it('rejects the demo account', async () => {
    const client = supabase(demo)
    expect(await confirmTotpEnrollment('f', '123456')).toEqual({ error: expect.stringContaining('demo') })
    expect(client.auth.mfa.challengeAndVerify).not.toHaveBeenCalled()
  })

  it('rejects a malformed code before calling Auth (rate-limit friendly)', async () => {
    const client = supabase(regular)
    expect(await confirmTotpEnrollment('f', '12ab')).toEqual({ error: expect.stringContaining('6 dígitos') })
    expect(client.auth.mfa.challengeAndVerify).not.toHaveBeenCalled()
  })

  it('verifies the first code', async () => {
    const client = supabase(regular)
    expect(await confirmTotpEnrollment('f', '123 456')).toEqual({ success: expect.any(String) })
    expect(client.auth.mfa.challengeAndVerify).toHaveBeenCalledWith({ factorId: 'f', code: '123456' })
  })

  it('maps a wrong code to a Spanish message', async () => {
    supabase(regular, {
      challengeAndVerify: vi.fn(async () => ({ data: null, error: { code: 'mfa_verification_failed', message: 'Invalid TOTP code entered' } })),
    })
    expect(await confirmTotpEnrollment('f', '000000')).toEqual({ error: expect.stringContaining('incorrecto') })
  })
})

describe('verifyLoginCode', () => {
  it('sends an anonymous caller to /login', async () => {
    supabase(null)
    await expect(verifyLoginCode(null, form({ code: '123456' }))).rejects.toThrow('NEXT_REDIRECT:/login')
  })

  it('verifies against the verified TOTP factor and redirects to a safe next', async () => {
    const client = supabase(regularWithFactor)
    await expect(verifyLoginCode(null, form({ code: '123456', next: '/agenda' }))).rejects.toThrow('NEXT_REDIRECT:/agenda')
    expect(client.auth.mfa.challengeAndVerify).toHaveBeenCalledWith({ factorId: 'factor-1', code: '123456' })
  })

  it('ignores an open-redirect next', async () => {
    supabase(regularWithFactor)
    await expect(verifyLoginCode(null, form({ code: '123456', next: 'https://evil.example' }))).rejects.toThrow('NEXT_REDIRECT:/')
  })

  it('stays on the page with an error for a wrong code', async () => {
    supabase(regularWithFactor, {
      challengeAndVerify: vi.fn(async () => ({ data: null, error: { code: 'mfa_verification_failed', message: 'Invalid TOTP code entered' } })),
    })
    expect(await verifyLoginCode(null, form({ code: '000000' }))).toEqual({ error: expect.stringContaining('incorrecto') })
    expect(mockRedirect).not.toHaveBeenCalled()
  })

  it('reports rate limiting without redirecting', async () => {
    supabase(regularWithFactor, {
      challengeAndVerify: vi.fn(async () => ({ data: null, error: { status: 429, message: 'rate limit' } })),
    })
    expect(await verifyLoginCode(null, form({ code: '000000' }))).toEqual({ error: expect.stringContaining('Demasiados intentos') })
  })

  it('does not call Auth for a malformed code', async () => {
    const client = supabase(regularWithFactor)
    expect(await verifyLoginCode(null, form({ code: 'abc' }))).toEqual({ error: expect.stringContaining('6 dígitos') })
    expect(client.auth.mfa.challengeAndVerify).not.toHaveBeenCalled()
  })
})

describe('disableTotp', () => {
  it('rejects the demo account', async () => {
    const client = supabase(demo)
    expect(await disableTotp(null, form({ code: '123456' }))).toEqual({ error: expect.stringContaining('demo') })
    expect(client.auth.mfa.unenroll).not.toHaveBeenCalled()
  })

  it('requires a code and does not unenroll without one', async () => {
    const client = supabase(regularWithFactor)
    expect(await disableTotp(null, form({}))).toEqual({ error: expect.stringContaining('6 dígitos') })
    expect(client.auth.mfa.unenroll).not.toHaveBeenCalled()
  })

  it('does not unenroll when the fresh code is wrong', async () => {
    const client = supabase(regularWithFactor, {
      challengeAndVerify: vi.fn(async () => ({ data: null, error: { code: 'mfa_verification_failed', message: 'Invalid TOTP code entered' } })),
    })
    expect(await disableTotp(null, form({ code: '000000' }))).toEqual({ error: expect.stringContaining('incorrecto') })
    expect(client.auth.mfa.unenroll).not.toHaveBeenCalled()
  })

  it('verifies a fresh code, then unenrolls and drops the aal2 claim', async () => {
    const client = supabase(regularWithFactor)
    expect(await disableTotp(null, form({ code: '123456' }))).toEqual({ success: expect.any(String) })
    const verifyOrder = client.auth.mfa.challengeAndVerify.mock.invocationCallOrder[0]
    const unenrollOrder = client.auth.mfa.unenroll.mock.invocationCallOrder[0]
    expect(verifyOrder).toBeLessThan(unenrollOrder)
    expect(client.auth.mfa.unenroll).toHaveBeenCalledWith({ factorId: 'factor-1' })
    expect(client.auth.refreshSession).toHaveBeenCalled()
  })
})

import { describe, it, expect } from 'vitest'
import {
  canManageMfa,
  getAssuranceLevel,
  hasVerifiedFactor,
  isMfaExemptPath,
  parseTotpCode,
  requiresMfaChallenge,
  safeNextPath,
  sanitizeMfaError,
} from '@/src/core/auth/mfa'

const verified = { factor_type: 'totp', status: 'verified' }
const unverified = { factor_type: 'totp', status: 'unverified' }
const demo = { app_metadata: { is_demo: true }, factors: [verified] }

describe('hasVerifiedFactor', () => {
  it('only counts verified factors', () => {
    expect(hasVerifiedFactor({ factors: [verified] })).toBe(true)
    expect(hasVerifiedFactor({ factors: [unverified] })).toBe(false)
    expect(hasVerifiedFactor({ factors: [] })).toBe(false)
    expect(hasVerifiedFactor({})).toBe(false)
    expect(hasVerifiedFactor(null)).toBe(false)
  })
})

describe('requiresMfaChallenge', () => {
  it('demands the second step for a verified factor at aal1', () => {
    expect(requiresMfaChallenge({ factors: [verified] }, 'aal1')).toBe(true)
    expect(requiresMfaChallenge({ factors: [verified] }, null)).toBe(true)
    expect(requiresMfaChallenge({ factors: [verified] }, undefined)).toBe(true)
  })
  it('lets an aal2 session through', () => {
    expect(requiresMfaChallenge({ factors: [verified] }, 'aal2')).toBe(false)
  })
  it('does not challenge users without a verified factor (an unverified enrollment is inert)', () => {
    expect(requiresMfaChallenge({ factors: [unverified] }, 'aal1')).toBe(false)
    expect(requiresMfaChallenge({ factors: [] }, 'aal1')).toBe(false)
    expect(requiresMfaChallenge(null, 'aal1')).toBe(false)
  })
  it('never challenges the demo account, even if a factor was planted on it', () => {
    expect(requiresMfaChallenge(demo, 'aal1')).toBe(false)
  })
})

describe('canManageMfa', () => {
  it('rejects the demo account and anonymous callers', () => {
    expect(canManageMfa(demo)).toBe(false)
    expect(canManageMfa({ app_metadata: { is_demo: true } })).toBe(false)
    expect(canManageMfa(null)).toBe(false)
  })
  it('allows a regular user', () => {
    expect(canManageMfa({ app_metadata: {} })).toBe(true)
    expect(canManageMfa({ app_metadata: { is_demo: 'true' } })).toBe(true)
  })
})

describe('isMfaExemptPath', () => {
  it('exempts only the challenge page and the auth callback', () => {
    expect(isMfaExemptPath('/login/mfa')).toBe(true)
    expect(isMfaExemptPath('/auth/callback')).toBe(true)
    expect(isMfaExemptPath('/login')).toBe(false)
    expect(isMfaExemptPath('/login/mfa-evil')).toBe(false)
    expect(isMfaExemptPath('/profile')).toBe(false)
    expect(isMfaExemptPath('/api/graphql')).toBe(false)
  })
})

describe('safeNextPath', () => {
  it('keeps same-origin paths', () => {
    expect(safeNextPath('/profile')).toBe('/profile')
    expect(safeNextPath('/events/1?x=2')).toBe('/events/1?x=2')
  })
  it.each(['https://evil.example', '//evil.example', '/\\evil.example','/\t/evil.example', 'profile', '', null, undefined, 42])(
    'falls back to home for %j',
    (value) => {
      expect(safeNextPath(value)).toBe('/')
    }
  )
  it('does not loop back into the challenge page', () => {
    expect(safeNextPath('/login/mfa')).toBe('/')
    expect(safeNextPath('/login/mfa?next=/x')).toBe('/')
  })
})

describe('parseTotpCode', () => {
  it('accepts six digits, ignoring spaces', () => {
    expect(parseTotpCode('123456')).toBe('123456')
    expect(parseTotpCode(' 123 456 ')).toBe('123456')
  })
  it.each(['12345', '1234567', 'abcdef', '12345a', '', null, undefined, 123456])('rejects %j', (value) => {
    expect(parseTotpCode(value)).toBeNull()
  })
})

describe('sanitizeMfaError', () => {
  it('maps a wrong code', () => {
    expect(sanitizeMfaError({ code: 'mfa_verification_failed', message: 'Invalid TOTP code entered' })).toMatch(/incorrecto/)
  })
  it('maps rate limiting', () => {
    expect(sanitizeMfaError({ status: 429, message: 'x' })).toMatch(/Demasiados intentos/)
    expect(sanitizeMfaError({ code: 'over_request_rate_limit' })).toMatch(/Demasiados intentos/)
  })
  it('does not leak unknown provider messages', () => {
    const message = sanitizeMfaError({ message: 'internal db error at 10.0.0.3' })
    expect(message).not.toContain('10.0.0.3')
    expect(message).toMatch(/No pudimos verificar/)
  })
})

describe('getAssuranceLevel', () => {
  const client = (result: unknown) => ({ auth: { getClaims: async () => result as never } })
  it('reads aal2 from verified claims', async () => {
    expect(await getAssuranceLevel(client({ data: { claims: { aal: 'aal2' } }, error: null }))).toBe('aal2')
  })
  it('fails closed to aal1 on error, missing claims or a throw', async () => {
    expect(await getAssuranceLevel(client({ data: null, error: new Error('x') }))).toBe('aal1')
    expect(await getAssuranceLevel(client({ data: { claims: { aal: 'aal2' } }, error: new Error('x') }))).toBe('aal1')
    expect(await getAssuranceLevel(client({ data: { claims: {} }, error: null }))).toBe('aal1')
    expect(await getAssuranceLevel({ auth: { getClaims: async () => { throw new Error('boom') } } })).toBe('aal1')
  })
})

import { isDemoAccount } from '@/src/core/auth/demo-flag'

/**
 * Pure guard logic for two-factor authentication (Supabase Auth MFA, TOTP).
 * No `server-only` here: the proxy and the unit tests import it too.
 */

export type AssuranceLevel = 'aal1' | 'aal2'

type FactorLike = { factor_type?: string; status?: string }
type MfaUser = {
    app_metadata?: Record<string, unknown> | null
    factors?: FactorLike[] | null
}

export const MFA_CHALLENGE_PATH = '/login/mfa'
export const MFA_GENERIC_ERROR = 'No pudimos verificar el código. Probá de nuevo.'

/** True when the user has at least one verified second factor. */
export function hasVerifiedFactor(user: MfaUser | null | undefined): boolean {
    return Boolean(user?.factors?.some((factor) => factor.status === 'verified'))
}

/** The demo account can never enroll (or manage) a factor: recruiters share it. */
export function canManageMfa(user: MfaUser | null | undefined): boolean {
    return user != null && !isDemoAccount(user)
}

/**
 * Whether this session must still pass the second step. The factor list must
 * come from a server-validated user (`auth.getUser()`), and `currentLevel`
 * from the signed JWT claim: never from the session cookie's user object,
 * which the client can edit. The demo account is exempt on purpose, so a
 * factor planted on it through the raw Auth API cannot lock the showcase.
 * Supabase types the level as an open string: anything other than `aal2` still gets the challenge.
 */
export function requiresMfaChallenge(user: MfaUser | null | undefined, currentLevel: string | null | undefined): boolean {
    if (!user || isDemoAccount(user)) return false
    return hasVerifiedFactor(user) && currentLevel !== 'aal2'
}

/** Paths an aal1 session with a factor may still reach: the challenge itself and the auth callback. */
export function isMfaExemptPath(pathname: string): boolean {
    return pathname === MFA_CHALLENGE_PATH || pathname.startsWith(`${MFA_CHALLENGE_PATH}/`) || pathname.startsWith('/auth/')
}

/** Only same-origin absolute paths survive; anything else falls back to home. */
export function safeNextPath(next: unknown): string {
    if (typeof next !== 'string') return '/'
    if (!next.startsWith('/') || next.startsWith('//') || next.includes('\\')) return '/'
    // Browsers drop tabs/newlines inside URLs, so "/\t/evil.com" would become "//evil.com".
    if (/[\u0000-\u001f\u007f]/.test(next)) return '/'
    if (next === MFA_CHALLENGE_PATH || next.startsWith(`${MFA_CHALLENGE_PATH}?`)) return '/'
    return next
}

/** Returns the 6 digits, or null when the input is not a TOTP code. */
export function parseTotpCode(input: unknown): string | null {
    if (typeof input !== 'string') return null
    const code = input.replace(/\s+/g, '')
    return /^\d{6}$/.test(code) ? code : null
}

export const INVALID_CODE_FORMAT_MESSAGE = 'Ingresá los 6 dígitos del código de tu app.'

type AuthErrorLike = { message?: string; code?: string; status?: number } | null | undefined

/** Spanish, non-leaky messages for the errors the MFA endpoints return. */
export function sanitizeMfaError(error: AuthErrorLike): string {
    if (!error) return MFA_GENERIC_ERROR
    const code = error.code?.toLowerCase() ?? ''
    const msg = error.message?.toLowerCase() ?? ''

    if (error.status === 429 || code.includes('rate_limit') || msg.includes('rate limit') || msg.includes('too many') || msg.includes('wait a moment')) {
        return 'Demasiados intentos. Esperá un momento y probá de nuevo.'
    }
    if (code === 'mfa_verification_failed' || msg.includes('invalid totp') || msg.includes('invalid code')) {
        return 'El código es incorrecto o venció. Probá con el código actual de tu app.'
    }
    if (code === 'mfa_challenge_expired' || msg.includes('expired')) {
        return 'El desafío venció. Pedí un código nuevo e intentá de nuevo.'
    }
    if (code === 'mfa_factor_not_found' || msg.includes('factor not found')) {
        return 'No encontramos tu verificación en dos pasos. Recargá la página.'
    }
    if (code === 'insufficient_aal' || msg.includes('aal2')) {
        return 'Confirmá tu identidad con un código antes de hacer este cambio.'
    }
    return MFA_GENERIC_ERROR
}

type ClaimsClient = {
    auth: {
        getClaims: () => Promise<{ data: { claims?: { aal?: string } } | null; error: unknown }>
    }
}

/**
 * Reads the assurance level from the verified JWT (`getClaims` checks the
 * signature). Fails closed: any error yields `aal1`, never `aal2`.
 */
export async function getAssuranceLevel(supabase: ClaimsClient): Promise<AssuranceLevel> {
    try {
        const { data, error } = await supabase.auth.getClaims()
        if (error || !data?.claims) return 'aal1'
        return data.claims.aal === 'aal2' ? 'aal2' : 'aal1'
    } catch {
        return 'aal1'
    }
}

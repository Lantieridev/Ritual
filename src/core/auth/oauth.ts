import { safeNextPath } from '@/src/core/auth/mfa'

export const SUPPORTED_OAUTH_PROVIDERS = ['google', 'facebook', 'apple', 'github'] as const

export type OAuthProviderId = (typeof SUPPORTED_OAUTH_PROVIDERS)[number]

const SUPPORTED_SET = new Set<string>(SUPPORTED_OAUTH_PROVIDERS)

/**
 * Parses `NEXT_PUBLIC_OAUTH_PROVIDERS` (comma-separated) into an ordered,
 * deduplicated list of enabled OAuth providers. Unconfigured providers stay
 * hidden so production never shows broken buttons.
 */
export function getEnabledOAuthProviders(
    envValue: string | undefined = process.env.NEXT_PUBLIC_OAUTH_PROVIDERS
): OAuthProviderId[] {
    if (!envValue) return []
    const seen = new Set<OAuthProviderId>()
    const result: OAuthProviderId[] = []
    for (const raw of envValue.split(',')) {
        const normalized = raw.trim().toLowerCase()
        if (SUPPORTED_SET.has(normalized)) {
            const id = normalized as OAuthProviderId
            if (!seen.has(id)) {
                seen.add(id)
                result.push(id)
            }
        }
    }
    return result
}

/**
 * Builds the PKCE callback URL for Supabase `signInWithOAuth({ options: { redirectTo } })`.
 * Preserves a validated internal `next` path when provided.
 */
export function buildOAuthRedirectTo(origin: string, nextPath?: string | null): string {
    const safeNext = safeNextPath(nextPath)
    const base = `${origin}/auth/callback`
    return safeNext === '/' ? base : `${base}?next=${encodeURIComponent(safeNext)}`
}

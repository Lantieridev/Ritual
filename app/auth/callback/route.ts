import { NextResponse } from 'next/server'
import { createClient } from '@/src/core/lib/supabase/server'
import { sanitizeAuthError } from '@/src/core/lib/validation'
import { MFA_CHALLENGE_PATH, requiresMfaChallenge, safeNextPath } from '@/src/core/auth/mfa'

export async function GET(request: Request) {
    const { searchParams, origin } = new URL(request.url)
    const oauthError = searchParams.get('error')
    const oauthErrorDescription = searchParams.get('error_description')

    if (oauthError) {
        const code = oauthError === 'access_denied'
            ? 'oauth_cancelled'
            : sanitizeAuthError({ message: oauthErrorDescription ?? oauthError })
        return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(code)}`)
    }

    const code = searchParams.get('code')
    const next = safeNextPath(searchParams.get('next'))

    if (code) {
        const supabase = await createClient()
        const { error } = await supabase.auth.exchangeCodeForSession(code)
        if (!error) {
            const userResult = await supabase.auth.getUser?.()
            const user = userResult?.data?.user
            const aalResult = await supabase.auth.mfa?.getAuthenticatorAssuranceLevel?.()
            const currentLevel = aalResult?.data?.currentLevel

            if (requiresMfaChallenge(user, currentLevel)) {
                const mfaTarget = next === '/'
                    ? MFA_CHALLENGE_PATH
                    : `${MFA_CHALLENGE_PATH}?next=${encodeURIComponent(next)}`
                return NextResponse.redirect(`${origin}${mfaTarget}`)
            }

            return NextResponse.redirect(`${origin}${next}`)
        }
        console.error('Auth Code Exchange Error:', error)
        return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(sanitizeAuthError(error))}`)
    }

    return NextResponse.redirect(`${origin}/login?error=No+code+verifier`)
}

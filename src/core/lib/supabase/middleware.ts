import { createServerClient } from '@supabase/ssr'
import { isAuthSessionMissingError } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'
import {
    MFA_CHALLENGE_PATH,
    getAssuranceLevel,
    hasVerifiedFactor,
    isMfaExemptPath,
    requiresMfaChallenge,
} from '@/src/core/auth/mfa'
import { isDemoAccount } from '@/src/core/auth/demo-flag'

function hasAuthCookie(request: NextRequest): boolean {
    return request.cookies.getAll().some(({ name }) => /^sb-.*-auth-token/.test(name))
}

export async function updateSession(request: NextRequest) {
    let response = NextResponse.next({
        request: {
            headers: request.headers,
        },
    })

    const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
            cookies: {
                getAll() {
                    return request.cookies.getAll()
                },
                setAll(cookiesToSet) {
                    cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
                    response = NextResponse.next({
                        request,
                    })
                    cookiesToSet.forEach(({ name, value, options }) =>
                        response.cookies.set(name, value, options)
                    )
                },
            },
        }
    )

    const { data: { user }, error: getUserError } = await supabase.auth.getUser()
    if (getUserError && !isAuthSessionMissingError(getUserError)) {
        console.error('supabase.auth.getUser() failed in middleware:', getUserError)
    }

    const url = request.nextUrl.clone()

    // Second factor: a user with a verified factor whose session is still aal1
    // (password only) reaches nothing but the challenge page. This runs on every
    // request, pages, server actions and route handlers alike. Factors come from
    // the server-validated user; the level from the signed JWT claim.
    if (user && hasVerifiedFactor(user) && !isDemoAccount(user) && !isMfaExemptPath(url.pathname)) {
        const level = await getAssuranceLevel(supabase)
        if (requiresMfaChallenge(user, level)) {
            // Carry over any refreshed auth cookies so the redirect does not drop them.
            const withCookies = (res: NextResponse) => {
                response.cookies.getAll().forEach((cookie) => res.cookies.set(cookie))
                return res
            }
            if (url.pathname.startsWith('/api/')) {
                return withCookies(NextResponse.json({ error: 'Se requiere verificación en dos pasos.' }, { status: 401 }))
            }
            const challenge = request.nextUrl.clone()
            challenge.pathname = MFA_CHALLENGE_PATH
            challenge.search = ''
            if (request.method === 'GET' && url.pathname !== '/') {
                challenge.searchParams.set('next', `${url.pathname}${request.nextUrl.search}`)
            }
            return withCookies(NextResponse.redirect(challenge))
        }
    }

    // Route Protection
    const protectedPaths = ['/profile', '/modo-recital', '/admin']
    const isProtected = protectedPaths.some((path) => url.pathname.startsWith(path))

    if (isProtected && !user) {
        // A protected page whose auth check failed with a cookie present should
        // render the retry state, not bounce to login: the session may be fine.
        if (getUserError && !isAuthSessionMissingError(getUserError) && hasAuthCookie(request)) {
            return response
        }
        url.pathname = '/login'
        url.searchParams.set('next', request.nextUrl.pathname)
        return NextResponse.redirect(url)
    }

    return response
}

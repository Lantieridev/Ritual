import { createServerClient } from '@supabase/ssr'
import { isAuthSessionMissingError } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'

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

    // Route Protection
    const url = request.nextUrl.clone()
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

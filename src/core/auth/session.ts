import 'server-only'
import { cache } from 'react'
import { cookies } from 'next/headers'
import { isAuthSessionMissingError } from '@supabase/supabase-js'
import type { User } from '@supabase/supabase-js'
import { createClient } from '@/src/core/lib/supabase/server'

export type Viewer =
    | { kind: 'authenticated'; userId: string; user: User }
    | { kind: 'anonymous'; userId: null; user: null }
    | { kind: 'unavailable'; userId: null; user: null }

const AUTH_COOKIE_PATTERN = /^sb-.*-auth-token/

function isDynamicServerError(error: unknown): boolean {
    return (
        typeof error === 'object' &&
        error !== null &&
        'digest' in error &&
        (error as { digest?: unknown }).digest === 'DYNAMIC_SERVER_USAGE'
    )
}

async function hasAuthCookie(): Promise<boolean> {
    try {
        const cookieStore = await cookies()
        return cookieStore.getAll().some(({ name }) => AUTH_COOKIE_PATTERN.test(name))
    } catch (error) {
        if (isDynamicServerError(error)) throw error
        return false
    }
}

/**
 * Resolves the viewer once per request. `unavailable` means the request
 * carried an auth cookie but Supabase Auth could not validate it: the user is
 * probably signed in and the backend is down. Pages must not fall back to the
 * demo data in that case.
 */
export const getViewer = cache(async function getViewer(): Promise<Viewer> {
    let supabase
    try {
        supabase = await createClient()
    } catch (error) {
        if (isDynamicServerError(error)) throw error
        console.error('Error creating Supabase server client:', error)
        return (await hasAuthCookie())
            ? { kind: 'unavailable', userId: null, user: null }
            : { kind: 'anonymous', userId: null, user: null }
    }

    try {
        const { data: { user }, error: getUserError } = await supabase.auth.getUser()
        if (user) {
            return { kind: 'authenticated', userId: user.id, user }
        }
        if (getUserError && !isAuthSessionMissingError(getUserError)) {
            console.error('supabase.auth.getUser() failed in getViewer:', getUserError)
            if (await hasAuthCookie()) {
                return { kind: 'unavailable', userId: null, user: null }
            }
        }
        return { kind: 'anonymous', userId: null, user: null }
    } catch (error) {
        if (isDynamicServerError(error)) throw error
        console.error('Error fetching current user:', error)
        if (await hasAuthCookie()) {
            return { kind: 'unavailable', userId: null, user: null }
        }
        return { kind: 'anonymous', userId: null, user: null }
    }
})

/**
 * Returns the current authenticated user's ID.
 * Returns null for anonymous visitors. Throws when the visitor carries a
 * session cookie but Supabase Auth is unavailable, so pages render their retry
 * state instead of the demo showcase.
 */
export const getCurrentUserId = cache(async function getCurrentUserId(): Promise<string | null> {
    const viewer = await getViewer()
    if (viewer.kind === 'unavailable') {
        throw new Error('No pudimos validar tu sesión. Revisá tu conexión e intentá de nuevo.')
    }
    return viewer.userId
})

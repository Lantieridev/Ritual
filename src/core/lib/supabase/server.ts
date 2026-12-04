import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

const REQUEST_TIMEOUT_MS = 8000

/**
 * Fails a request after REQUEST_TIMEOUT_MS instead of waiting for Supabase to
 * time out on its own. Without this, pages can hang for a long time when the
 * backend is paused or unreachable.
 */
export async function fetchWithTimeout(
    input: RequestInfo | URL,
    init?: RequestInit
): Promise<Response> {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
    const upstreamSignal = init?.signal
    const forwardAbort = () => controller.abort()

    if (upstreamSignal) {
        if (upstreamSignal.aborted) controller.abort()
        else upstreamSignal.addEventListener('abort', forwardAbort, { once: true })
    }

    try {
        return await fetch(input, { ...init, signal: controller.signal })
    } finally {
        clearTimeout(timer)
        upstreamSignal?.removeEventListener('abort', forwardAbort)
    }
}

export async function createClient() {
    const cookieStore = await cookies()

    return createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
            global: {
                fetch: fetchWithTimeout,
            },
            cookies: {
                getAll() {
                    return cookieStore.getAll()
                },
                setAll(cookiesToSet) {
                    try {
                        cookiesToSet.forEach(({ name, value, options }) =>
                            cookieStore.set(name, value, options)
                        )
                    } catch {
                        // The `setAll` method was called from a Server Component.
                        // This can be ignored if you have middleware refreshing
                        // user sessions.
                    }
                },
            },
        }
    )
}

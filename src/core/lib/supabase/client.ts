import { createBrowserClient } from '@supabase/ssr'
import { fetchWithTimeout } from './fetch-with-timeout'

/**
 * Creates a Supabase browser client for client-side auth flows (e.g. OAuth PKCE).
 */
export function createClient() {
    return createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
            global: {
                fetch: fetchWithTimeout,
            },
        }
    )
}

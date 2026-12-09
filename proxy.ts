import { type NextRequest } from 'next/server'
import { updateSession } from '@/src/core/lib/supabase/middleware'

export async function proxy(request: NextRequest) {
    return await updateSession(request)
}

export const config = {
    matcher: [
        /*
         * Match all request paths except for the ones starting with:
         * - _next/static (static files)
         * - _next/image (image optimization files)
         * - favicon.ico (favicon file)
         * - serwist/ (the service worker) and manifest.webmanifest (no session needed)
         * - the files in public/. Never exclude by extension alone: a dynamic
         *   route such as /events/x.png would skip the session and MFA checks.
         */
        '/((?!_next/static/|_next/image|favicon\\.ico$|serwist/|manifest\\.webmanifest$|(?:file|globe|next|vercel|window)\\.svg$|(?:icons|demo|tickets)/[^?]*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
    ],
}

import 'server-only'
import { redirect } from 'next/navigation'
import { createClient } from '@/src/core/lib/supabase/server'
import { getViewer } from '@/src/core/auth/session'
import { routes } from '@/src/core/lib/routes'
import type { UserRole } from '@/src/core/types'

export type AdminAccess = 'allow' | 'login' | 'home'

/**
 * Where a visitor of /admin/* goes. Pure so the decision is testable on its
 * own: nobody signed in goes to login, a signed-in user without a moderation
 * role goes home, and only `admin`/`moderador` get through.
 */
export function decideAdminAccess(userId: string | null, role: UserRole | null): AdminAccess {
    if (userId === null) return 'login'
    return role === 'admin' || role === 'moderador' ? 'allow' : 'home'
}

/**
 * Server-side guard for the admin area. The GraphQL resolvers still enforce
 * `requireModerator`; this keeps non-moderators from reaching the error
 * boundary (a 500) instead of a sensible page.
 */
export async function requireModeratorPage(): Promise<void> {
    const viewer = await getViewer()
    if (viewer.kind === 'unavailable') {
        throw new Error('No pudimos validar tu sesión. Revisá tu conexión e intentá de nuevo.')
    }

    let role: UserRole | null = null
    if (viewer.userId !== null) {
        const supabase = await createClient()
        const { data, error } = await supabase.rpc('get_user_role', { user_id: viewer.userId })
        if (error) console.error('get_user_role RPC failed in admin guard:', error)
        // Fail closed: an unreadable role never grants access.
        role = !error && data ? (data as UserRole) : null
    }

    const access = decideAdminAccess(viewer.userId, role)
    if (access === 'login') redirect(`${routes.login}?next=${encodeURIComponent(routes.admin.home)}`)
    if (access === 'home') redirect(routes.home)
}

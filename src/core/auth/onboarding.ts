import { isDemoAccount } from './demo-account'

/**
 * The welcome tour is for real new users. The shared demo account is seeded
 * with data and used for exploring, so it must never see the tour.
 */
export function shouldShowOnboarding(
    user: { app_metadata?: Record<string, unknown> | null } | null | undefined,
    profile: { onboarding_completed_at?: string | null } | null | undefined,
): boolean {
    if (!user || isDemoAccount(user)) return false
    return !profile?.onboarding_completed_at
}

/**
 * True for the seeded demo account. The flag lives in app_metadata, which a
 * user cannot edit. Kept free of `server-only` so the proxy (middleware) and
 * pure guards can use it too.
 */
export function isDemoAccount(user: { app_metadata?: Record<string, unknown> | null } | null | undefined): boolean {
    return user?.app_metadata?.is_demo === true
}

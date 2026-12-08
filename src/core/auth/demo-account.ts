import 'server-only'

export interface DemoCredentials {
    email: string
    password: string
}

/** Credentials come from the server environment only; they never reach the client. */
export function getDemoCredentials(env: NodeJS.ProcessEnv = process.env): DemoCredentials | null {
    const email = env.DEMO_USER_EMAIL?.trim()
    const password = env.DEMO_USER_PASSWORD
    return email && password ? { email, password } : null
}

/** True for the seeded demo account. The flag lives in app_metadata, which a user cannot edit. */
export function isDemoAccount(user: { app_metadata?: Record<string, unknown> | null } | null | undefined): boolean {
    return user?.app_metadata?.is_demo === true
}

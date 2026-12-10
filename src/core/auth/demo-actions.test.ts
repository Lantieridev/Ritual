import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockCreateClient = vi.fn()
const mockRedirect = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`)
})

vi.mock('@/src/core/lib/supabase/server', () => ({ createClient: () => mockCreateClient() }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('next/headers', () => ({ headers: vi.fn(async () => new Headers()) }))
vi.mock('next/navigation', () => ({ redirect: (url: string) => mockRedirect(url) }))
vi.mock('@/src/domains/taste/service', () => ({ listGenres: vi.fn() }))

import { loginAsDemo, requestPasswordReset, updatePassword } from '@/src/core/auth/actions'
import { getDemoCredentials, isDemoAccount } from '@/src/core/auth/demo-account'

function supabase(overrides: Record<string, unknown> = {}) {
  return {
    auth: {
      signInWithPassword: vi.fn(async () => ({ error: null })),
      resetPasswordForEmail: vi.fn(async () => ({ error: null })),
      updateUser: vi.fn(async () => ({ error: null })),
      getUser: vi.fn(async () => ({ data: { user: null } })),
      ...overrides,
    },
  }
}

function form(values: Record<string, string>) {
  const f = new FormData()
  for (const [k, v] of Object.entries(values)) f.set(k, v)
  return f
}

describe('demo account helpers', () => {
  it('reads credentials from the environment only, and needs both', () => {
    expect(getDemoCredentials({ DEMO_USER_EMAIL: 'a@b.c', DEMO_USER_PASSWORD: 'pw' } as never)).toEqual({ email: 'a@b.c', password: 'pw' })
    expect(getDemoCredentials({ DEMO_USER_EMAIL: 'a@b.c' } as never)).toBeNull()
    expect(getDemoCredentials({} as never)).toBeNull()
  })

  it('recognises the demo account from app_metadata, not user_metadata', () => {
    expect(isDemoAccount({ app_metadata: { is_demo: true } })).toBe(true)
    expect(isDemoAccount({ app_metadata: {} })).toBe(false)
    expect(isDemoAccount(null)).toBe(false)
  })
})

describe('loginAsDemo', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubEnv('DEMO_USER_EMAIL', 'demo@example.test')
    vi.stubEnv('DEMO_USER_PASSWORD', 'secret-for-test')
  })

  it('signs in server-side with the env credentials and goes home', async () => {
    const client = supabase()
    mockCreateClient.mockResolvedValue(client)

    await expect(loginAsDemo()).rejects.toThrow('NEXT_REDIRECT:/')
    expect(client.auth.signInWithPassword).toHaveBeenCalledWith({ email: 'demo@example.test', password: 'secret-for-test' })
  })

  it('does nothing when the demo account is not configured', async () => {
    vi.stubEnv('DEMO_USER_PASSWORD', '')
    await loginAsDemo()
    expect(mockCreateClient).not.toHaveBeenCalled()
    expect(mockRedirect).not.toHaveBeenCalled()
  })

  it('sends the visitor back to /login with a notice, never leaking the error, when sign-in fails', async () => {
    mockCreateClient.mockResolvedValue(supabase({ signInWithPassword: vi.fn(async () => ({ error: { message: 'Invalid login credentials' } })) }))
    vi.spyOn(console, 'error').mockImplementation(() => {})

    await expect(loginAsDemo()).rejects.toThrow('NEXT_REDIRECT:/login?demo=unavailable')
  })
})

describe('demo account guardrails', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubEnv('DEMO_USER_EMAIL', 'demo@example.test')
    vi.stubEnv('DEMO_USER_PASSWORD', 'secret-for-test')
  })

  it('refuses to change the demo account password', async () => {
    const client = supabase({ getUser: vi.fn(async () => ({ data: { user: { app_metadata: { is_demo: true } } } })) })
    mockCreateClient.mockResolvedValue(client)

    const result = await updatePassword(null, form({ password: 'abcdef', confirmPassword: 'abcdef' }))

    expect(result).toEqual({ error: expect.stringContaining('solo lectura') })
    expect(client.auth.updateUser).not.toHaveBeenCalled()
  })

  it('still lets a normal user change their password', async () => {
    const client = supabase({ getUser: vi.fn(async () => ({ data: { user: { app_metadata: {} } } })) })
    mockCreateClient.mockResolvedValue(client)

    const result = await updatePassword(null, form({ password: 'abcdef', confirmPassword: 'abcdef' }))

    expect(result).toHaveProperty('success')
    expect(client.auth.updateUser).toHaveBeenCalledWith({ password: 'abcdef' })
  })

  it('does not send a reset email for the demo account but answers like any other address', async () => {
    const client = supabase()
    mockCreateClient.mockResolvedValue(client)

    const result = await requestPasswordReset(null, form({ email: 'Demo@Example.test' }))

    expect(result).toHaveProperty('success')
    expect(client.auth.resetPasswordForEmail).not.toHaveBeenCalled()
  })

  it('still sends reset emails for everyone else', async () => {
    const client = supabase()
    mockCreateClient.mockResolvedValue(client)

    await requestPasswordReset(null, form({ email: 'someone@example.test' }))

    expect(client.auth.resetPasswordForEmail).toHaveBeenCalled()
  })
})

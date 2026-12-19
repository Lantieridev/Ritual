import { describe, it, expect, vi, beforeEach } from 'vitest'

const getUserMock = vi.fn()
const createClientMock = vi.fn(async () => ({
  auth: { getUser: getUserMock },
}))
const isDemoAccountMock = vi.fn(() => false)
const getOnboardingStateMock = vi.fn()
const saveOnboardingStateMock = vi.fn()

vi.mock('@/src/core/lib/supabase/server', () => ({
  createClient: createClientMock,
}))

vi.mock('@/src/core/auth/demo-flag', () => ({
  isDemoAccount: isDemoAccountMock,
}))

vi.mock('@/src/domains/onboarding/service', () => ({
  getOnboardingState: getOnboardingStateMock,
  saveOnboardingState: saveOnboardingStateMock,
}))

describe('app/api/onboarding/route', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    isDemoAccountMock.mockReturnValue(false)
  })

  it('GET returns 401 when unauthenticated', async () => {
    getUserMock.mockResolvedValue({ data: { user: null } })
    const { GET } = await import('./route')
    const res = await GET(new Request('http://localhost/api/onboarding'))
    expect(res.status).toBe(401)
  })

  it('GET returns isDemo: true and state: null for demo accounts', async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: 'demo-1' } } })
    isDemoAccountMock.mockReturnValue(true)
    const { GET } = await import('./route')
    const res = await GET(new Request('http://localhost/api/onboarding'))
    expect(res.status).toBe(200)
    await expect(res.json()).resolves.toEqual({ isDemo: true, state: null })
  })

  it('GET returns onboarding state for authenticated non-demo user', async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: 'user-1' } } })
    const fakeState = { completedAt: null, dismissedAt: null }
    getOnboardingStateMock.mockResolvedValue(fakeState)
    const { GET } = await import('./route')
    const res = await GET(new Request('http://localhost/api/onboarding'))
    expect(res.status).toBe(200)
    await expect(res.json()).resolves.toEqual({ isDemo: false, state: fakeState })
  })

  it('PATCH returns 401 when unauthenticated', async () => {
    getUserMock.mockResolvedValue({ data: { user: null } })
    const { PATCH } = await import('./route')
    const res = await PATCH(new Request('http://localhost/api/onboarding', { method: 'PATCH', body: '{}' }))
    expect(res.status).toBe(401)
  })

  it('PATCH returns 403 for demo accounts', async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: 'demo-1' } } })
    isDemoAccountMock.mockReturnValue(true)
    const { PATCH } = await import('./route')
    const res = await PATCH(new Request('http://localhost/api/onboarding', { method: 'PATCH', body: '{"type":"start"}' }))
    expect(res.status).toBe(403)
  })

  it('PATCH returns 400 on invalid JSON body', async () => {
    getUserMock.mockResolvedValue({ data: { user: { id: 'user-1' } } })
    const { PATCH } = await import('./route')
    const res = await PATCH(new Request('http://localhost/api/onboarding', { method: 'PATCH', body: 'not-json' }))
    expect(res.status).toBe(400)
  })

  it.each([
    ['null body', 'null'],
    ['array body', '[]'],
    ['invalid step number', JSON.stringify({ type: 'set_step', step: 999 })],
    ['non-number step', JSON.stringify({ type: 'set_step', step: '2' })],
    ['null artists', JSON.stringify({ type: 'select_artists', artists: null })],
    ['non-string artist item', JSON.stringify({ type: 'select_artists', artists: [123] })],
    ['unknown stepId', JSON.stringify({ type: 'complete_step', stepId: 'invalid_step' })],
    ['unknown hintId', JSON.stringify({ type: 'dismiss_hint', hintId: 'invalid_hint' })],
  ])('PATCH returns 400 for %s', async (_label, body) => {
    getUserMock.mockResolvedValue({ data: { user: { id: 'user-1' } } })
    const { PATCH } = await import('./route')
    const res = await PATCH(new Request('http://localhost/api/onboarding', { method: 'PATCH', body }))
    expect(res.status).toBe(400)
  })
})

import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockRedirect = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`)
})
const mockGetViewer = vi.fn()
const mockRpc = vi.fn()

vi.mock('next/navigation', () => ({ redirect: (url: string) => mockRedirect(url) }))
vi.mock('@/src/core/auth/session', () => ({ getViewer: () => mockGetViewer() }))
vi.mock('@/src/core/lib/supabase/server', () => ({
  createClient: async () => ({ rpc: mockRpc }),
}))

import { decideAdminAccess, requireModeratorPage } from '@/src/core/auth/moderator-guard'

describe('decideAdminAccess', () => {
  it('sends nobody-signed-in to login', () => {
    expect(decideAdminAccess(null, null)).toBe('login')
  })

  it.each(['usuario', null] as const)('sends a signed-in %s home', (role) => {
    expect(decideAdminAccess('u1', role)).toBe('home')
  })

  it.each(['admin', 'moderador'] as const)('lets a %s through', (role) => {
    expect(decideAdminAccess('u1', role)).toBe('allow')
  })
})

describe('requireModeratorPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('redirects an anonymous visitor to /login without touching the database', async () => {
    mockGetViewer.mockResolvedValue({ kind: 'anonymous', userId: null, user: null })

    await expect(requireModeratorPage()).rejects.toThrow('NEXT_REDIRECT:/login?next=%2Fadmin')
    expect(mockRpc).not.toHaveBeenCalled()
  })

  it('redirects a normal user to /', async () => {
    mockGetViewer.mockResolvedValue({ kind: 'authenticated', userId: 'u1', user: {} })
    mockRpc.mockResolvedValue({ data: 'usuario', error: null })

    await expect(requireModeratorPage()).rejects.toThrow('NEXT_REDIRECT:/')
  })

  it('fails closed to / when the role cannot be read', async () => {
    mockGetViewer.mockResolvedValue({ kind: 'authenticated', userId: 'u1', user: {} })
    mockRpc.mockResolvedValue({ data: null, error: { message: 'boom' } })

    await expect(requireModeratorPage()).rejects.toThrow('NEXT_REDIRECT:/')
  })

  it.each(['admin', 'moderador'])('lets a %s render the page', async (role) => {
    mockGetViewer.mockResolvedValue({ kind: 'authenticated', userId: 'u1', user: {} })
    mockRpc.mockResolvedValue({ data: role, error: null })

    await expect(requireModeratorPage()).resolves.toBeUndefined()
    expect(mockRedirect).not.toHaveBeenCalled()
  })

  it('does not redirect when the session cannot be validated: it throws so the retry state renders', async () => {
    mockGetViewer.mockResolvedValue({ kind: 'unavailable', userId: null, user: null })

    await expect(requireModeratorPage()).rejects.toThrow(/No pudimos validar/)
    expect(mockRedirect).not.toHaveBeenCalled()
  })
})

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { reportUserProfile } from './service'

const mockInsert = vi.fn()
const mockGetUser = vi.fn()
const { mockRateCheck } = vi.hoisted(() => ({ mockRateCheck: vi.fn() }))

vi.mock('@/src/core/lib/rate-limit', () => ({
  createRateLimiter: vi.fn(() => ({ check: mockRateCheck })),
}))

vi.mock('@/src/core/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: mockGetUser },
    from: (table: string) => {
      if (table === 'profile_reports') {
        return { insert: mockInsert }
      }
      throw new Error(`Unexpected table: ${table}`)
    },
  }),
}))

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}))

describe('reportUserProfile', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetUser.mockResolvedValue({
      data: { user: { id: '11111111-1111-4111-8111-111111111111' } },
    })
    mockRateCheck.mockReturnValue({ allowed: true, retryAfterSeconds: 0 })
    mockInsert.mockResolvedValue({ error: null })
  })

  it('rejects invalid targetUserId UUID', async () => {
    const res = await reportUserProfile('not-a-uuid', 'Spam')
    expect(res.errorCode).toBe('VALIDATION')
    expect(mockInsert).not.toHaveBeenCalled()
  })

  it('rejects reason exceeding 500 characters', async () => {
    const res = await reportUserProfile('22222222-2222-4222-8222-222222222222', 'a'.repeat(501))
    expect(res.errorCode).toBe('VALIDATION')
    expect(mockInsert).not.toHaveBeenCalled()
  })

  it('persists valid report to profile_reports', async () => {
    const targetId = '22222222-2222-4222-8222-222222222222'
    const res = await reportUserProfile(targetId, '  Harassment  ')
    expect(res).toEqual({ reported: true })
    expect(mockInsert).toHaveBeenCalledWith({
      reporter_id: '11111111-1111-4111-8111-111111111111',
      target_user_id: targetId,
      reason: 'Harassment',
    })
    expect(mockRateCheck).toHaveBeenCalledWith('11111111-1111-4111-8111-111111111111')
  })

  it('rejects the sixth report without inserting it', async () => {
    mockRateCheck.mockReturnValue({ allowed: false, retryAfterSeconds: 600 })
    const res = await reportUserProfile('22222222-2222-4222-8222-222222222222', 'Spam')
    expect(res.errorCode).toBe('RATE_LIMITED')
    expect(mockInsert).not.toHaveBeenCalled()
  })

  it('rejects unauthenticated users', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null } })
    const res = await reportUserProfile('22222222-2222-4222-8222-222222222222', 'Spam')
    expect(res.errorCode).toBe('UNAUTHENTICATED')
    expect(mockRateCheck).not.toHaveBeenCalled()
    expect(mockInsert).not.toHaveBeenCalled()
  })
})

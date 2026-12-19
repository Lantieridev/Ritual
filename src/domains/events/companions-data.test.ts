import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockCreateClient = vi.fn()
const mockGetCurrentUserId = vi.fn()

vi.mock('@/src/core/lib/supabase/server', () => ({
  createClient: () => mockCreateClient(),
}))

vi.mock('@/src/core/auth/session', () => ({
  getCurrentUserId: () => mockGetCurrentUserId(),
}))

import {
  getCompanionsForAttendance,
  getCompanionsForAttendancesBatch,
  addCompanionToAttendance,
  removeCompanionFromAttendance,
} from '@/src/domains/events/companions-data'

function makeQueryBuilder(result: { data?: unknown; error: unknown }) {
  const builder: Record<string, unknown> = {}
  const chain = () => builder
  builder.select = vi.fn(chain)
  builder.insert = vi.fn(chain)
  builder.delete = vi.fn(chain)
  builder.eq = vi.fn(chain)
  builder.in = vi.fn(chain)
  builder.ilike = vi.fn(chain)
  builder.order = vi.fn(chain)
  builder.single = vi.fn(() => Promise.resolve(result))
  builder.maybeSingle = vi.fn(() => Promise.resolve(result))
  builder.then = (onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
    Promise.resolve(result).then(onFulfilled, onRejected)
  return builder
}

describe('companions-data', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('getCompanionsForAttendancesBatch returns empty map without querying when ids is empty', async () => {
    const result = await getCompanionsForAttendancesBatch([], 'owner-1')

    expect(result.size).toBe(0)
    expect(mockCreateClient).not.toHaveBeenCalled()
  })

  it('getCompanionsForAttendance returns empty array on query error', async () => {
    mockGetCurrentUserId.mockResolvedValue('owner-1')
    const qb = makeQueryBuilder({ data: null, error: { message: 'fail' } })
    mockCreateClient.mockResolvedValue({ from: vi.fn(() => qb) })

    const result = await getCompanionsForAttendance('att-1', 'owner-1')

    expect(result).toEqual([])
  })

  it('addCompanionToAttendance rejects unauthenticated users and blank names', async () => {
    mockGetCurrentUserId.mockResolvedValue(null)
    expect(await addCompanionToAttendance('att-1', 'Alex')).toEqual({
      error: 'Not authenticated',
    })

    mockGetCurrentUserId.mockResolvedValue('owner-1')
    expect(await addCompanionToAttendance('att-1', '   ')).toEqual({
      error: 'Companion name is required',
    })
  })

  it('addCompanionToAttendance returns Attendance not found when ownership check fails', async () => {
    mockGetCurrentUserId.mockResolvedValue('owner-1')
    const attQb = makeQueryBuilder({ data: null, error: { message: 'not found' } })
    mockCreateClient.mockResolvedValue({ from: vi.fn(() => attQb) })

    const result = await addCompanionToAttendance('att-1', 'Alex')

    expect(result).toEqual({ error: 'Attendance not found' })
  })

  it('addCompanionToAttendance resolves @handle to public profile and inserts companion', async () => {
    mockGetCurrentUserId.mockResolvedValue('owner-1')
    const attQb = makeQueryBuilder({ data: { id: 'att-1', user_id: 'owner-1' }, error: null })
    const profileQb = makeQueryBuilder({
      data: { id: 'u-2', username: 'alex', display_name: 'Alex M', is_public: true },
      error: null,
    })
    const insertQb = makeQueryBuilder({
      data: {
        id: 'comp-1',
        attendance_id: 'att-1',
        companion_user_id: 'u-2',
        display_name: 'Alex M',
      },
      error: null,
    })

    const fromMock = vi
      .fn()
      .mockReturnValueOnce(attQb)
      .mockReturnValueOnce(profileQb)
      .mockReturnValueOnce(insertQb)

    mockCreateClient.mockResolvedValue({ from: fromMock })

    const result = await addCompanionToAttendance('att-1', '@Alex')

    expect(result).toEqual({
      companion: {
        id: 'comp-1',
        attendance_id: 'att-1',
        companion_user_id: 'u-2',
        display_name: 'Alex M',
        username: 'alex',
        is_public_profile: true,
      },
    })
  })

  it('removeCompanionFromAttendance requires auth and deletes by id', async () => {
    mockGetCurrentUserId.mockResolvedValue(null)
    expect(await removeCompanionFromAttendance('comp-1')).toEqual({
      ok: false,
      error: 'Not authenticated',
    })

    mockGetCurrentUserId.mockResolvedValue('owner-1')
    const qb = makeQueryBuilder({ error: null })
    const fromMock = vi.fn(() => qb)
    mockCreateClient.mockResolvedValue({ from: fromMock })

    const result = await removeCompanionFromAttendance('comp-1')

    expect(fromMock).toHaveBeenCalledWith('attendance_companions')
    expect(qb.eq).toHaveBeenCalledWith('id', 'comp-1')
    expect(result).toEqual({ ok: true })
  })
})

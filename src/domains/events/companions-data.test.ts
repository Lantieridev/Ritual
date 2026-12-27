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

const ATTENDANCE_ID = '11111111-1111-4111-8111-111111111111'
const COMPANION_ID = '22222222-2222-4222-8222-222222222222'
const OWNER_ID = '33333333-3333-4333-8333-333333333333'
const OTHER_USER_ID = '44444444-4444-4444-8444-444444444444'

describe('companions-data', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('getCompanionsForAttendancesBatch returns empty map without querying when ids is empty', async () => {
    const result = await getCompanionsForAttendancesBatch([], OWNER_ID)

    expect(result.size).toBe(0)
    expect(mockCreateClient).not.toHaveBeenCalled()
  })

  it('getCompanionsForAttendance returns empty array on query error', async () => {
    mockGetCurrentUserId.mockResolvedValue(OWNER_ID)
    const qb = makeQueryBuilder({ data: null, error: { message: 'fail' } })
    mockCreateClient.mockResolvedValue({ from: vi.fn(() => qb) })

    const result = await getCompanionsForAttendance(ATTENDANCE_ID, OWNER_ID)

    expect(result).toEqual([])
  })

  it('addCompanionToAttendance rejects unauthenticated users, invalid UUIDs, and blank names', async () => {
    mockGetCurrentUserId.mockResolvedValue(null)
    expect(await addCompanionToAttendance(ATTENDANCE_ID, 'Alex')).toEqual({
      error: 'Not authenticated',
    })

    mockGetCurrentUserId.mockResolvedValue(OWNER_ID)
    expect((await addCompanionToAttendance('not-a-uuid', 'Alex')).error).toBeTruthy()
    expect(mockCreateClient).not.toHaveBeenCalled()

    expect(await addCompanionToAttendance(ATTENDANCE_ID, '   ')).toEqual({
      error: 'Companion name is required',
    })
  })

  it('addCompanionToAttendance returns Attendance not found when ownership check fails', async () => {
    mockGetCurrentUserId.mockResolvedValue(OWNER_ID)
    const attQb = makeQueryBuilder({ data: null, error: { message: 'not found' } })
    mockCreateClient.mockResolvedValue({ from: vi.fn(() => attQb) })

    const result = await addCompanionToAttendance(ATTENDANCE_ID, 'Alex')

    expect(result).toEqual({ error: 'Attendance not found' })
  })

  it('addCompanionToAttendance resolves @handle to public profile, escapes LIKE wildcards, and inserts companion (#437)', async () => {
    mockGetCurrentUserId.mockResolvedValue(OWNER_ID)
    const attQb = makeQueryBuilder({ data: { id: ATTENDANCE_ID, user_id: OWNER_ID }, error: null })
    const profileQb = makeQueryBuilder({
      data: { id: OTHER_USER_ID, username: 'a_b%c', display_name: 'Alex M', is_public: true },
      error: null,
    })
    const insertQb = makeQueryBuilder({
      data: {
        id: COMPANION_ID,
        attendance_id: ATTENDANCE_ID,
        companion_user_id: OTHER_USER_ID,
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

    const result = await addCompanionToAttendance(ATTENDANCE_ID, '@A_b%c')

    expect(profileQb.ilike).toHaveBeenCalledWith('username', 'a\\_b\\%c')
    expect(result).toEqual({
      companion: {
        id: COMPANION_ID,
        attendance_id: ATTENDANCE_ID,
        companion_user_id: OTHER_USER_ID,
        display_name: 'Alex M',
        username: 'a_b%c',
        is_public_profile: true,
      },
    })
  })

  it('addCompanionToAttendance sanitizes raw database error messages (#437)', async () => {
    mockGetCurrentUserId.mockResolvedValue(OWNER_ID)
    const attQb = makeQueryBuilder({ data: { id: ATTENDANCE_ID, user_id: OWNER_ID }, error: null })
    const insertQb = makeQueryBuilder({
      data: null,
      error: { message: 'duplicate key value violates unique constraint "attendance_companions_unique_name_idx"' },
    })
    mockCreateClient.mockResolvedValue({
      from: vi.fn().mockReturnValueOnce(attQb).mockReturnValueOnce(insertQb),
    })

    const result = await addCompanionToAttendance(ATTENDANCE_ID, 'Alex')

    expect(result.error).toBe('Ya existe un registro con esos datos.')
    expect(result.error).not.toContain('attendance_companions_unique_name_idx')
  })

  it('removeCompanionFromAttendance requires auth, validates UUID, checks deleted rows, and sanitizes errors (#437)', async () => {
    mockGetCurrentUserId.mockResolvedValue(null)
    expect(await removeCompanionFromAttendance(COMPANION_ID)).toEqual({
      ok: false,
      error: 'Not authenticated',
    })

    mockGetCurrentUserId.mockResolvedValue(OWNER_ID)
    const invalidRes = await removeCompanionFromAttendance('not-a-uuid')
    expect(invalidRes.ok).toBe(false)
    expect(mockCreateClient).not.toHaveBeenCalled()

    const missingQb = makeQueryBuilder({ data: [], error: null })
    mockCreateClient.mockResolvedValueOnce({ from: vi.fn(() => missingQb) })
    const missingRes = await removeCompanionFromAttendance(COMPANION_ID)
    expect(missingRes.ok).toBe(false)
    expect(missingQb.select).toHaveBeenCalledWith('id')

    const qb = makeQueryBuilder({ data: [{ id: COMPANION_ID }], error: null })
    const fromMock = vi.fn(() => qb)
    mockCreateClient.mockResolvedValueOnce({ from: fromMock })

    const result = await removeCompanionFromAttendance(COMPANION_ID)

    expect(fromMock).toHaveBeenCalledWith('attendance_companions')
    expect(qb.eq).toHaveBeenCalledWith('id', COMPANION_ID)
    expect(result).toEqual({ ok: true })
  })
})

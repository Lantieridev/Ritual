import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockCreateClient = vi.fn()

vi.mock('@/src/core/lib/supabase/server', () => ({
  createClient: () => mockCreateClient(),
}))

vi.mock('@/src/core/auth/session', () => ({
  getCurrentUserId: vi.fn(),
}))

import { getAttendanceForEvent, getAttendanceForEventsBatch } from '@/src/domains/events/attendance-data'
import { getCurrentUserId } from '@/src/core/auth/session'

function makeQueryBuilder(result: { data: unknown; error: unknown }) {
  const builder: Record<string, unknown> = {}
  const chain = () => builder
  builder.select = vi.fn(chain)
  builder.eq = vi.fn(chain)
  builder.in = vi.fn(chain)
  builder.single = vi.fn(() => Promise.resolve(result))
  builder.then = (onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
    Promise.resolve(result).then(onFulfilled, onRejected)
  return builder
}

describe('getAttendanceForEvent', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getCurrentUserId).mockResolvedValue('user-1')
  })

  it('returns attendance with rating/review/notes and ticket_status/on_sale_at read straight off the row', async () => {
    const builder = makeQueryBuilder({
      data: {
        id: 'att-1',
        status: 'went',
        rating: 5,
        review: 'Genial',
        notes: null,
        used_ear_protection: null,
        zone: null,
        has_ticket: false,
        ticket_status: 'to_buy',
        on_sale_at: '2027-05-01T12:00:00.000Z',
      },
      error: null,
    })
    const fromMock = vi.fn(() => builder)
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock }))

    const result = await getAttendanceForEvent('evt-1')

    expect(builder.select).toHaveBeenCalledWith(expect.stringContaining('ticket_status'))
    expect(builder.select).toHaveBeenCalledWith(expect.stringContaining('on_sale_at'))
    expect(builder.eq).toHaveBeenCalledWith('user_id', 'user-1')
    expect(result).toEqual({
      id: 'att-1',
      status: 'went',
      rating: 5,
      review: 'Genial',
      notes: null,
      used_ear_protection: null,
      zone: null,
      has_ticket: false,
      ticket_status: 'to_buy',
      on_sale_at: '2027-05-01T12:00:00.000Z',
    })
  })

  it('returns ticket_status, on_sale_at, and has_ticket from getAttendanceForEventsBatch', async () => {
    const builder = makeQueryBuilder({
      data: [
        {
          id: 'att-1',
          event_id: 'evt-1',
          status: 'interested',
          rating: null,
          review: null,
          notes: null,
          used_ear_protection: null,
          zone: null,
          has_ticket: false,
          ticket_status: 'to_buy',
          on_sale_at: '2027-06-01T15:00:00.000Z',
        },
      ],
      error: null,
    })
    mockCreateClient.mockReturnValue(Promise.resolve({ from: vi.fn(() => builder) }))

    const [row] = await getAttendanceForEventsBatch(['evt-1'], 'user-1')

    expect(builder.select).toHaveBeenCalledWith(expect.stringContaining('ticket_status'))
    expect(row).toMatchObject({
      id: 'att-1',
      has_ticket: false,
      ticket_status: 'to_buy',
      on_sale_at: '2027-06-01T15:00:00.000Z',
    })
  })

  it('returns null rating/review/notes when the attendance was never rated', async () => {
    const builder = makeQueryBuilder({
      data: { id: 'att-1', status: 'interested', rating: null, review: null, notes: null },
      error: null,
    })
    mockCreateClient.mockReturnValue(Promise.resolve({ from: vi.fn(() => builder) }))

    const result = await getAttendanceForEvent('evt-1')

    expect(result?.rating).toBeNull()
  })

  it('returns null without touching the client when there is no logged-in user', async () => {
    vi.mocked(getCurrentUserId).mockResolvedValue(null)

    const result = await getAttendanceForEvent('evt-1')

    expect(result).toBeNull()
    expect(mockCreateClient).not.toHaveBeenCalled()
  })

  it('returns null when there is no attendance record for the event', async () => {
    const builder = makeQueryBuilder({ data: null, error: { code: 'PGRST116' } })
    mockCreateClient.mockReturnValue(Promise.resolve({ from: vi.fn(() => builder) }))

    const result = await getAttendanceForEvent('evt-1')

    expect(result).toBeNull()
  })
})

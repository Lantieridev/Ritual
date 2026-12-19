import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockCreateClient = vi.fn()

vi.mock('@/src/core/lib/supabase/server', () => ({
  createClient: () => mockCreateClient(),
}))

import { getUserTrips } from '@/src/domains/trips/data'

function makeQueryBuilder(result: { data: unknown; error: unknown }) {
  const builder: Record<string, unknown> = {}
  const chain = () => builder
  builder.select = vi.fn(chain)
  builder.eq = vi.fn(chain)
  builder.order = vi.fn(chain)
  builder.then = (onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
    Promise.resolve(result).then(onFulfilled, onRejected)
  return builder
}

describe('getUserTrips', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns an empty array when there is no authenticated user', async () => {
    const fromMock = vi.fn()
    mockCreateClient.mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
      from: fromMock,
    })

    const result = await getUserTrips()

    expect(result).toEqual([])
    expect(fromMock).not.toHaveBeenCalled()
  })

  it('maps trip_events to flattened events, filtering null events and extracting venue_name', async () => {
    const rows = [
      {
        id: 'trip-1',
        user_id: 'user-1',
        name: 'Primavera Sound',
        notes: 'Bring earplugs',
        created_at: '2026-01-01T00:00:00Z',
        trip_events: [
          {
            events: {
              id: 'ev-1',
              name: 'Day 1',
              date: '2026-06-01',
              venues: { name: 'Parc del Forum' },
            },
          },
          { events: null },
          {
            events: {
              id: 'ev-2',
              name: null,
              date: '2026-06-02',
              venues: null,
            },
          },
        ],
      },
    ]

    const qb = makeQueryBuilder({ data: rows, error: null })
    const fromMock = vi.fn(() => qb)
    mockCreateClient.mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-1' } } }) },
      from: fromMock,
    })

    const result = await getUserTrips()

    expect(fromMock).toHaveBeenCalledWith('trips')
    expect(qb.eq).toHaveBeenCalledWith('user_id', 'user-1')
    expect(result).toEqual([
      {
        id: 'trip-1',
        user_id: 'user-1',
        name: 'Primavera Sound',
        notes: 'Bring earplugs',
        created_at: '2026-01-01T00:00:00Z',
        events: [
          { id: 'ev-1', name: 'Day 1', date: '2026-06-01', venue_name: 'Parc del Forum' },
          { id: 'ev-2', name: null, date: '2026-06-02', venue_name: null },
        ],
      },
    ])
  })

  it('throws a ReadError when the trips query fails', async () => {
    const qb = makeQueryBuilder({ data: null, error: { message: 'connection failed' } })
    mockCreateClient.mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-1' } } }) },
      from: vi.fn(() => qb),
    })

    await expect(getUserTrips()).rejects.toThrow('No pudimos cargar los viajes')
  })
})

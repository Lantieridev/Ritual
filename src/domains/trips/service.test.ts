import { beforeEach, describe, expect, it, vi } from 'vitest'

const getUserMock = vi.fn()
const fromMock = vi.fn()

vi.mock('@/src/core/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: getUserMock },
    from: fromMock,
  }),
}))

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}))

import { createTrip, addEventToTrip, removeEventFromTrip, deleteTrip } from './service'

describe('trips/service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getUserMock.mockResolvedValue({ data: { user: { id: 'u-1' } } })
  })

  it('createTrip rejects empty name with VALIDATION', async () => {
    const res = await createTrip({ name: '   ', eventIds: ['e-1'] })
    expect(res).toEqual({
      error: 'El nombre del viaje es obligatorio.',
      errorCode: 'VALIDATION',
    })
  })

  it('createTrip rejects unauthenticated caller with UNAUTHENTICATED', async () => {
    getUserMock.mockResolvedValue({ data: { user: null } })
    const res = await createTrip({ name: 'Gira Córdoba', eventIds: ['e-1'] })
    expect(res).toEqual({
      error: 'Tenés que iniciar sesión para crear un viaje.',
      errorCode: 'UNAUTHENTICATED',
    })
  })

  it('createTrip inserts trip and links events', async () => {
    const insertTripMock = vi.fn().mockReturnValue({
      select: () => ({
        single: async () => ({ data: { id: 'trip-1' }, error: null }),
      }),
    })
    const insertEventsMock = vi.fn().mockResolvedValue({ error: null })

    fromMock.mockImplementation((table: string) => {
      if (table === 'trips') return { insert: insertTripMock }
      if (table === 'trip_events') return { insert: insertEventsMock }
      return {}
    })

    const res = await createTrip({ name: 'Gira Córdoba', eventIds: ['e-1', 'e-2'] })
    expect(res).toEqual({ tripId: 'trip-1' })
    expect(insertEventsMock).toHaveBeenCalledWith([
      { trip_id: 'trip-1', event_id: 'e-1' },
      { trip_id: 'trip-1', event_id: 'e-2' },
    ])
  })

  it('addEventToTrip links an event to an existing trip', async () => {
    const upsertMock = vi.fn().mockResolvedValue({ error: null })
    fromMock.mockReturnValue({ upsert: upsertMock })

    const res = await addEventToTrip('trip-1', 'e-3')
    expect(res).toEqual({})
    expect(upsertMock).toHaveBeenCalledWith(
      { trip_id: 'trip-1', event_id: 'e-3' },
      { onConflict: 'trip_id,event_id' }
    )
  })

  it('removeEventFromTrip unlinks an event from a trip', async () => {
    const eq2Mock = vi.fn().mockResolvedValue({ error: null })
    const eq1Mock = vi.fn().mockReturnValue({ eq: eq2Mock })
    fromMock.mockReturnValue({ delete: () => ({ eq: eq1Mock }) })

    const res = await removeEventFromTrip('trip-1', 'e-3')
    expect(res).toEqual({})
  })

  it('deleteTrip removes the trip', async () => {
    const eqMock = vi.fn().mockResolvedValue({ error: null })
    fromMock.mockReturnValue({ delete: () => ({ eq: eqMock }) })

    const res = await deleteTrip('trip-1')
    expect(res).toEqual({})
  })
})

import { describe, it, expect, vi, beforeEach } from 'vitest'

const session = vi.hoisted(() => ({ userId: null as string | null }))
const data = vi.hoisted(() => ({
  getEvents: vi.fn(),
  getEventById: vi.fn(),
  getArtistById: vi.fn(),
  getVenueById: vi.fn(),
  getFestivalById: vi.fn(),
  getArtistEventsBatch: vi.fn(),
  getPersonalStats: vi.fn(),
}))

vi.mock('@/src/core/auth/session', () => ({
  getCurrentUserId: vi.fn(async () => session.userId),
}))
vi.mock('@/src/domains/events/data', () => ({ getEvents: data.getEvents, getEventById: data.getEventById }))
vi.mock('@/src/domains/artists/data', () => ({
  getArtistById: data.getArtistById,
  getArtistEventsBatch: data.getArtistEventsBatch,
}))
vi.mock('@/src/domains/venues/data', () => ({ getVenueById: data.getVenueById }))
vi.mock('@/src/domains/festivals/data', () => ({ getFestivalById: data.getFestivalById }))
vi.mock('@/src/domains/stats/data', () => ({ getPersonalStats: data.getPersonalStats }))

import { listEvents, findEventById } from '@/src/domains/events/service'
import { findArtistById, listArtistEventsBatch } from '@/src/domains/artists/service'
import { findVenueById } from '@/src/domains/venues/service'
import { findFestivalById } from '@/src/domains/festivals/service'
import { getStats } from '@/src/domains/stats/service'
import { isDemoBarHidden } from '@/src/core/components/layout/DemoBar'

const REAL_ID = '6f1c2b9e-1111-4222-8333-944445555666'

const LOOKUPS = [
  { name: 'event', find: findEventById, read: data.getEventById, demoId: 'demo-event-1' },
  { name: 'artist', find: findArtistById, read: data.getArtistById, demoId: 'demo-artist-1' },
  { name: 'venue', find: findVenueById, read: data.getVenueById, demoId: 'demo-venue-1' },
  { name: 'festival', find: findFestivalById, read: data.getFestivalById, demoId: 'demo-festival-1' },
]

beforeEach(() => {
  vi.clearAllMocks()
  session.userId = null
})

describe('demo mode', () => {
  it('shows sample events to visitors without touching the database', async () => {
    const events = await listEvents()

    expect(events.length).toBeGreaterThan(0)
    expect(events.every((event) => event.id.startsWith('demo-'))).toBe(true)
    expect(data.getEvents).not.toHaveBeenCalled()
  })

  it('never serves sample data to signed-in users', async () => {
    session.userId = 'user-1'
    data.getEvents.mockResolvedValue([])
    data.getPersonalStats.mockResolvedValue({ totalShows: 0 })

    await expect(listEvents()).resolves.toEqual([])
    await expect(getStats()).resolves.toEqual({ totalShows: 0 })
  })

  it.each(LOOKUPS)('reads a real $name from the database for visitors', async ({ find, read }) => {
    read.mockResolvedValue({ id: REAL_ID })

    await expect(find(REAL_ID)).resolves.toEqual({ id: REAL_ID })
    expect(read).toHaveBeenCalledWith(REAL_ID)
  })

  it.each(LOOKUPS)('resolves a sample $name for visitors only', async ({ find, read, demoId }) => {
    await expect(find(demoId)).resolves.toMatchObject({ id: demoId })

    session.userId = 'user-1'
    await expect(find(demoId)).resolves.toBeNull()
    expect(read).not.toHaveBeenCalled()
  })

  it('reads real ids from the database in batch lookups', async () => {
    data.getArtistEventsBatch.mockResolvedValue([[]])

    await listArtistEventsBatch([REAL_ID])

    expect(data.getArtistEventsBatch).toHaveBeenCalledWith([REAL_ID])
  })
})

describe('isDemoBarHidden', () => {
  it.each(['/', '/stats', '/coleccion', '/events/demo-event-1', '/events/demo-event-1/gastos'])(
    'shows the notice on %s',
    (path) => expect(isDemoBarHidden(path)).toBe(false)
  )

  it.each(['/login', '/auth/callback', '/buscar', `/events/${REAL_ID}`, `/venues/${REAL_ID}`])(
    'hides the notice on %s',
    (path) => expect(isDemoBarHidden(path)).toBe(true)
  )
})

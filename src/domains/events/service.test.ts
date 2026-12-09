import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockCreateClient = vi.fn()
const mockFindOrCreateByName = vi.fn()

vi.mock('@/src/core/lib/supabase/server', () => ({
  createClient: () => mockCreateClient(),
}))

vi.mock('@/src/core/auth/session', () => ({
  getCurrentUserId: vi.fn(),
}))

vi.mock('@/src/core/lib/find-or-create', () => ({
  findOrCreateByName: (...args: unknown[]) => mockFindOrCreateByName(...args),
}))

vi.mock('next/server', () => ({
  after: vi.fn(),
}))

vi.mock('@/src/domains/events/enrichment/enrich-event', () => ({
  enrichEventFromExternal: vi.fn(),
}))

import {
  addExternalEvent,
  insertEvent,
  modifyEvent,
  removeEvent,
  findShowTonight,
} from '@/src/domains/events/service'
import { getCurrentUserId } from '@/src/core/auth/session'
import { after } from 'next/server'
import { enrichEventFromExternal } from '@/src/domains/events/enrichment/enrich-event'
import type { FutureEvent } from '@/src/core/types'

const VALID_VENUE_ID = '11111111-1111-1111-1111-111111111111'
const VALID_EVENT_ID = '22222222-2222-2222-2222-222222222222'
const VALID_ARTIST_ID = '33333333-3333-3333-3333-333333333333'

/**
 * `removeEvent` consulta el RPC `is_moderator` antes de borrar nada, porque
 * `lineups` no cascadea y un borrado frenado por RLS a mitad de camino dejaba
 * el recital sin lineup. Por defecto los tests corren como moderador; los que
 * prueban el rechazo lo sobrescriben.
 */
const moderatorRpc = vi.fn(() => Promise.resolve({ data: true, error: null }))

function makeQueryBuilder(result: { data: unknown; error: unknown }) {
  const builder: Record<string, unknown> = {}
  const chain = () => builder
  builder.insert = vi.fn(chain)
  builder.select = vi.fn(chain)
  builder.eq = vi.fn(chain)
  builder.delete = vi.fn(chain)
  builder.single = vi.fn(() => Promise.resolve(result))
  builder.then = (onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
    Promise.resolve(result).then(onFulfilled, onRejected)
  return builder
}

describe('insertEvent', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getCurrentUserId).mockResolvedValue('user-1')
  })

  it('rejects an unauthenticated caller', async () => {
    vi.mocked(getCurrentUserId).mockResolvedValue(null)
    const result = await insertEvent({ name: 'Show', date: '2024-01-01', venue_id: VALID_VENUE_ID } as never)
    expect(result.error).toBeTruthy()
    expect(mockCreateClient).not.toHaveBeenCalled()
  })

  it('rejects a missing name, date, or venue', async () => {
    const noName = await insertEvent({ name: '', date: '2024-01-01', venue_id: VALID_VENUE_ID } as never)
    expect(noName.error).toBeTruthy()

    const noDate = await insertEvent({ name: 'Show', date: '', venue_id: VALID_VENUE_ID } as never)
    expect(noDate.error).toBeTruthy()

    const noVenue = await insertEvent({ name: 'Show', date: '2024-01-01', venue_id: '' } as never)
    expect(noVenue.error).toBeTruthy()

    expect(mockCreateClient).not.toHaveBeenCalled()
  })

  it('rejects an invalid artist id in the lineup without inserting lineups', async () => {
    const eventsBuilder = makeQueryBuilder({ data: { id: VALID_EVENT_ID }, error: null })
    const lineupsBuilder = makeQueryBuilder({ data: null, error: null })
    const fromMock = vi.fn((table: string) => (table === 'events' ? eventsBuilder : lineupsBuilder))
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock, rpc: moderatorRpc }))

    const result = await insertEvent({
      name: 'Show',
      date: '2024-01-01',
      venue_id: VALID_VENUE_ID,
      artist_ids: ['not-a-uuid'],
    } as never)

    expect(result).toEqual({ error: 'ID de artista inválido.' })
    expect(lineupsBuilder.insert).not.toHaveBeenCalled()
  })

  it('creates the event, inserts lineups, and returns the new id', async () => {
    const eventsBuilder = makeQueryBuilder({ data: { id: VALID_EVENT_ID }, error: null })
    const lineupsBuilder = makeQueryBuilder({ data: null, error: null })
    const fromMock = vi.fn((table: string) => (table === 'events' ? eventsBuilder : lineupsBuilder))
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock, rpc: moderatorRpc }))

    const result = await insertEvent({
      name: 'Show',
      date: '2024-01-01',
      venue_id: VALID_VENUE_ID,
      artist_ids: [VALID_ARTIST_ID],
    } as never)

    expect(lineupsBuilder.insert).toHaveBeenCalledWith([
      { event_id: VALID_EVENT_ID, artist_id: VALID_ARTIST_ID, b2b_group: null },
    ])
    expect(result).toEqual({ id: VALID_EVENT_ID })
  })

  // Issue #56: dos artistas en el mismo b2bGroup comparten un b2b_group
  // fresco al insertarse.
  it('assigns a shared b2b_group to a real B2B pair', async () => {
    const eventsBuilder = makeQueryBuilder({ data: { id: VALID_EVENT_ID }, error: null })
    const lineupsBuilder = makeQueryBuilder({ data: null, error: null })
    const fromMock = vi.fn((table: string) => (table === 'events' ? eventsBuilder : lineupsBuilder))
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock, rpc: moderatorRpc }))

    const OTHER_ARTIST_ID = '11111111-1111-1111-1111-111111111111'
    await insertEvent({
      name: 'Show',
      date: '2024-01-01',
      venue_id: VALID_VENUE_ID,
      artist_ids: [VALID_ARTIST_ID, OTHER_ARTIST_ID],
      b2b_groups: [[VALID_ARTIST_ID, OTHER_ARTIST_ID]],
    } as never)

    const insertMock = lineupsBuilder.insert as {
      mock: { calls: Array<[Array<{ event_id: string; artist_id: string; b2b_group: string | null }>]> }
    }
    const [rows] = insertMock.mock.calls[0]
    expect(rows[0].b2b_group).not.toBeNull()
    expect(rows[0].b2b_group).toBe(rows[1].b2b_group)
  })

  // The event used to redirect as if everything succeeded even when the
  // lineup insert silently failed, losing the artist link with no
  // indication anything went wrong.
  it('returns the error alongside the new id when the lineup insert fails', async () => {
    const eventsBuilder = makeQueryBuilder({ data: { id: VALID_EVENT_ID }, error: null })
    const lineupsBuilder = makeQueryBuilder({ data: null, error: { message: 'boom' } })
    const fromMock = vi.fn((table: string) => (table === 'events' ? eventsBuilder : lineupsBuilder))
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock, rpc: moderatorRpc }))

    const result = await insertEvent({
      name: 'Show',
      date: '2024-01-01',
      venue_id: VALID_VENUE_ID,
      artist_ids: [VALID_ARTIST_ID],
    } as never)

    expect(result.error).toBeTruthy()
    expect(result.id).toBe(VALID_EVENT_ID)
  })

  it('rejects an unparseable date', async () => {
    const result = await insertEvent({
      name: 'Show',
      date: 'not-a-date',
      venue_id: VALID_VENUE_ID,
    } as never)
    expect(result.error).toBeTruthy()
    expect(mockCreateClient).not.toHaveBeenCalled()
  })
})

describe('addExternalEvent', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getCurrentUserId).mockResolvedValue('user-1')
  })

  const baseEvent: FutureEvent = {
    title: 'Show en Niceto',
    datetime: '2024-05-01T20:00:00Z',
    venue: { name: 'Niceto Club', city: 'CABA', country: 'AR' },
    lineup: ['Bandalos Chinos'],
  } as FutureEvent

  it('rejects an unauthenticated caller', async () => {
    vi.mocked(getCurrentUserId).mockResolvedValue(null)
    const result = await addExternalEvent(baseEvent)
    expect(result.error).toBeTruthy()
    expect(mockCreateClient).not.toHaveBeenCalled()
  })

  it('rejects an event with no venue', async () => {
    const result = await addExternalEvent({ ...baseEvent, venue: null } as never)
    expect(result.error).toBeTruthy()
    expect(mockCreateClient).not.toHaveBeenCalled()
  })

  it('rejects an event with no date', async () => {
    const result = await addExternalEvent({ ...baseEvent, datetime: '' } as never)
    expect(result.error).toBeTruthy()
  })

  it(
    'finds-or-creates the venue and artist through the shared helper, ' +
      'then links the lineup and returns the new event id without redirecting',
    async () => {
      mockFindOrCreateByName
        .mockResolvedValueOnce({ id: VALID_VENUE_ID })
        .mockResolvedValueOnce({ id: VALID_ARTIST_ID })

      const eventsBuilder = makeQueryBuilder({ data: { id: VALID_EVENT_ID }, error: null })
      const lineupsBuilder = makeQueryBuilder({ data: null, error: null })
      const fromMock = vi.fn((table: string) => (table === 'events' ? eventsBuilder : lineupsBuilder))
      mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock, rpc: moderatorRpc }))

      const result = await addExternalEvent(baseEvent)

      expect(mockFindOrCreateByName).toHaveBeenNthCalledWith(
        1,
        expect.anything(),
        'venues',
        'Niceto Club',
        { city: 'CABA', country: 'AR' }
      )
      expect(mockFindOrCreateByName).toHaveBeenNthCalledWith(
        2,
        expect.anything(),
        'artists',
        'Bandalos Chinos'
      )
      // La fecha se normaliza a ISO canónico antes de insertar: el crudo de
      // cada fuente externa pasa por parseExternalDateTime, así que llega con
      // los milisegundos explícitos. Mismo instante que el '...T20:00:00Z' de
      // entrada.
      expect(eventsBuilder.insert).toHaveBeenCalledWith({
        name: 'Show en Niceto',
        date: '2024-05-01T20:00:00.000Z',
        venue_id: VALID_VENUE_ID,
      })
      expect(lineupsBuilder.insert).toHaveBeenCalledWith({
        event_id: VALID_EVENT_ID,
        artist_id: VALID_ARTIST_ID,
      })
      expect(result).toEqual({ eventId: VALID_EVENT_ID })
    }
  )

  // The caller used to get back `{ eventId }` with no `error` even when the
  // lineup insert failed, so the UI navigated straight to the new event as
  // if the artist link had been saved.
  it('returns an error alongside the event id when the lineup insert fails', async () => {
    mockFindOrCreateByName
      .mockResolvedValueOnce({ id: VALID_VENUE_ID })
      .mockResolvedValueOnce({ id: VALID_ARTIST_ID })

    const eventsBuilder = makeQueryBuilder({ data: { id: VALID_EVENT_ID }, error: null })
    const lineupsBuilder = makeQueryBuilder({ data: null, error: { message: 'boom' } })
    const fromMock = vi.fn((table: string) => (table === 'events' ? eventsBuilder : lineupsBuilder))
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock, rpc: moderatorRpc }))

    const result = await addExternalEvent(baseEvent)

    expect(result.error).toBeTruthy()
    expect(result.eventId).toBe(VALID_EVENT_ID)
  })

  // Setlist.fm imports pass the real setlist as `notes` so it doesn't get
  // discarded — persisted by creating the attendance row directly in 'went'
  // (a setlist only exists for a show that already happened), so the notes
  // are visible without an extra status-change step.
  it('creates a "went" attendance row with the notes when notes are passed', async () => {
    mockFindOrCreateByName
      .mockResolvedValueOnce({ id: VALID_VENUE_ID })
      .mockResolvedValueOnce({ id: VALID_ARTIST_ID })

    const eventsBuilder = makeQueryBuilder({ data: { id: VALID_EVENT_ID }, error: null })
    const lineupsBuilder = makeQueryBuilder({ data: null, error: null })
    const attendanceUpsert = vi.fn(() => Promise.resolve({ error: null }))
    const fromMock = vi.fn((table: string) => {
      if (table === 'events') return eventsBuilder
      if (table === 'lineups') return lineupsBuilder
      return { upsert: attendanceUpsert }
    })
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock, rpc: moderatorRpc }))

    const result = await addExternalEvent(baseEvent, undefined, '1. Cumbia Rara\n2. Ela')

    expect(attendanceUpsert).toHaveBeenCalledWith(
      { event_id: VALID_EVENT_ID, user_id: 'user-1', status: 'went', notes: '1. Cumbia Rara\n2. Ela' },
      { onConflict: 'event_id,user_id' }
    )
    expect(result).toEqual({ eventId: VALID_EVENT_ID })
  })

  it('does not touch attendance when no notes are passed', async () => {
    mockFindOrCreateByName
      .mockResolvedValueOnce({ id: VALID_VENUE_ID })
      .mockResolvedValueOnce({ id: VALID_ARTIST_ID })

    const eventsBuilder = makeQueryBuilder({ data: { id: VALID_EVENT_ID }, error: null })
    const lineupsBuilder = makeQueryBuilder({ data: null, error: null })
    const attendanceUpsert = vi.fn(() => Promise.resolve({ error: null }))
    const fromMock = vi.fn((table: string) => {
      if (table === 'events') return eventsBuilder
      if (table === 'lineups') return lineupsBuilder
      return { upsert: attendanceUpsert }
    })
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock, rpc: moderatorRpc }))

    await addExternalEvent(baseEvent)

    expect(attendanceUpsert).not.toHaveBeenCalled()
  })

  it('stops and returns the error when the venue cannot be found or created', async () => {
    mockFindOrCreateByName.mockResolvedValueOnce({ error: 'boom' })

    const result = await addExternalEvent(baseEvent)

    expect(result).toEqual({ error: 'boom' })
    expect(mockFindOrCreateByName).toHaveBeenCalledTimes(1)
  })

  it('falls back to "Artista" when no artist name can be derived', async () => {
    mockFindOrCreateByName
      .mockResolvedValueOnce({ id: VALID_VENUE_ID })
      .mockResolvedValueOnce({ id: VALID_ARTIST_ID })
    const eventsBuilder = makeQueryBuilder({ data: { id: VALID_EVENT_ID }, error: null })
    const lineupsBuilder = makeQueryBuilder({ data: null, error: null })
    const fromMock = vi.fn((table: string) => (table === 'events' ? eventsBuilder : lineupsBuilder))
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock, rpc: moderatorRpc }))

    await addExternalEvent({
      title: '',
      datetime: '2024-05-01T20:00:00Z',
      venue: { name: 'Niceto Club', city: null, country: null },
      lineup: [],
    } as never)

    expect(mockFindOrCreateByName).toHaveBeenNthCalledWith(2, expect.anything(), 'artists', 'Artista')
  })
})

describe('modifyEvent', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getCurrentUserId).mockResolvedValue('user-1')
  })

  it('rejects an unauthenticated caller', async () => {
    vi.mocked(getCurrentUserId).mockResolvedValue(null)
    const result = await modifyEvent(VALID_EVENT_ID, {})
    expect(result.error).toBeTruthy()
    expect(mockCreateClient).not.toHaveBeenCalled()
  })

  it('rejects a truthy but unparseable date, without touching the client', async () => {
    const result = await modifyEvent(VALID_EVENT_ID, { date: 'not-a-date' })
    expect(result.error).toBeTruthy()
    expect(mockCreateClient).not.toHaveBeenCalled()
  })

  it('rejects an invalid event id', async () => {
    const result = await modifyEvent('not-a-uuid', {})
    expect(result.error).toBeTruthy()
    expect(mockCreateClient).not.toHaveBeenCalled()
  })

  it('reports an update that touched no rows, leaving the lineup alone', async () => {
    const eventsBuilder = makeQueryBuilder({ data: [], error: null }) as Record<string, unknown>
    eventsBuilder.update = vi.fn(() => eventsBuilder)
    const lineupsBuilder = makeQueryBuilder({ data: null, error: null })
    const fromMock = vi.fn((table: string) => (table === 'events' ? eventsBuilder : lineupsBuilder))
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock, rpc: moderatorRpc }))

    const result = await modifyEvent(VALID_EVENT_ID, { name: 'New name', artist_ids: [VALID_ARTIST_ID] })

    expect(result.error).toBeTruthy()
    expect(lineupsBuilder.delete).not.toHaveBeenCalled()
  })

  it('replaces the lineup atomically via replace_event_lineup RPC', async () => {
    const eventsBuilder = makeQueryBuilder({ data: null, error: null })
    const lineupsBuilder = makeQueryBuilder({ data: null, error: null })
    const fromMock = vi.fn((table: string) => (table === 'events' ? eventsBuilder : lineupsBuilder))
    const rpcMock = vi.fn(() => Promise.resolve({ data: true, error: null }))
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock, rpc: rpcMock }))

    const result = await modifyEvent(VALID_EVENT_ID, { artist_ids: [VALID_ARTIST_ID] })

    expect(result).toEqual({})
    expect(lineupsBuilder.delete).not.toHaveBeenCalled()
    expect(rpcMock).toHaveBeenCalledWith('replace_event_lineup', {
      p_event_id: VALID_EVENT_ID,
      p_rows: [
        {
          artist_id: VALID_ARTIST_ID,
          b2b_group: null,
          stage: null,
          start_time: null,
          is_headliner: false,
        },
      ],
    })
  })

  it('rejects an invalid artist id when replacing the lineup, without touching the database', async () => {
    const result = await modifyEvent(VALID_EVENT_ID, { artist_ids: ['not-a-uuid'] })

    expect(result).toEqual({ error: 'ID de artista inválido.' })
    expect(mockCreateClient).not.toHaveBeenCalled()
  })

  it('returns an error when replace_event_lineup RPC fails (keeping previous lineup intact)', async () => {
    const eventsBuilder = makeQueryBuilder({ data: null, error: null })
    const lineupsBuilder = makeQueryBuilder({ data: null, error: null })
    const fromMock = vi.fn((table: string) => (table === 'events' ? eventsBuilder : lineupsBuilder))
    const rpcMock = vi.fn((fn: string) =>
      fn === 'can_edit_event'
        ? Promise.resolve({ data: true, error: null })
        : Promise.resolve({ data: null, error: { message: 'insert failed' } })
    )
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock, rpc: rpcMock }))

    const result = await modifyEvent(VALID_EVENT_ID, { artist_ids: [VALID_ARTIST_ID] })

    expect(result.error).toBeTruthy()
    expect(lineupsBuilder.delete).not.toHaveBeenCalled()
  })
})

describe('removeEvent', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getCurrentUserId).mockResolvedValue('user-1')
  })

  it('rejects an unauthenticated caller', async () => {
    vi.mocked(getCurrentUserId).mockResolvedValue(null)
    const result = await removeEvent(VALID_EVENT_ID)
    expect(result.error).toBeTruthy()
    expect(mockCreateClient).not.toHaveBeenCalled()
  })

  it('rejects an invalid event id', async () => {
    const result = await removeEvent('not-a-uuid')
    expect(result.error).toBeTruthy()
    expect(mockCreateClient).not.toHaveBeenCalled()
  })

  it('deletes lineups before the event', async () => {
    const eventsBuilder = makeQueryBuilder({ data: null, error: null })
    const lineupsBuilder = makeQueryBuilder({ data: null, error: null })
    const fromMock = vi.fn((table: string) => (table === 'events' ? eventsBuilder : lineupsBuilder))
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock, rpc: moderatorRpc }))

    await removeEvent(VALID_EVENT_ID)

    expect(lineupsBuilder.delete).toHaveBeenCalled()
    expect(eventsBuilder.delete).toHaveBeenCalled()
  })

  it('stops and returns the error when deleting lineups fails, without deleting the event', async () => {
    const eventsBuilder = makeQueryBuilder({ data: null, error: null })
    const lineupsBuilder = makeQueryBuilder({ data: null, error: { message: 'boom' } })
    const fromMock = vi.fn((table: string) => (table === 'events' ? eventsBuilder : lineupsBuilder))
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock, rpc: moderatorRpc }))

    const result = await removeEvent(VALID_EVENT_ID)

    expect(result.error).toBeTruthy()
    expect(eventsBuilder.delete).not.toHaveBeenCalled()
  })
})

describe('insertEvent / modifyEvent / removeEvent — sin redirect', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getCurrentUserId).mockResolvedValue('user-1')
  })

  it('insertEvent returns the new id, leaving navigation to the caller', async () => {
    const eventsBuilder = makeQueryBuilder({ data: { id: VALID_EVENT_ID }, error: null })
    mockCreateClient.mockReturnValue(Promise.resolve({ from: vi.fn(() => eventsBuilder), rpc: moderatorRpc }))

    const result = await insertEvent({ name: 'Show', date: '2024-01-01', venue_id: VALID_VENUE_ID } as never)

    expect(result).toEqual({ id: VALID_EVENT_ID })
  })

  // AllAccess/Passline no tienen API de búsqueda — issue #19 lo resuelve con
  // un link manual por evento en vez de una integración inventada.
  it('insertEvent trims and stores a provided ticket_url', async () => {
    const eventsBuilder = makeQueryBuilder({ data: { id: VALID_EVENT_ID }, error: null })
    mockCreateClient.mockReturnValue(Promise.resolve({ from: vi.fn(() => eventsBuilder), rpc: moderatorRpc }))

    await insertEvent({
      name: 'Show',
      date: '2024-01-01',
      venue_id: VALID_VENUE_ID,
      ticket_url: '  https://www.allaccess.com.ar/event/show  ',
    } as never)

    expect(eventsBuilder.insert).toHaveBeenCalledWith(
      expect.objectContaining({ ticket_url: 'https://www.allaccess.com.ar/event/show' })
    )
  })

  it('insertEvent stores null when ticket_url is omitted', async () => {
    const eventsBuilder = makeQueryBuilder({ data: { id: VALID_EVENT_ID }, error: null })
    mockCreateClient.mockReturnValue(Promise.resolve({ from: vi.fn(() => eventsBuilder), rpc: moderatorRpc }))

    await insertEvent({ name: 'Show', date: '2024-01-01', venue_id: VALID_VENUE_ID } as never)

    expect(eventsBuilder.insert).toHaveBeenCalledWith(expect.objectContaining({ ticket_url: null }))
  })

  it('insertEvent schedules the silent enrichment after saving, without running it before responding', async () => {
    const eventsBuilder = makeQueryBuilder({ data: { id: VALID_EVENT_ID }, error: null })
    const supabase = { from: vi.fn(() => eventsBuilder), rpc: moderatorRpc }
    mockCreateClient.mockReturnValue(Promise.resolve(supabase))

    const result = await insertEvent({ name: 'Show', date: '2024-05-01', venue_id: VALID_VENUE_ID } as never)

    expect(result).toEqual({ id: VALID_EVENT_ID })
    expect(after).toHaveBeenCalledTimes(1)
    expect(enrichEventFromExternal).not.toHaveBeenCalled()

    const scheduled = vi.mocked(after).mock.calls[0][0] as () => unknown
    await scheduled()
    expect(enrichEventFromExternal).toHaveBeenCalledWith(supabase, VALID_EVENT_ID)
  })

  it('insertEvent does not schedule the enrichment when the insert fails', async () => {
    const eventsBuilder = makeQueryBuilder({ data: null, error: { message: 'boom' } })
    mockCreateClient.mockReturnValue(Promise.resolve({ from: vi.fn(() => eventsBuilder), rpc: moderatorRpc }))

    const result = await insertEvent({ name: 'Show', date: '2024-05-01', venue_id: VALID_VENUE_ID } as never)

    expect(result.error).toBeTruthy()
    expect(after).not.toHaveBeenCalled()
  })

  it('insertEvent does not schedule the enrichment when the lineup insert fails', async () => {
    const eventsBuilder = makeQueryBuilder({ data: { id: VALID_EVENT_ID }, error: null })
    const lineupsBuilder = makeQueryBuilder({ data: null, error: { message: 'lineup boom' } })
    const fromMock = vi.fn((table: string) => (table === 'events' ? eventsBuilder : lineupsBuilder))
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock, rpc: moderatorRpc }))

    await insertEvent({
      name: 'Show',
      date: '2024-05-01',
      venue_id: VALID_VENUE_ID,
      artist_ids: [VALID_ARTIST_ID],
    } as never)

    expect(after).not.toHaveBeenCalled()
  })

  it('insertEvent stores a date without an hour as local midnight with time_known false', async () => {
    const eventsBuilder = makeQueryBuilder({ data: { id: VALID_EVENT_ID }, error: null })
    mockCreateClient.mockReturnValue(Promise.resolve({ from: vi.fn(() => eventsBuilder), rpc: moderatorRpc }))

    await insertEvent({ name: 'Show', date: '2024-05-01', venue_id: VALID_VENUE_ID } as never)

    expect(eventsBuilder.insert).toHaveBeenCalledWith(
      expect.objectContaining({ date: '2024-05-01T00:00:00-03:00', time_known: false })
    )
  })

  it('insertEvent keeps a full timestamp untouched and marks time_known true', async () => {
    const eventsBuilder = makeQueryBuilder({ data: { id: VALID_EVENT_ID }, error: null })
    mockCreateClient.mockReturnValue(Promise.resolve({ from: vi.fn(() => eventsBuilder), rpc: moderatorRpc }))

    await insertEvent({ name: 'Show', date: '2024-05-01T21:00:00-03:00', venue_id: VALID_VENUE_ID } as never)

    expect(eventsBuilder.insert).toHaveBeenCalledWith(
      expect.objectContaining({ date: '2024-05-01T21:00:00-03:00', time_known: true })
    )
  })

  it('modifyEvent updates and returns an empty result', async () => {
    const eventsBuilder = makeQueryBuilder({ data: [{ id: VALID_EVENT_ID }], error: null }) as Record<string, unknown>
    eventsBuilder.update = vi.fn(() => eventsBuilder)
    mockCreateClient.mockReturnValue(Promise.resolve({ from: vi.fn(() => eventsBuilder), rpc: moderatorRpc }))

    const result = await modifyEvent(VALID_EVENT_ID, { name: 'Nuevo nombre' })

    expect(result).toEqual({})
    expect(eventsBuilder.update).toHaveBeenCalledWith(expect.not.objectContaining({ ticket_url: expect.anything() }))
  })

  it('modifyEvent trims and stores a provided ticket_url', async () => {
    const eventsBuilder = makeQueryBuilder({ data: null, error: null }) as Record<string, unknown>
    eventsBuilder.update = vi.fn(() => eventsBuilder)
    mockCreateClient.mockReturnValue(Promise.resolve({ from: vi.fn(() => eventsBuilder), rpc: moderatorRpc }))

    await modifyEvent(VALID_EVENT_ID, { ticket_url: '  https://www.passline.com/eventos/show  ' })

    expect(eventsBuilder.update).toHaveBeenCalledWith(
      expect.objectContaining({ ticket_url: 'https://www.passline.com/eventos/show' })
    )
  })

  it('modifyEvent clears ticket_url to null when set to an empty string', async () => {
    const eventsBuilder = makeQueryBuilder({ data: null, error: null }) as Record<string, unknown>
    eventsBuilder.update = vi.fn(() => eventsBuilder)
    mockCreateClient.mockReturnValue(Promise.resolve({ from: vi.fn(() => eventsBuilder), rpc: moderatorRpc }))

    await modifyEvent(VALID_EVENT_ID, { ticket_url: '   ' })

    expect(eventsBuilder.update).toHaveBeenCalledWith(expect.objectContaining({ ticket_url: null }))
  })

  it('modifyEvent stores a date without an hour as local midnight with time_known false', async () => {
    const eventsBuilder = makeQueryBuilder({ data: null, error: null }) as Record<string, unknown>
    eventsBuilder.update = vi.fn(() => eventsBuilder)
    mockCreateClient.mockReturnValue(Promise.resolve({ from: vi.fn(() => eventsBuilder), rpc: moderatorRpc }))

    await modifyEvent(VALID_EVENT_ID, { date: '2024-05-01' })

    expect(eventsBuilder.update).toHaveBeenCalledWith(
      expect.objectContaining({ date: '2024-05-01T00:00:00-03:00', time_known: false })
    )
  })

  it('modifyEvent marks time_known true when the date carries an hour', async () => {
    const eventsBuilder = makeQueryBuilder({ data: null, error: null }) as Record<string, unknown>
    eventsBuilder.update = vi.fn(() => eventsBuilder)
    mockCreateClient.mockReturnValue(Promise.resolve({ from: vi.fn(() => eventsBuilder), rpc: moderatorRpc }))

    await modifyEvent(VALID_EVENT_ID, { date: '2024-05-01T23:15:00-03:00' })

    expect(eventsBuilder.update).toHaveBeenCalledWith(
      expect.objectContaining({ date: '2024-05-01T23:15:00-03:00', time_known: true })
    )
  })

  it('modifyEvent leaves time_known alone when no date is sent', async () => {
    const eventsBuilder = makeQueryBuilder({ data: null, error: null }) as Record<string, unknown>
    eventsBuilder.update = vi.fn(() => eventsBuilder)
    mockCreateClient.mockReturnValue(Promise.resolve({ from: vi.fn(() => eventsBuilder), rpc: moderatorRpc }))

    await modifyEvent(VALID_EVENT_ID, { name: 'Nuevo nombre' })

    expect(eventsBuilder.update).toHaveBeenCalledWith(expect.not.objectContaining({ time_known: expect.anything() }))
  })

  it('removeEvent deletes lineups and the event', async () => {
    // El delete del evento pide la fila de vuelta con .select('id'), así que
    // el mock tiene que devolverla: es lo que distingue un borrado real de uno
    // que RLS frenó, que en PostgREST llega como 0 filas sin error.
    const eventsBuilder = makeQueryBuilder({ data: [{ id: VALID_EVENT_ID }], error: null })
    const lineupsBuilder = makeQueryBuilder({ data: null, error: null })
    const fromMock = vi.fn((table: string) => (table === 'events' ? eventsBuilder : lineupsBuilder))
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock, rpc: moderatorRpc }))

    const result = await removeEvent(VALID_EVENT_ID)

    expect(lineupsBuilder.delete).toHaveBeenCalled()
    expect(eventsBuilder.delete).toHaveBeenCalled()
    expect(result).toEqual({})
  })

  it('removeEvent no borra nada cuando el usuario no es moderador', async () => {
    const eventsBuilder = makeQueryBuilder({ data: null, error: null })
    const lineupsBuilder = makeQueryBuilder({ data: null, error: null })
    const fromMock = vi.fn((table: string) => (table === 'events' ? eventsBuilder : lineupsBuilder))
    const notModerator = vi.fn(() => Promise.resolve({ data: false, error: null }))
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock, rpc: notModerator }))

    const result = await removeEvent(VALID_EVENT_ID)

    expect(result.error).toBeTruthy()
    expect(lineupsBuilder.delete).not.toHaveBeenCalled()
    expect(eventsBuilder.delete).not.toHaveBeenCalled()
  })

  it('removeEvent reporta error cuando RLS frena el borrado y no afecta filas', async () => {
    const eventsBuilder = makeQueryBuilder({ data: [], error: null })
    const lineupsBuilder = makeQueryBuilder({ data: null, error: null })
    const fromMock = vi.fn((table: string) => (table === 'events' ? eventsBuilder : lineupsBuilder))
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock, rpc: moderatorRpc }))

    const result = await removeEvent(VALID_EVENT_ID)

    expect(result.error).toBeTruthy()
  })
})

describe('findShowTonight', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('delega en la capa de datos y devuelve el show de esta noche', async () => {
    const now = new Date('2026-07-21T15:00:00Z')
    const rows = [
      { status: 'going', events: { id: 'e1', name: 'Show de esta noche', date: '2026-07-21T21:00:00-03:00', lineups: null } },
    ]
    const builder = makeQueryBuilder({ data: rows, error: null })
    mockCreateClient.mockReturnValue(Promise.resolve({ from: vi.fn(() => builder) }))

    const result = await findShowTonight('user-1', now)

    expect(result).toEqual({ id: 'e1', headliner: 'Show de esta noche', date: '2026-07-21T21:00:00-03:00', timeKnown: true })
  })

  it('devuelve null cuando no hay ningún show hoy', async () => {
    const builder = makeQueryBuilder({ data: [], error: null })
    mockCreateClient.mockReturnValue(Promise.resolve({ from: vi.fn(() => builder) }))

    await expect(findShowTonight('user-1')).resolves.toBeNull()
  })
})

describe('event edit permission and ticket link (#168)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getCurrentUserId).mockResolvedValue('user-1')
  })

  it('refuses an edit the database would not allow, without touching rows', async () => {
    const from = vi.fn()
    const rpc = vi.fn(() => Promise.resolve({ data: false, error: null }))
    mockCreateClient.mockReturnValue(Promise.resolve({ from, rpc }))

    const result = await modifyEvent(VALID_EVENT_ID, { artist_ids: [VALID_ARTIST_ID] })

    expect(result.error).toMatch(/moderador/)
    expect(rpc).toHaveBeenCalledWith('can_edit_event', { p_event_id: VALID_EVENT_ID })
    expect(from).not.toHaveBeenCalled()
  })

  it.each(['javascript:alert(1)', 'ftp://example.com', 'http:example.com', 'not a url'])(
    'rejects the ticket link %s on create and update',
    async (ticket_url) => {
      const created = await insertEvent({ name: 'x', date: '2030-01-01', venue_id: VALID_VENUE_ID, ticket_url })
      const updated = await modifyEvent(VALID_EVENT_ID, { ticket_url })

      expect(created.error).toMatch(/entradas/)
      expect(updated.error).toMatch(/entradas/)
      expect(mockCreateClient).not.toHaveBeenCalled()
    },
  )
})

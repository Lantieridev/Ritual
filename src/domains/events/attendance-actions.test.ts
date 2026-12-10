import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockCreateClient = vi.fn()

vi.mock('@/src/core/lib/supabase/server', () => ({
  createClient: () => mockCreateClient(),
}))

vi.mock('@/src/core/auth/session', () => ({
  getCurrentUserId: vi.fn(),
}))

import {
  getOrCreateAttendance,
  setAttendanceStatus,
  setTicket,
  removeAttendance,
  saveMemory,
} from '@/src/domains/events/attendance-actions'
import { getCurrentUserId } from '@/src/core/auth/session'

const VALID_EVENT_ID = '11111111-1111-1111-1111-111111111111'

// The event is not a festival day, so the festival-pass lookup finds nothing.
const NO_FESTIVAL_DAYS = {
  select: () => ({ eq: () => Promise.resolve({ data: [], error: null }) }),
}

function makeQueryBuilder(
  selectResult: { data: unknown; error: unknown },
  upsertResult: { data: unknown; error: unknown } = { data: null, error: null }
) {
  const builder: Record<string, unknown> = {}
  const chain = () => builder
  builder.select = vi.fn(chain)
  builder.eq = vi.fn(chain)
  builder.single = vi.fn(() => Promise.resolve(selectResult))
  builder.upsert = vi.fn(() => {
    const upsertBuilder: Record<string, unknown> = {}
    const upsertChain = () => upsertBuilder
    upsertBuilder.select = vi.fn(upsertChain)
    upsertBuilder.single = vi.fn(() => Promise.resolve(upsertResult))
    upsertBuilder.then = (onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
      Promise.resolve(upsertResult).then(onFulfilled, onRejected)
    return upsertBuilder
  })
  return builder
}

describe('getOrCreateAttendance', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getCurrentUserId).mockResolvedValue('user-1')
  })

  it('returns the existing row without writing when attendance already exists', async () => {
    const builder = makeQueryBuilder({ data: { id: 'att-1', status: 'going' }, error: null })
    const fromMock = vi.fn(() => builder)
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock }))

    const result = await getOrCreateAttendance(VALID_EVENT_ID)

    expect(result).toEqual({ id: 'att-1', status: 'going' })
    expect(builder.upsert).not.toHaveBeenCalled()
  })

  it(
    'upserts on conflict instead of a bare insert when creating ' +
      '(regression test: a bare insert would throw a unique-violation and return null ' +
      'if two requests race past the initial select at the same time)',
    async () => {
      const builder = makeQueryBuilder(
        { data: null, error: { code: 'PGRST116' } },
        { data: { id: 'att-new', status: 'interested' }, error: null }
      )
      const fromMock = vi.fn(() => builder)
      mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock }))

      const result = await getOrCreateAttendance(VALID_EVENT_ID)

      expect(builder.upsert).toHaveBeenCalledWith(
        { event_id: VALID_EVENT_ID, user_id: 'user-1', status: 'interested' },
        { onConflict: 'event_id,user_id', ignoreDuplicates: false }
      )
      expect(result).toEqual({ id: 'att-new', status: 'interested' })
    }
  )

  it('returns null for an invalid event id without touching the client', async () => {
    const result = await getOrCreateAttendance('not-a-uuid')

    expect(result).toBeNull()
    expect(mockCreateClient).not.toHaveBeenCalled()
  })

  it('returns null when there is no logged-in user', async () => {
    vi.mocked(getCurrentUserId).mockResolvedValue(null)

    const result = await getOrCreateAttendance(VALID_EVENT_ID)

    expect(result).toBeNull()
    expect(mockCreateClient).not.toHaveBeenCalled()
  })

  it('returns null when the upsert fails', async () => {
    const builder = makeQueryBuilder(
      { data: null, error: { code: 'PGRST116' } },
      { data: null, error: { message: 'boom' } }
    )
    const fromMock = vi.fn(() => builder)
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock }))

    const result = await getOrCreateAttendance(VALID_EVENT_ID)

    expect(result).toBeNull()
  })
})

describe('setAttendanceStatus', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getCurrentUserId).mockResolvedValue('user-1')
  })

  it('rejects an invalid event id', async () => {
    const result = await setAttendanceStatus('not-a-uuid', 'going')

    expect(result).toEqual({ error: 'Evento inválido.' })
    expect(mockCreateClient).not.toHaveBeenCalled()
  })

  it('rejects an invalid status', async () => {
    const result = await setAttendanceStatus(VALID_EVENT_ID, 'maybe' as never)

    expect(result).toEqual({ error: 'Estado de asistencia inválido.' })
    expect(mockCreateClient).not.toHaveBeenCalled()
  })

  it('requires a logged-in user', async () => {
    vi.mocked(getCurrentUserId).mockResolvedValue(null)

    const result = await setAttendanceStatus(VALID_EVENT_ID, 'going')

    expect(result).toEqual({ error: 'Usuario no autenticado' })
  })

  it('upserts the status in a single atomic call, not a select-then-write', async () => {
    const eventBuilder = makeQueryBuilder({ data: { date: '2020-01-01' }, error: null })
    const upsertMock = vi.fn(() => Promise.resolve({ error: null }))
    const fromMock = vi.fn((table: string) =>
      table === 'events' ? eventBuilder : table === 'festival_events' ? NO_FESTIVAL_DAYS : { upsert: upsertMock }
    )
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock }))

    const result = await setAttendanceStatus(VALID_EVENT_ID, 'went')

    expect(upsertMock).toHaveBeenCalledWith(
      { event_id: VALID_EVENT_ID, user_id: 'user-1', status: 'went' },
      { onConflict: 'event_id,user_id' }
    )
    expect(result).toEqual({})
  })

  it('returns a sanitized error when the upsert fails', async () => {
    const eventBuilder = makeQueryBuilder({ data: { date: '2020-01-01' }, error: null })
    const upsertMock = vi.fn(() =>
      Promise.resolve({ error: { message: 'duplicate key value violates unique constraint' } })
    )
    const fromMock = vi.fn((table: string) =>
      table === 'events' ? eventBuilder : table === 'festival_events' ? NO_FESTIVAL_DAYS : { upsert: upsertMock }
    )
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock }))

    const result = await setAttendanceStatus(VALID_EVENT_ID, 'went')

    expect(result.error).toBe('Ya existe un registro con esos datos.')
  })
})

describe('saveMemory', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getCurrentUserId).mockResolvedValue('user-1')
  })

  it('rejects an invalid event id', async () => {
    const result = await saveMemory('not-a-uuid', {})

    expect(result).toEqual({ error: 'Evento inválido.' })
  })

  it('rejects an out-of-range rating', async () => {
    const result = await saveMemory(VALID_EVENT_ID, { rating: 9 })

    expect(result.error).toBeTruthy()
    expect(mockCreateClient).not.toHaveBeenCalled()
  })

  it('fails gracefully when the underlying attendance cannot be obtained', async () => {
    const result = await saveMemory('not-a-uuid', { rating: 4 })

    expect(result.error).toBeTruthy()
  })

  it('updates only the fields that were actually passed, scoped by attendance id', async () => {
    const attendanceSelectBuilder = makeQueryBuilder(
      { data: { id: 'att-1', status: 'went' }, error: null }
    )
    const updateEq = vi.fn(() => Promise.resolve({ error: null }))
    const updateMock = vi.fn(() => ({ eq: updateEq }))
    let callCount = 0
    const fromMock = vi.fn((table: string) => {
      if (table === 'events') return makeQueryBuilder({ data: { date: '2020-01-01' }, error: null })
      callCount++
      return callCount === 1 ? attendanceSelectBuilder : { update: updateMock }
    })
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock }))

    const result = await saveMemory(VALID_EVENT_ID, { rating: 5, review: 'Genial' })

    expect(updateMock).toHaveBeenCalledWith({ rating: 5, review: 'Genial' })
    expect(updateEq).toHaveBeenCalledWith('id', 'att-1')
    expect(result).toEqual({})
  })

  // Issue #62: reducción de daños.
  it('includes used_ear_protection in the update payload when passed', async () => {
    const attendanceSelectBuilder = makeQueryBuilder(
      { data: { id: 'att-1', status: 'went' }, error: null }
    )
    const updateEq = vi.fn(() => Promise.resolve({ error: null }))
    const updateMock = vi.fn(() => ({ eq: updateEq }))
    let callCount = 0
    const fromMock = vi.fn((table: string) => {
      if (table === 'events') return makeQueryBuilder({ data: { date: '2020-01-01' }, error: null })
      callCount++
      return callCount === 1 ? attendanceSelectBuilder : { update: updateMock }
    })
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock }))

    await saveMemory(VALID_EVENT_ID, { usedEarProtection: true })

    expect(updateMock).toHaveBeenCalledWith({ used_ear_protection: true })
  })

  // Issue #28: zona/sector.
  it('sanitizes and includes zone in the update payload when passed', async () => {
    const attendanceSelectBuilder = makeQueryBuilder(
      { data: { id: 'att-1', status: 'went' }, error: null }
    )
    const updateEq = vi.fn(() => Promise.resolve({ error: null }))
    const updateMock = vi.fn(() => ({ eq: updateEq }))
    let callCount = 0
    const fromMock = vi.fn((table: string) => {
      if (table === 'events') return makeQueryBuilder({ data: { date: '2020-01-01' }, error: null })
      callCount++
      return callCount === 1 ? attendanceSelectBuilder : { update: updateMock }
    })
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock }))

    await saveMemory(VALID_EVENT_ID, { zone: '  Campo General  ' })

    expect(updateMock).toHaveBeenCalledWith({ zone: 'Campo General' })
  })

  it('clears the zone with an empty string, same as the ticket link convention', async () => {
    const attendanceSelectBuilder = makeQueryBuilder(
      { data: { id: 'att-1', status: 'went' }, error: null }
    )
    const updateEq = vi.fn(() => Promise.resolve({ error: null }))
    const updateMock = vi.fn(() => ({ eq: updateEq }))
    let callCount = 0
    const fromMock = vi.fn((table: string) => {
      if (table === 'events') return makeQueryBuilder({ data: { date: '2020-01-01' }, error: null })
      callCount++
      return callCount === 1 ? attendanceSelectBuilder : { update: updateMock }
    })
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock }))

    await saveMemory(VALID_EVENT_ID, { zone: '' })

    expect(updateMock).toHaveBeenCalledWith({ zone: null })
  })

  it('returns a sanitized error when the attendance update fails', async () => {
    const attendanceSelectBuilder = makeQueryBuilder(
      { data: { id: 'att-1', status: 'went' }, error: null }
    )
    const updateEq = vi.fn(() => Promise.resolve({ error: { message: 'boom' } }))
    const updateMock = vi.fn(() => ({ eq: updateEq }))
    let callCount = 0
    const fromMock = vi.fn((table: string) => {
      if (table === 'events') return makeQueryBuilder({ data: { date: '2020-01-01' }, error: null })
      callCount++
      return callCount === 1 ? attendanceSelectBuilder : { update: updateMock }
    })
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock }))

    const result = await saveMemory(VALID_EVENT_ID, { notes: 'nota' })

    expect(result.error).toBeTruthy()
  })

  it('on a past show with no row, creates went instead of interested', async () => {
    const pastEventBuilder = makeQueryBuilder({ data: { date: '2020-01-01' }, error: null })
    const attendanceBuilder = makeQueryBuilder(
      { data: null, error: { code: 'PGRST116' } },
      { data: { id: 'att-new', status: 'went' }, error: null }
    )
    const updateEq = vi.fn(() => Promise.resolve({ error: null }))
    const updateMock = vi.fn(() => ({ eq: updateEq }))
    const fromMock = vi.fn((table: string) => {
      if (table === 'events') return pastEventBuilder
      return attendanceBuilder.upsert ? { ...attendanceBuilder, update: updateMock } : { update: updateMock }
    })
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock }))

    const result = await saveMemory(VALID_EVENT_ID, { rating: 5 })

    expect(result).toEqual({})
    expect(attendanceBuilder.upsert).toHaveBeenCalledWith(
      { event_id: VALID_EVENT_ID, user_id: 'user-1', status: 'went' },
      { onConflict: 'event_id,user_id', ignoreDuplicates: false }
    )
  })
})

describe('setAttendanceStatus date rules', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getCurrentUserId).mockResolvedValue('user-1')
  })

  it('rejects went on a future show', async () => {
    const eventBuilder = makeQueryBuilder({ data: { date: '2099-01-01' }, error: null })
    const fromMock = vi.fn(() => eventBuilder)
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock }))

    const result = await setAttendanceStatus(VALID_EVENT_ID, 'went')

    expect(result).toEqual({ error: 'Ese estado no corresponde a la fecha del show.' })
  })

  it('rejects going on a past show', async () => {
    const eventBuilder = makeQueryBuilder({ data: { date: '2020-01-01' }, error: null })
    const fromMock = vi.fn(() => eventBuilder)
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock }))

    const result = await setAttendanceStatus(VALID_EVENT_ID, 'going')

    expect(result).toEqual({ error: 'Ese estado no corresponde a la fecha del show.' })
  })

  it('accepts both going and went on the show day', async () => {
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Argentina/Buenos_Aires',
    }).format(new Date())
    const eventBuilder = makeQueryBuilder({ data: { date: today }, error: null })
    const upsertMock = vi.fn(() => Promise.resolve({ error: null }))
    const fromMock = vi.fn((table: string) =>
      table === 'events' ? eventBuilder : table === 'festival_events' ? NO_FESTIVAL_DAYS : { upsert: upsertMock }
    )
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock }))

    expect(await setAttendanceStatus(VALID_EVENT_ID, 'going')).toEqual({})
    expect(await setAttendanceStatus(VALID_EVENT_ID, 'went')).toEqual({})
  })
})

describe('setTicket', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getCurrentUserId).mockResolvedValue('user-1')
  })

  it('refuses when attendance is not going or went', async () => {
    const attendanceBuilder = makeQueryBuilder({ data: { id: 'att-1', status: 'interested' }, error: null })
    const fromMock = vi.fn(() => attendanceBuilder)
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock }))

    const result = await setTicket(VALID_EVENT_ID, true, 'Campo')

    expect(result).toEqual({ error: 'Marcá "Voy" antes de cargar tu entrada.' })
  })

  it('writes has_ticket and sanitized zone when attendance is going', async () => {
    const attendanceBuilder = makeQueryBuilder({ data: { id: 'att-1', status: 'going' }, error: null })
    const updateEq = vi.fn(() => Promise.resolve({ error: null }))
    const updateMock = vi.fn(() => ({ eq: updateEq }))
    let callCount = 0
    const fromMock = vi.fn(() => {
      callCount++
      return callCount === 1 ? attendanceBuilder : { update: updateMock }
    })
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock }))

    const result = await setTicket(VALID_EVENT_ID, true, '  Platea Alta  ')

    expect(result).toEqual({})
    expect(updateMock).toHaveBeenCalledWith({ has_ticket: true, zone: 'Platea Alta' })
    expect(updateEq).toHaveBeenCalledWith('id', 'att-1')
  })
})

describe('removeAttendance', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getCurrentUserId).mockResolvedValue('user-1')
  })

  it('deletes the attendance row for the current user and event', async () => {
    const eqUser = vi.fn(() => Promise.resolve({ error: null }))
    const eqEvent = vi.fn(() => ({ eq: eqUser }))
    const deleteMock = vi.fn(() => ({ eq: eqEvent }))
    const fromMock = vi.fn(() => ({ delete: deleteMock }))
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock }))

    const result = await removeAttendance(VALID_EVENT_ID)

    expect(result).toEqual({})
    expect(eqEvent).toHaveBeenCalledWith('event_id', VALID_EVENT_ID)
    expect(eqUser).toHaveBeenCalledWith('user_id', 'user-1')
  })
})

describe('setAttendanceStatus with a festival pass', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getCurrentUserId).mockResolvedValue('user-1')
  })

  // A thenable query chain that resolves to `result` whatever filters are applied.
  function chainResolving(result: { data: unknown; error: unknown }) {
    const chain: Record<string, unknown> = {}
    for (const method of ['select', 'eq', 'in', 'update']) chain[method] = vi.fn(() => chain)
    chain.then = (onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
      Promise.resolve(result).then(onFulfilled, onRejected)
    return chain
  }

  function clientWith(passRows: unknown[]) {
    const eventBuilder = makeQueryBuilder({ data: { date: '2099-01-01' }, error: null })
    const attendanceUpdate = chainResolving({ data: null, error: null })
    const attendance = {
      upsert: vi.fn(() => Promise.resolve({ error: null })),
      update: vi.fn(() => attendanceUpdate),
    }
    const festivalDays = chainResolving({ data: [{ festival_id: 'fest-1' }], error: null })
    const passes = chainResolving({ data: passRows, error: null })
    const fromMock = vi.fn((table: string) => {
      if (table === 'events') return eventBuilder
      if (table === 'attendance') return attendance
      if (table === 'festival_events') return festivalDays
      return passes
    })
    mockCreateClient.mockReturnValue(Promise.resolve({ from: fromMock }))
    return { attendance, attendanceUpdate }
  }

  it('marks the ticket when the user goes to a day of a festival they hold a pass for', async () => {
    const { attendance, attendanceUpdate } = clientWith([{ festival_id: 'fest-1' }])

    expect(await setAttendanceStatus(VALID_EVENT_ID, 'going')).toEqual({})

    expect(attendance.update).toHaveBeenCalledWith({ has_ticket: true })
    expect(attendanceUpdate.eq).toHaveBeenCalledWith('event_id', VALID_EVENT_ID)
    expect(attendanceUpdate.eq).toHaveBeenCalledWith('user_id', 'user-1')
  })

  it('leaves the ticket alone without a pass', async () => {
    const { attendance } = clientWith([])

    expect(await setAttendanceStatus(VALID_EVENT_ID, 'going')).toEqual({})

    expect(attendance.update).not.toHaveBeenCalled()
  })

  it('does not look for a pass when the user is not going', async () => {
    const { attendance } = clientWith([{ festival_id: 'fest-1' }])

    expect(await setAttendanceStatus(VALID_EVENT_ID, 'interested')).toEqual({})

    expect(attendance.update).not.toHaveBeenCalled()
  })
})

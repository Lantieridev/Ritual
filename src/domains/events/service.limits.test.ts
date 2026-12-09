import { describe, it, expect, vi, beforeEach } from 'vitest'

const getEventsMock = vi.fn(async () => [])
const getEventsWithAttendanceMock = vi.fn(async () => [])
const getEventIdsForSitemapMock = vi.fn(async () => [])
const getUpcomingEventsMock = vi.fn(async () => [])
const loadSuggestionCandidatesMock = vi.fn(async () => [])
const getCurrentUserIdMock = vi.fn<() => Promise<string | null>>(async () => 'user-1')

vi.mock('./data', () => ({
  getEvents: getEventsMock,
  getEventsWithAttendance: getEventsWithAttendanceMock,
  getEventById: vi.fn(async () => null),
  getEventIdsForSitemap: getEventIdsForSitemapMock,
  getMyEvents: vi.fn(async () => []),
  getUpcomingEvents: getUpcomingEventsMock,
  getShowTonight: vi.fn(async () => null),
  listSuggestionCandidates: loadSuggestionCandidatesMock,
  loadSuggestionCandidates: loadSuggestionCandidatesMock,
}))

vi.mock('@/src/core/auth/session', () => ({
  getCurrentUserId: getCurrentUserIdMock,
}))

describe('events service bounded query delegation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getCurrentUserIdMock.mockResolvedValue('user-1')
  })

  it('forwards limit and offset options in listEvents', async () => {
    const { listEvents } = await import('./service')
    await listEvents({ limit: 25, offset: 50 })
    expect(getEventsMock).toHaveBeenCalledWith({ limit: 25, offset: 50 })
  })

  it('forwards limit and offset options in listEventsWithAttendance', async () => {
    const { listEventsWithAttendance } = await import('./service')
    await listEventsWithAttendance({ limit: 15, offset: 30 })
    expect(getEventsWithAttendanceMock).toHaveBeenCalledWith({ limit: 15, offset: 30 })
  })

  it('forwards explicit limit in listUpcomingEvents', async () => {
    const { listUpcomingEvents } = await import('./service')
    await listUpcomingEvents(10)
    expect(getUpcomingEventsMock).toHaveBeenCalledWith(10)
  })

  it('bounds demo upcoming events to the provided limit or default 6', async () => {
    getCurrentUserIdMock.mockResolvedValue(null)
    const { listUpcomingEvents } = await import('./service')
    const defaultList = await listUpcomingEvents()
    expect(defaultList.length).toBeLessThanOrEqual(6)

    const limitedList = await listUpcomingEvents(2)
    expect(limitedList.length).toBeLessThanOrEqual(2)
  })

  it('delegates sitemap and suggestion candidate queries to bounded data loaders', async () => {
    const { listEventIdsForSitemap, listSuggestionCandidates } = await import('./service')
    await listEventIdsForSitemap()
    expect(getEventIdsForSitemapMock).toHaveBeenCalledTimes(1)

    const now = new Date('2026-01-01T00:00:00Z')
    await listSuggestionCandidates(now)
    expect(loadSuggestionCandidatesMock).toHaveBeenCalledWith(now)
  })
})

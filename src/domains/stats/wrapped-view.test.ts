import { describe, it, expect } from 'vitest'
import { buildWrappedSummary } from '@/src/domains/stats/wrapped-view'
import type { StatsData } from '@/src/domains/stats/data'
import type { EventWithAttendance } from '@/src/domains/events/data'

function emptyLifetimeStats(showsByYear: Record<string, number> = {}): StatsData {
  return {
    totalShows: 0,
    showsAttended: 0,
    showsGoing: 0,
    showsInterested: 0,
    uniqueArtists: 0,
    uniqueVenues: 0,
    uniqueCities: [],
    uniqueCountries: [],
    showsByYear,
    topArtists: [],
    topCities: [],
    artistDiscovery: { firstTime: 0, repeat: 0 },
    topVenues: [],
    averageRating: null,
    totalRated: 0,
    rainyShows: 0,
    totalWithWeather: 0,
    earProtectionShows: 0,
    totalWithEarProtectionAnswer: 0,
    recentActivity: [],
    countries: [],
    upcomingByYear: {},
    nextShow: null,
  }
}

function makeEvent(overrides: Partial<EventWithAttendance> & { id: string; date: string }): EventWithAttendance {
  return {
    name: null,
    venue_id: null,
    venues: null,
    lineups: null,
    attendance: [],
    ...overrides,
  } as EventWithAttendance
}

function att(id: string, status: string): NonNullable<EventWithAttendance['attendance']>[number] {
  return { id, status, user_id: 'u1', rating: null, review: null }
}

describe('buildWrappedSummary', () => {
  it('only counts "went" shows from the selected year, sorted ascending', () => {
    const events = [
      makeEvent({ id: 'went-2026-late', date: '2026-08-01', attendance: [att('a1', 'went')] }),
      makeEvent({ id: 'went-2026-early', date: '2026-02-01', attendance: [att('a2', 'went')] }),
      makeEvent({ id: 'going-2026', date: '2026-05-01', attendance: [att('a3', 'going')] }),
      makeEvent({ id: 'went-2025', date: '2025-05-01', attendance: [att('a4', 'went')] }),
    ]

    const summary = buildWrappedSummary(events, emptyLifetimeStats(), 2026)

    expect(summary.attendedThisYear.map((e) => e.id)).toEqual(['went-2026-early', 'went-2026-late'])
    expect(summary.hasData).toBe(true)
  })

  it('reports hasData=false and empty aggregates when nothing matches the year', () => {
    const summary = buildWrappedSummary([], emptyLifetimeStats(), 2026)

    expect(summary.hasData).toBe(false)
    expect(summary.attendedThisYear).toEqual([])
    expect(summary.avgRating).toBeNull()
    expect(summary.busiestMonth).toBeNull()
  })

  it('finds the busiest month among the year\'s attended shows', () => {
    const events = [
      makeEvent({ id: 'e1', date: '2026-03-01', attendance: [att('a1', 'went')] }),
      makeEvent({ id: 'e2', date: '2026-03-15', attendance: [att('a2', 'went')] }),
      makeEvent({ id: 'e3', date: '2026-07-01', attendance: [att('a3', 'went')] }),
    ]

    const summary = buildWrappedSummary(events, emptyLifetimeStats(), 2026)

    expect(summary.busiestMonth).toBe('marzo')
  })

  it('derives availableYears from the lifetime stats, not the current page of events', () => {
    const summary = buildWrappedSummary([], emptyLifetimeStats({ '2024': 2, '2026': 1 }), 2026)

    expect(summary.availableYears).toEqual([2026, 2024])
  })

  it('never offers a future year (upcoming shows do not count)', () => {
    const next = new Date().getFullYear() + 1
    const summary = buildWrappedSummary([], emptyLifetimeStats({ '2024': 2, [String(next)]: 3 }), 2024)

    expect(summary.availableYears).toEqual([2024])
  })

  it('picks the highest-rated show of the year as bestNight', () => {
    const events = [
      makeEvent({ id: 'e1', date: '2026-03-01', attendance: [{ id: 'a1', status: 'went', user_id: 'u1', rating: 3, review: null }] }),
      makeEvent({ id: 'e2', date: '2026-07-01', attendance: [{ id: 'a2', status: 'went', user_id: 'u1', rating: 5, review: null }] }),
    ]

    const summary = buildWrappedSummary(events, emptyLifetimeStats(), 2026)

    expect(summary.bestNight?.id).toBe('e2')
  })

  it('is null for bestNight when nothing that year has a rating', () => {
    const events = [makeEvent({ id: 'e1', date: '2026-03-01', attendance: [att('a1', 'went')] })]

    const summary = buildWrappedSummary(events, emptyLifetimeStats(), 2026)

    expect(summary.bestNight).toBeNull()
  })
})

describe('buildWrappedSummary with festival-seen artists', () => {
  it('counts artists seen at a festival in the selected year only', () => {
    const stats = {
      ...emptyLifetimeStats(),
      festivalSeenArtists: [
        { name: 'Divididos', eventId: 'd1', date: '2026-02-14' },
        { name: 'Babasonicos', eventId: 'd2', date: '2025-02-14' },
      ],
    }
    const summary = buildWrappedSummary([], stats, 2026)
    expect(summary.topArtists).toEqual([['Divididos', 1]])
    expect(summary.uniqueArtists).toBe(1)
  })
})

describe('buildWrappedSummary discovery and firsts', () => {
  it('counts first-time artists, venues, and cities compared to prior years', () => {
    const events = [
      makeEvent({
        id: 'past-1',
        date: '2025-05-10',
        attendance: [att('a1', 'went')],
        lineups: [{ artists: { id: 'art-1', name: 'Repeat Artist' } }],
        venues: { name: 'Repeat Venue', city: 'Cordoba' },
      }),
      makeEvent({
        id: 'curr-1',
        date: '2026-03-15',
        attendance: [att('a2', 'went')],
        lineups: [{ artists: { id: 'art-1', name: 'Repeat Artist' } }, { artists: { id: 'art-2', name: 'New Artist' } }],
        venues: { name: 'Repeat Venue', city: 'Cordoba' },
      }),
      makeEvent({
        id: 'curr-2',
        date: '2026-04-20',
        attendance: [att('a3', 'went')],
        lineups: [{ artists: { id: 'art-3', name: 'Another New' } }],
        venues: { name: 'Brand New Venue', city: 'Buenos Aires' },
      }),
    ]

    const summary = buildWrappedSummary(events, emptyLifetimeStats(), 2026)

    expect(summary.firstTimeArtists).toBe(2)
    expect(summary.firstTimeVenues).toBe(1)
    expect(summary.firstTimeCities).toBe(1)
  })
})

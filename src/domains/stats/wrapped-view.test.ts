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

describe('buildWrappedSummary milestones', () => {
  it('returns empty milestones and null mostSeenArtist for empty history', () => {
    const summary = buildWrappedSummary([], emptyLifetimeStats(), 2026)

    expect(summary.showMilestones).toEqual([])
    expect(summary.mostSeenArtist).toBeNull()
  })

  it('detects 10th, 25th, 50th, and 100th show milestones reached in selectedYear only', () => {
    const events: EventWithAttendance[] = []
    for (let i = 1; i <= 9; i++) {
      events.push(
        makeEvent({
          id: `e-2025-${i}`,
          name: `Show 2025 #${i}`,
          date: `2025-01-${String(i).padStart(2, '0')}`,
          attendance: [att(`a-2025-${i}`, 'went')],
        })
      )
    }
    // 10th show is in 2026
    events.push(
      makeEvent({
        id: 'e-2026-10',
        name: 'Tenth Show',
        date: '2026-02-10',
        attendance: [att('a-2026-10', 'went')],
      })
    )
    // Add 15 more shows in 2026 so 25th is also in 2026
    for (let i = 11; i <= 25; i++) {
      events.push(
        makeEvent({
          id: `e-2026-${i}`,
          name: `Show 2026 #${i}`,
          date: `2026-03-${String(i - 10).padStart(2, '0')}`,
          attendance: [att(`a-2026-${i}`, 'went')],
        })
      )
    }

    const summary2026 = buildWrappedSummary(events, emptyLifetimeStats(), 2026)
    expect(summary2026.showMilestones).toEqual([
      { count: 10, eventId: 'e-2026-10', eventName: 'Tenth Show', date: '2026-02-10' },
      { count: 25, eventId: 'e-2026-25', eventName: 'Show 2026 #25', date: '2026-03-15' },
    ])

    // 2025 had shows 1..9, so no milestones in 2025
    const summary2025 = buildWrappedSummary(events, emptyLifetimeStats(), 2025)
    expect(summary2025.showMilestones).toEqual([])
  })

  it('ignores non-went shows when counting milestone order', () => {
    const events: EventWithAttendance[] = [
      makeEvent({ id: 'going-1', date: '2025-01-01', attendance: [att('ag1', 'going')] }),
    ]
    for (let i = 1; i <= 10; i++) {
      events.push(
        makeEvent({
          id: `e-${i}`,
          name: `Show #${i}`,
          date: `2026-01-${String(i).padStart(2, '0')}`,
          attendance: [att(`a-${i}`, 'went')],
        })
      )
    }

    const summary = buildWrappedSummary(events, emptyLifetimeStats(), 2026)
    expect(summary.showMilestones).toEqual([
      { count: 10, eventId: 'e-10', eventName: 'Show #10', date: '2026-01-10' },
    ])
  })

  it('surfaces mostSeenArtist from lifetimeStats.topArtists', () => {
    const stats = {
      ...emptyLifetimeStats({ '2026': 3 }),
      topArtists: [
        { name: 'La Renga', count: 7 },
        { name: 'Divididos', count: 4 },
      ],
    }

    const summary = buildWrappedSummary([], stats, 2026)
    expect(summary.mostSeenArtist).toEqual({ name: 'La Renga', count: 7 })
  })
})

describe('buildWrappedSummary year-over-year comparison', () => {
  it('computes shows, artists, and venues vs last year with deltas', () => {
    const events = [
      // 2024 should be ignored for 2026 vs 2025
      makeEvent({
        id: 'e-2024',
        date: '2024-11-01',
        attendance: [att('a0', 'went')],
        lineups: [{ artists: { id: 'art-0', name: 'Old Artist' } }],
        venues: { name: 'Old Venue', city: 'Rosario' },
      }),
      // 2025: 2 shows, 2 unique artists, 2 unique venues
      makeEvent({
        id: 'e-2025-1',
        date: '2025-05-01',
        attendance: [att('a1', 'went')],
        lineups: [{ artists: { id: 'art-1', name: 'Artist A' } }],
        venues: { name: 'Venue 1', city: 'CABA' },
      }),
      makeEvent({
        id: 'e-2025-2',
        date: '2025-06-01',
        attendance: [att('a2', 'went')],
        lineups: [{ artists: { id: 'art-2', name: 'Artist B' } }],
        venues: { name: 'Venue 2', city: 'CABA' },
      }),
      // 2026: 3 shows, 2 unique artists, 1 unique venue
      makeEvent({
        id: 'e-2026-1',
        date: '2026-02-01',
        attendance: [att('a3', 'went')],
        lineups: [{ artists: { id: 'art-1', name: 'Artist A' } }],
        venues: { name: 'Venue 1', city: 'CABA' },
      }),
      makeEvent({
        id: 'e-2026-2',
        date: '2026-03-01',
        attendance: [att('a4', 'went')],
        lineups: [{ artists: { id: 'art-1', name: 'Artist A' } }],
        venues: { name: 'Venue 1', city: 'CABA' },
      }),
      makeEvent({
        id: 'e-2026-3',
        date: '2026-04-01',
        attendance: [att('a5', 'went')],
        lineups: [{ artists: { id: 'art-3', name: 'Artist C' } }],
        venues: { name: 'Venue 1', city: 'CABA' },
      }),
    ]

    const summary = buildWrappedSummary(events, emptyLifetimeStats(), 2026)

    expect(summary.yearOverYear).toEqual({
      previousYear: 2025,
      hasPreviousYearData: true,
      shows: { current: 3, previous: 2, delta: 1 },
      artists: { current: 2, previous: 2, delta: 0 },
      venues: { current: 1, previous: 2, delta: -1 },
    })
  })

  it('reports hasPreviousYearData=false and zeroed previous metrics when last year is empty', () => {
    const summary = buildWrappedSummary([], emptyLifetimeStats(), 2026)

    expect(summary.yearOverYear).toEqual({
      previousYear: 2025,
      hasPreviousYearData: false,
      shows: { current: 0, previous: 0, delta: 0 },
      artists: { current: 0, previous: 0, delta: 0 },
      venues: { current: 0, previous: 0, delta: 0 },
    })
  })
})

import { describe, expect, it } from 'vitest'
import type { EventWithRelations } from '@/src/core/types'
import type { EventWithAttendance } from '@/src/domains/events/service'
import { pickVenueSuggestions } from './venue-suggestions'

function makeAttendedEvent(
  id: string,
  venueId: string | null,
  venueName: string,
  status: string = 'went'
): EventWithAttendance {
  return {
    id,
    name: `Event ${id}`,
    date: '2025-01-10T21:00:00Z',
    venue_id: venueId,
    venues: venueId ? { name: venueName, city: 'Buenos Aires', country: 'AR' } : null,
    lineups: [],
    attendance: [{ id: `att-${id}`, status, user_id: 'user-1', rating: null, review: null }],
  } as unknown as EventWithAttendance
}

function makeUpcomingEvent(id: string, venueId: string | null, venueName: string, date: string): EventWithRelations {
  return {
    id,
    name: `Upcoming ${id}`,
    date,
    venue_id: venueId,
    venues: venueId ? { name: venueName, city: 'Buenos Aires', country: 'AR' } : null,
    lineups: [],
  } as unknown as EventWithRelations
}

describe('pickVenueSuggestions', () => {
  it('returns empty array when user has no attended history', () => {
    const upcoming = [makeUpcomingEvent('u1', 'v1', 'Niceto Club', '2026-12-20T21:00:00Z')]
    expect(pickVenueSuggestions([], upcoming)).toEqual([])
  })

  it('ignores non-went attendance statuses when counting venue visits', () => {
    const history = [makeAttendedEvent('e1', 'v1', 'Niceto Club', 'going')]
    const upcoming = [makeUpcomingEvent('u1', 'v1', 'Niceto Club', '2026-12-20T21:00:00Z')]
    expect(pickVenueSuggestions(history, upcoming)).toEqual([])
  })

  it('returns empty array when there are no upcoming events at top venues', () => {
    const history = [makeAttendedEvent('e1', 'v1', 'Niceto Club')]
    const upcoming = [makeUpcomingEvent('u1', 'v2', 'Groove', '2026-12-20T21:00:00Z')]
    expect(pickVenueSuggestions(history, upcoming)).toEqual([])
  })

  it('excludes upcoming events the user has already marked', () => {
    const history = [
      makeAttendedEvent('e1', 'v1', 'Niceto Club', 'went'),
      makeAttendedEvent('u1', 'v1', 'Niceto Club', 'going'),
    ]
    const upcoming = [
      makeUpcomingEvent('u1', 'v1', 'Niceto Club', '2026-12-20T21:00:00Z'),
      makeUpcomingEvent('u2', 'v1', 'Niceto Club', '2026-12-22T21:00:00Z'),
    ]
    const result = pickVenueSuggestions(history, upcoming)
    expect(result.map((r) => r.event.id)).toEqual(['u2'])
  })

  it('selects only top 3 venues by attended count and ranks by visit count then date', () => {
    const history = [
      // v1: 4 visits
      makeAttendedEvent('a1', 'v1', 'Niceto Club'),
      makeAttendedEvent('a2', 'v1', 'Niceto Club'),
      makeAttendedEvent('a3', 'v1', 'Niceto Club'),
      makeAttendedEvent('a4', 'v1', 'Niceto Club'),
      // v2: 3 visits
      makeAttendedEvent('b1', 'v2', 'Vorterix'),
      makeAttendedEvent('b2', 'v2', 'Vorterix'),
      makeAttendedEvent('b3', 'v2', 'Vorterix'),
      // v3: 2 visits
      makeAttendedEvent('c1', 'v3', 'Groove'),
      makeAttendedEvent('c2', 'v3', 'Groove'),
      // v4: 1 visit (outside top 3)
      makeAttendedEvent('d1', 'v4', 'Obras'),
    ]
    const upcoming = [
      makeUpcomingEvent('u-v4', 'v4', 'Obras', '2026-12-19T21:00:00Z'),
      makeUpcomingEvent('u-v3', 'v3', 'Groove', '2026-12-19T21:00:00Z'),
      makeUpcomingEvent('u-v1-late', 'v1', 'Niceto Club', '2026-12-25T21:00:00Z'),
      makeUpcomingEvent('u-v1-soon', 'v1', 'Niceto Club', '2026-12-20T21:00:00Z'),
      makeUpcomingEvent('u-v2', 'v2', 'Vorterix', '2026-12-21T21:00:00Z'),
    ]

    const result = pickVenueSuggestions(history, upcoming)
    expect(result.map((r) => r.event.id)).toEqual(['u-v1-soon', 'u-v1-late', 'u-v2', 'u-v3'])
    expect(result[0]?.visitCount).toBe(4)
  })

  it('breaks ties deterministically by venue name ascending', () => {
    const history = [
      makeAttendedEvent('a1', 'v-b', 'Beta'),
      makeAttendedEvent('b1', 'v-a', 'Alpha'),
      makeAttendedEvent('c1', 'v-d', 'Delta'),
      makeAttendedEvent('d1', 'v-c', 'Charlie'),
    ]
    const upcoming = [
      makeUpcomingEvent('u-d', 'v-d', 'Delta', '2026-12-20T21:00:00Z'),
      makeUpcomingEvent('u-c', 'v-c', 'Charlie', '2026-12-20T21:00:00Z'),
      makeUpcomingEvent('u-b', 'v-b', 'Beta', '2026-12-20T21:00:00Z'),
      makeUpcomingEvent('u-a', 'v-a', 'Alpha', '2026-12-20T21:00:00Z'),
    ]

    const result = pickVenueSuggestions(history, upcoming)
    // Top 3 alphabetically: Alpha, Beta, Charlie (Delta is excluded)
    expect(result.map((r) => r.venueName)).toEqual(['Alpha', 'Beta', 'Charlie'])
  })
})

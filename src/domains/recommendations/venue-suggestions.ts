import type { EventWithRelations } from '@/src/core/types'
import type { EventWithAttendance } from '@/src/domains/events/service'

export interface VenueSuggestion {
  event: EventWithRelations
  venueId: string
  venueName: string
  visitCount: number
}

export interface PickVenueSuggestionsOptions {
  topVenuesLimit?: number
  maxEvents?: number
}

const DEFAULT_TOP_VENUES_LIMIT = 3
const DEFAULT_MAX_EVENTS = 6

/**
 * Picks upcoming events at the user's top N most-visited venues (default 3),
 * excluding any event the user has already marked in their attendance list.
 *
 * Ties in venue visit counts are broken deterministically by venue name
 * ascending, then venue ID ascending. Matching upcoming events are ordered by
 * venue visit count descending, then event date ascending.
 */
export function pickVenueSuggestions(
  allEvents: readonly EventWithAttendance[],
  upcomingEvents: readonly EventWithRelations[],
  options: PickVenueSuggestionsOptions = {}
): VenueSuggestion[] {
  const topVenuesLimit = options.topVenuesLimit ?? DEFAULT_TOP_VENUES_LIMIT
  const maxEvents = options.maxEvents ?? DEFAULT_MAX_EVENTS

  const venueStats = new Map<string, { venueId: string; venueName: string; visitCount: number }>()
  const markedEventIds = new Set<string>()

  for (const event of allEvents) {
    markedEventIds.add(event.id)
    const attended = (event.attendance ?? []).some((row) => row.status === 'went')
    if (!attended || !event.venue_id) continue

    const existing = venueStats.get(event.venue_id)
    if (existing) {
      existing.visitCount += 1
    } else {
      venueStats.set(event.venue_id, {
        venueId: event.venue_id,
        venueName: event.venues?.name ?? '',
        visitCount: 1,
      })
    }
  }

  if (venueStats.size === 0) return []

  const topVenues = Array.from(venueStats.values())
    .sort((a, b) => {
      if (b.visitCount !== a.visitCount) return b.visitCount - a.visitCount
      const nameCmp = a.venueName.localeCompare(b.venueName)
      if (nameCmp !== 0) return nameCmp
      return a.venueId.localeCompare(b.venueId)
    })
    .slice(0, topVenuesLimit)

  const topVenueMap = new Map(topVenues.map((v, rank) => [v.venueId, { ...v, rank }]))

  const matches: Array<VenueSuggestion & { rank: number }> = []
  for (const event of upcomingEvents) {
    if (markedEventIds.has(event.id) || !event.venue_id) continue
    const venue = topVenueMap.get(event.venue_id)
    if (!venue) continue

    matches.push({
      event,
      venueId: venue.venueId,
      venueName: event.venues?.name ?? venue.venueName,
      visitCount: venue.visitCount,
      rank: venue.rank,
    })
  }

  matches.sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank
    const dateCmp = a.event.date.localeCompare(b.event.date)
    if (dateCmp !== 0) return dateCmp
    return a.event.id.localeCompare(b.event.id)
  })

  return matches.slice(0, maxEvents).map(({ event, venueId, venueName, visitCount }) => ({
    event,
    venueId,
    venueName,
    visitCount,
  }))
}

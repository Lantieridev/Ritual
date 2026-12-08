import { eventYear, isUpcomingEvent } from '@/src/core/lib/dates'

/** Minimal shape of one of the user's events with their attendance status. */
export interface UpcomingCandidate {
    id: string
    name: string | null
    date: string
    status: string | null
    venueName: string | null
    venueCity: string | null
}

export interface NextShow {
    id: string
    name: string | null
    date: string
    venueName: string | null
    venueCity: string | null
}

export interface UpcomingSummary {
    /** "going" shows that have not happened yet, grouped by year. Never counts attended or merely interested ones. */
    upcomingByYear: Record<string, number>
    /** The soonest upcoming "going" show, or null. */
    nextShow: NextShow | null
}

/**
 * Pure (no I/O, like aggregate.ts): derives the "Lo que viene" numbers from
 * events already loaded. Only shows the user has a ticket for ("going") count;
 * "interested" has its own counter and must not inflate the yearly bars.
 */
export function summarizeUpcoming(events: UpcomingCandidate[], now: Date = new Date()): UpcomingSummary {
    const upcoming = events
        .filter((e) => e.status === 'going' && isUpcomingEvent(e.date, now))
        .sort((a, b) => a.date.localeCompare(b.date))

    const upcomingByYear: Record<string, number> = {}
    for (const e of upcoming) {
        const year = String(eventYear(e.date))
        upcomingByYear[year] = (upcomingByYear[year] ?? 0) + 1
    }

    const first = upcoming[0]
    return {
        upcomingByYear,
        nextShow: first
            ? { id: first.id, name: first.name, date: first.date, venueName: first.venueName, venueCity: first.venueCity }
            : null,
    }
}

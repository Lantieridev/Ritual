import { eventYear, eventMonth } from '@/src/core/lib/dates'
import { formatDate } from '@/src/core/lib/utils'
import { aggregateEventStats, festivalSeenAsEvents } from '@/src/domains/stats/aggregate'
import type { StatsData } from '@/src/domains/stats/data'
import type { EventWithAttendance } from '@/src/domains/events/service'
import type { CrewStat } from '@/src/domains/events/companions'

export const SHOW_MILESTONE_THRESHOLDS = [10, 25, 50, 100] as const

export interface ShowMilestone {
    count: (typeof SHOW_MILESTONE_THRESHOLDS)[number]
    eventId: string
    eventName: string | null
    date: string
}

export interface YearOverYearMetric {
    current: number
    previous: number
    delta: number
}

export interface YearOverYearComparison {
    previousYear: number
    hasPreviousYearData: boolean
    shows: YearOverYearMetric
    artists: YearOverYearMetric
    venues: YearOverYearMetric
}

export interface WrappedSummary {
    /** Shows "fui" del año, ordenados ascendente por fecha — listos para la timeline. */
    attendedThisYear: EventWithAttendance[]
    uniqueArtists: number
    uniqueVenues: number
    totalRated: number
    topArtists: Array<readonly [name: string, count: number]>
    topVenues: Array<readonly [name: string, count: number]>
    avgRating: string | null
    busiestMonth: string | null
    availableYears: number[]
    hasData: boolean
    /** El show mejor calificado del año, para la placa de "la mejor noche". Null sin ningún rating. */
    bestNight: EventWithAttendance | null
    firstTimeArtists: number
    firstTimeVenues: number
    firstTimeCities: number
    showMilestones: ShowMilestone[]
    mostSeenArtist: { name: string; count: number } | null
    yearOverYear: YearOverYearComparison
    topCompanions?: CrewStat[]
}

/**
 * Lógica de agregación separada del fetch y del JSX de app/wrapped/page.tsx
 * para que sea testeable sin renderizar la página. Reutiliza
 * aggregateEventStats para no recalcular artistas/venues/rating con una
 * segunda implementación propia.
 */
export function buildWrappedSummary(
    allEvents: EventWithAttendance[],
    lifetimeStats: StatsData,
    selectedYear: number
): WrappedSummary {
    const attendedThisYear = allEvents
        .filter((ev) => eventYear(ev.date) === selectedYear && ev.attendance?.[0]?.status === 'went')
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())

    const seenThisYear = (lifetimeStats.festivalSeenArtists ?? []).filter((s) => eventYear(s.date) === selectedYear)
    const agg = aggregateEventStats([
        ...attendedThisYear.map((ev) => ({
            lineups: ev.lineups?.map((l) => ({ artists: l.artists })) ?? null,
            venues: ev.venues,
            rating: ev.attendance?.[0]?.rating ?? null,
        })),
        ...festivalSeenAsEvents(seenThisYear, new Set(attendedThisYear.map((ev) => ev.id))),
    ])

    const monthCount: Record<number, number> = {}
    for (const ev of attendedThisYear) {
        const m = eventMonth(ev.date)
        monthCount[m] = (monthCount[m] ?? 0) + 1
    }
    const busiestMonthEntry = Object.entries(monthCount).sort((a, b) => b[1] - a[1])[0]
    // Se ancla al día 15 y en UTC: acá sólo interesa el nombre del mes, y un
    // día 1 a medianoche cae en el mes anterior al formatearlo en una zona
    // detrás de UTC — "marzo" salía "febrero". El medio del mes no puede
    // cruzar ningún borde.
    const busiestMonth = busiestMonthEntry
        ? formatDate(new Date(Date.UTC(selectedYear, parseInt(busiestMonthEntry[0]), 15)), {
            month: 'long',
        })
        : null

    // Los años futuros no tienen Wrapped: los próximos shows no cuentan.
    const thisYear = new Date().getFullYear()
    const availableYears = Object.keys(lifetimeStats.showsByYear)
        .map(Number)
        .filter((year) => year <= thisYear)
        .sort((a, b) => b - a)

    const ratedThisYear = attendedThisYear.filter((ev) => ev.attendance?.[0]?.rating != null)
    const bestNight = ratedThisYear.length > 0
        ? ratedThisYear.reduce((best, ev) => (ev.attendance![0].rating! > best.attendance![0].rating! ? ev : best))
        : null

    const priorAttended = allEvents.filter(
        (ev) => eventYear(ev.date) < selectedYear && ev.attendance?.[0]?.status === 'went'
    )
    const priorArtists = new Set<string>()
    const priorVenues = new Set<string>()
    const priorCities = new Set<string>()
    for (const ev of priorAttended) {
        for (const l of ev.lineups ?? []) {
            if (l.artists?.name) priorArtists.add(l.artists.name)
        }
        if (ev.venues?.name) priorVenues.add(ev.venues.name)
        if (ev.venues?.city) priorCities.add(ev.venues.city)
    }

    const currentCities = new Set<string>()
    for (const ev of attendedThisYear) {
        if (ev.venues?.city) currentCities.add(ev.venues.city)
    }

    const firstTimeArtists = agg.topArtists.filter((a) => !priorArtists.has(a.name)).length
    const firstTimeVenues = agg.topVenues.filter((v) => !priorVenues.has(v.name)).length
    const firstTimeCities = [...currentCities].filter((c) => !priorCities.has(c)).length

    const allAttendedChrono = allEvents
        .filter((ev) => ev.attendance?.[0]?.status === 'went')
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())

    const showMilestones: ShowMilestone[] = []
    for (const threshold of SHOW_MILESTONE_THRESHOLDS) {
        const milestoneEvent = allAttendedChrono[threshold - 1]
        if (milestoneEvent && eventYear(milestoneEvent.date) === selectedYear) {
            showMilestones.push({
                count: threshold,
                eventId: milestoneEvent.id,
                eventName: milestoneEvent.name ?? null,
                date: milestoneEvent.date,
            })
        }
    }

    const topLifetimeArtist = lifetimeStats.topArtists[0]
    const mostSeenArtist = topLifetimeArtist
        ? { name: topLifetimeArtist.name, count: topLifetimeArtist.count }
        : null

    const previousYear = selectedYear - 1
    const attendedLastYear = allEvents.filter(
        (ev) => eventYear(ev.date) === previousYear && ev.attendance?.[0]?.status === 'went'
    )
    const seenLastYear = (lifetimeStats.festivalSeenArtists ?? []).filter((s) => eventYear(s.date) === previousYear)
    const lastYearAgg = aggregateEventStats([
        ...attendedLastYear.map((ev) => ({
            lineups: ev.lineups?.map((l) => ({ artists: l.artists })) ?? null,
            venues: ev.venues,
            rating: ev.attendance?.[0]?.rating ?? null,
        })),
        ...festivalSeenAsEvents(seenLastYear, new Set(attendedLastYear.map((ev) => ev.id))),
    ])

    const yearOverYear: YearOverYearComparison = {
        previousYear,
        hasPreviousYearData: attendedLastYear.length > 0,
        shows: {
            current: attendedThisYear.length,
            previous: attendedLastYear.length,
            delta: attendedThisYear.length - attendedLastYear.length,
        },
        artists: {
            current: agg.uniqueArtists,
            previous: lastYearAgg.uniqueArtists,
            delta: agg.uniqueArtists - lastYearAgg.uniqueArtists,
        },
        venues: {
            current: agg.uniqueVenues,
            previous: lastYearAgg.uniqueVenues,
            delta: agg.uniqueVenues - lastYearAgg.uniqueVenues,
        },
    }

    return {
        attendedThisYear,
        uniqueArtists: agg.uniqueArtists,
        uniqueVenues: agg.uniqueVenues,
        totalRated: agg.totalRated,
        topArtists: agg.topArtists.slice(0, 5).map((a) => [a.name, a.count] as const),
        topVenues: agg.topVenues.slice(0, 3).map((v) => [v.name, v.count] as const),
        avgRating: agg.averageRating !== null ? agg.averageRating.toFixed(1) : null,
        busiestMonth,
        availableYears,
        hasData: attendedThisYear.length > 0,
        bestNight,
        firstTimeArtists,
        firstTimeVenues,
        firstTimeCities,
        showMilestones,
        mostSeenArtist,
        yearOverYear,
    }
}

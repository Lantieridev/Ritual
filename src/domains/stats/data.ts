import { createClient } from '@/src/core/lib/supabase/server'
import { getCurrentUserId } from '@/src/core/auth/session'
import { isPastEvent, eventYear } from '@/src/core/lib/dates'
import { readError } from '@/src/core/lib/read-error'
import { aggregateEventStats, festivalSeenAsEvents, type AggregatableEvent, type FestivalSeenArtist } from '@/src/domains/stats/aggregate'
import { summarizeUpcoming, type NextShow } from '@/src/domains/stats/upcoming'

export { aggregateEventStats } from '@/src/domains/stats/aggregate'
export type { AggregatableEvent, AggregatedEventStats } from '@/src/domains/stats/aggregate'

export interface StatsData {
    totalShows: number
    showsAttended: number
    showsGoing: number        // status === 'going' (upcoming shows user plans to attend)
    showsInterested: number   // status === 'interested'
    uniqueArtists: number
    uniqueVenues: number
    uniqueCities: string[]
    uniqueCountries: string[]
    /** Attended shows per country with their cities, biggest first. */
    countries: Array<{ name: string; count: number; cities: string[] }>
    showsByYear: Record<string, number>
    /** Upcoming "going" shows per year (the outlined segment of the yearly bars). */
    upcomingByYear: Record<string, number>
    /** The soonest upcoming "going" show. */
    nextShow: NextShow | null
    topArtists: Array<{ name: string; count: number }>
    topCities: Array<{ name: string; count: number }>
    artistDiscovery: { firstTime: number; repeat: number }
    /** Festival lineup artists the user marked as seen (#13); already counted in topArtists/uniqueArtists. */
    festivalSeenArtists?: FestivalSeenArtist[]
    topVenues: Array<{ name: string; city: string | null; count: number }>
    averageRating: number | null
    totalRated: number
    /**
     * Shows con clima conocido y lluvia en el momento (issue #8). Siempre 0
     * hoy: getPersonalStats todavía no resuelve clima por evento (pediría un
     * fetch a Open-Meteo por show pasado en cada carga de stats, sin caché —
     * ver el comentario en aggregate.ts). El campo ya existe y
     * aggregateEventStats ya lo cuenta para que una futura tarjeta de
     * Wrapped ("fuiste a N shows bajo la lluvia") solo tenga que resolver
     * `weather` por evento antes de llamar a esta función, no reimplementar
     * el conteo.
     */
    rainyShows: number
    totalWithWeather: number
    /** % de shows con respuesta a protectores auditivos que la usó — issue #62. */
    earProtectionShows: number
    totalWithEarProtectionAnswer: number
    recentActivity: Array<{
        id: string
        name: string | null
        date: string
        venueName: string | null
        venueCity: string | null
        status: string | null
        rating: number | null
    }>
}

type RawAttendance = {
    status: string | null
    user_id: string
    rating: number | null
    used_ear_protection: boolean | null
}

type RawEvent = {
    id: string
    name: string | null
    date: string
    venues: { name: string; city: string | null; country: string | null } | null
    lineups: Array<{ artists: { name: string } | null }>
    attendance: RawAttendance[]
}

type EventWithMyAttendance = RawEvent & { myAttendance: RawAttendance | null }

function toAggregatable(ev: EventWithMyAttendance): AggregatableEvent {
    return {
        lineups: ev.lineups,
        venues: ev.venues,
        rating: ev.myAttendance?.rating ?? null,
        usedEarProtection: ev.myAttendance?.used_ear_protection ?? null,
    }
}

/**
 * Calcula todas las estadísticas personales del usuario.
 * Combina eventos y attendance (rating incluido) en una sola query eficiente.
 */
export async function getPersonalStats(): Promise<StatsData> {
    // Sin sesión no hay stats personales que mostrar — no tiene sentido
    // traer el catálogo entero de eventos (compartido entre todos los
    // usuarios) solo para filtrarlo a [] después.
    const userId = await getCurrentUserId()
    if (!userId) return emptyStats()

    // Se parte de `attendance` filtrada por usuario y se embeben los eventos,
    // no al revés. La versión anterior traía la tabla `events` COMPLETA —el
    // catálogo compartido entre todos los usuarios, con venue, lineup y
    // attendance— y recién después descartaba en JS las filas sin attendance
    // propia. Era la única lectura del catálogo sin la cota MAX_EVENTS que sí
    // aplican getEvents y getEventsWithAttendance, y su costo crecía con el
    // catálogo entero en vez de con el historial del usuario. Pega en dos
    // páginas: /stats y /wrapped.
    const supabase = await createClient()
    const { data: rows, error } = await supabase
        .from('attendance')
        .select(`
      status, user_id, rating, used_ear_protection,
      events (
        id, name, date,
        venues ( name, city, country ),
        lineups ( artists ( name ) )
      )
    `)
        .eq('user_id', userId)

    if (error) {
        throw readError('tus estadísticas', error)
    }
    if (!rows) return emptyStats()

    type AttendanceRow = RawAttendance & { events: Omit<RawEvent, 'attendance'> | null }

    // El orden por fecha descendente se hacía en la query anterior; acá se
    // ordena en memoria porque el embed no admite ordenar por columna de la
    // tabla embebida, y el conjunto es el historial de un solo usuario.
    const userEvents: EventWithMyAttendance[] = (rows as unknown as AttendanceRow[])
        .filter((row): row is AttendanceRow & { events: Omit<RawEvent, 'attendance'> } => row.events !== null)
        .map((row) => ({
            ...row.events,
            attendance: [{ status: row.status, user_id: row.user_id, rating: row.rating, used_ear_protection: row.used_ear_protection }],
            myAttendance: { status: row.status, user_id: row.user_id, rating: row.rating, used_ear_protection: row.used_ear_protection },
        }))
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

    const totalShows = userEvents.length
    const showsAttended = userEvents.filter((e) => e.myAttendance?.status === 'went').length
    const showsGoing = userEvents.filter((e) => e.myAttendance?.status === 'going').length
    const showsInterested = userEvents.filter((e) => e.myAttendance?.status === 'interested').length

    // Shows por año (de mis shows)
    const showsByYear: Record<string, number> = {}
    // Sólo shows a los que fui: los planeados no inflan ningún año.
    for (const ev of userEvents.filter((e) => e.myAttendance?.status === 'went')) {
        const year = eventYear(ev.date).toString()
        showsByYear[year] = (showsByYear[year] ?? 0) + 1
    }

    // Todo número agregado cuenta sólo los shows a los que fui — igual que
    // el Archivo y el Wrapped. Antes se mezclaban los planeados y los que
    // "me interesan", y Números no coincidía con ninguno de los dos.
    const attendedEvents = userEvents.filter((e) => e.myAttendance?.status === 'went')
    const { data: seenRows, error: seenError } = await supabase
        .from('festival_attendance_artists')
        .select('event_id, artists ( name ), events ( date ), festivals ( start_date )')
        .eq('user_id', userId)
    if (seenError) {
        throw readError('tus artistas de festivales', seenError)
    }
    const festivalSeenArtists: FestivalSeenArtist[] = (
        (seenRows ?? []) as unknown as Array<{
            event_id: string | null
            artists: { name: string } | null
            events: { date: string } | null
            festivals: { start_date: string } | null
        }>
    )
        .filter((r) => r.artists?.name && (r.events?.date ?? r.festivals?.start_date))
        .map((r) => ({
            name: r.artists!.name,
            eventId: r.event_id,
            date: (r.events?.date ?? r.festivals?.start_date)!,
        }))

    const agg = aggregateEventStats([
        ...attendedEvents.map(toAggregatable),
        ...festivalSeenAsEvents(festivalSeenArtists, new Set(attendedEvents.map((e) => e.id))),
    ])
    const upcoming = summarizeUpcoming(
        userEvents.map((e) => ({
            id: e.id,
            name: e.name,
            date: e.date,
            status: e.myAttendance?.status ?? null,
            venueName: e.venues?.name ?? null,
            venueCity: e.venues?.city ?? null,
        }))
    )
    const topArtists = agg.topArtists.slice(0, 5)
    const topVenues = agg.topVenues.slice(0, 5)

    // Actividad reciente (últimos 10 shows a los que fui)
    const recentActivity = attendedEvents
        .filter((e) => isPastEvent(e.date))
        .slice(0, 10)
        .map((e) => ({
            id: e.id,
            name: e.name,
            date: e.date,
            venueName: e.venues?.name ?? null,
            venueCity: e.venues?.city ?? null,
            status: e.myAttendance?.status ?? null,
            rating: e.myAttendance?.rating ?? null,
        }))

    return {
        totalShows,
        showsAttended,
        showsGoing,
        showsInterested,
        uniqueArtists: agg.uniqueArtists,
        uniqueVenues: agg.uniqueVenues,
        uniqueCities: agg.uniqueCities,
        uniqueCountries: agg.uniqueCountries,
        countries: agg.countries,
        showsByYear,
        upcomingByYear: upcoming.upcomingByYear,
        nextShow: upcoming.nextShow,
        topArtists,
        topCities: agg.topCities,
        artistDiscovery: agg.artistDiscovery,
        festivalSeenArtists,
        topVenues,
        averageRating: agg.averageRating,
        totalRated: agg.totalRated,
        rainyShows: agg.rainyShows,
        totalWithWeather: agg.totalWithWeather,
        earProtectionShows: agg.earProtectionShows,
        totalWithEarProtectionAnswer: agg.totalWithEarProtectionAnswer,
        recentActivity,
    }
}

function emptyStats(): StatsData {
    return {
        totalShows: 0,
        showsAttended: 0,
        showsGoing: 0,
        showsInterested: 0,
        uniqueArtists: 0,
        uniqueVenues: 0,
        uniqueCities: [],
        uniqueCountries: [],
        countries: [],
        showsByYear: {},
        upcomingByYear: {},
        nextShow: null,
        topArtists: [],
        topCities: [],
        artistDiscovery: { firstTime: 0, repeat: 0 },
        festivalSeenArtists: [],
        topVenues: [],
        averageRating: null,
        totalRated: 0,
        rainyShows: 0,
        totalWithWeather: 0,
        earProtectionShows: 0,
        totalWithEarProtectionAnswer: 0,
        recentActivity: [],
    }
}

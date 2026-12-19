/**
 * Pura, sin tocar la DB ni sesión — a propósito separada de data.ts (que sí
 * importa 'server-only' transitivamente vía core/auth/session). Mezclar las
 * dos hacía que cualquier import de esta función arrastrara el guard de
 * server-only, rompiendo tests o cualquier uso desde un Client Component.
 */

/**
 * `weather` es opcional y a propósito no se llena en getPersonalStats
 * todavía (issue #8): resolverlo pediría un fetch a Open-Meteo por cada
 * show pasado del usuario en cada carga de stats/Wrapped, sin cachear nada
 * — un costo que no vale la pena pagar antes de que exista una tarjeta de
 * Wrapped real que lo use. Lo que sí hace este archivo es dejar el dato
 * "enchufable": un caller que arme `weather` por evento (por ejemplo
 * llamando a getEventWeather de src/domains/weather/weather-service para
 * cada evento pasado, con su propia estrategia de caché/concurrencia) ya
 * puede pasarlo acá y aggregateEventStats lo cuenta — sin esto, el clima
 * quedaría atrapado en la ficha del evento y una futura tarjeta de Wrapped
 * tendría que reinventar esta función.
 */
export interface AggregatableEvent {
    lineups?: Array<{ artists: { name: string } | null }> | null
    venues?: { name: string; city?: string | null; country?: string | null } | null
    rating?: number | null
    weather?: { isRain: boolean } | null
    /**
     * null/undefined = todavía no contestó la pregunta post-show — issue
     * #62. Mismo criterio que `weather`: sólo cuenta sobre el subconjunto
     * que sí respondió, para no mentir con un % sobre datos que no existen.
     */
    usedEarProtection?: boolean | null
}

/** A lineup artist the user marked as seen at a festival (#13). */
export interface FestivalSeenArtist {
    name: string
    /** Day (event) the artist played, when known. */
    eventId: string | null
    /** ISO date used to place the sighting in a year. */
    date: string
}

/**
 * Turns festival-seen artists into one-artist pseudo shows so they count in
 * artist stats exactly like an artist seen at a standalone show. A sighting is
 * skipped when its day is already counted as an attended event (that day's
 * whole lineup is already included), so nobody is counted twice.
 */
export function festivalSeenAsEvents(
    seen: FestivalSeenArtist[],
    attendedEventIds: Set<string>
): AggregatableEvent[] {
    return seen
        .filter((s) => !(s.eventId && attendedEventIds.has(s.eventId)))
        .map((s) => ({ lineups: [{ artists: { name: s.name } }] }))
}

export interface AggregatedEventStats {
    uniqueArtists: number
    uniqueVenues: number
    uniqueCities: string[]
    uniqueCountries: string[]
    /** Shows per country with their distinct cities, biggest country first. Venues without a country are left out. */
    countries: Array<{ name: string; count: number; cities: string[] }>
    /** Ordenados de más a menos shows — el caller decide cuántos mostrar. */
    topArtists: Array<{ name: string; count: number }>
    topCities: Array<{ name: string; count: number }>
    /** Attended shows where every lineup artist was seen for the first time vs at least one repeat. */
    artistDiscovery: { firstTime: number; repeat: number }
    topVenues: Array<{ name: string; city: string | null; count: number }>
    averageRating: number | null
    totalRated: number
    /** Shows con clima conocido y precipitación > 0 en el momento del show — ver issue #8. */
    rainyShows: number
    /** Cuántos de los eventos de entrada trajeron dato de clima (rainyShows es sobre este subconjunto, no sobre el total). */
    totalWithWeather: number
    /** Shows donde el usuario contestó que sí usó protectores auditivos — issue #62. */
    earProtectionShows: number
    /** Cuántos shows tienen respuesta (sí o no) a la pregunta de protectores — earProtectionShows es sobre este subconjunto. */
    totalWithEarProtectionAnswer: number
}

/**
 * Cuenta artistas/venues/rating promedio sobre una lista de eventos ya
 * filtrada por el caller (todo el historial, o solo un año — ver
 * getPersonalStats vs WrappedPage). Única fuente de esta lógica: antes vivía
 * duplicada en stats/data.ts y en app/wrapped/page.tsx con dos
 * implementaciones que iban a divergir tarde o temprano.
 */
export function aggregateEventStats(events: AggregatableEvent[]): AggregatedEventStats {
    const artistSet = new Set<string>()
    const artistCount: Record<string, number> = {}
    let firstTimeShows = 0
    let repeatShows = 0
    for (const ev of events) {
        const names: string[] = []
        for (const l of ev.lineups ?? []) {
            const name = l.artists?.name
            if (name) {
                names.push(name)
                artistCount[name] = (artistCount[name] ?? 0) + 1
            }
        }
        if (names.length > 0) {
            const hasRepeat = names.some((name) => artistSet.has(name))
            if (hasRepeat) repeatShows++
            else firstTimeShows++
            for (const name of names) artistSet.add(name)
        }
    }

    const venueMap: Record<string, { name: string; city: string | null; count: number }> = {}
    const citySet = new Set<string>()
    const cityCount: Record<string, number> = {}
    const countrySet = new Set<string>()
    const countryMap: Record<string, { name: string; count: number; cities: Set<string> }> = {}
    for (const ev of events) {
        const v = ev.venues
        if (v?.name) {
            if (!venueMap[v.name]) venueMap[v.name] = { name: v.name, city: v.city ?? null, count: 0 }
            venueMap[v.name].count++
            if (v.city) {
                citySet.add(v.city)
                cityCount[v.city] = (cityCount[v.city] ?? 0) + 1
            }
            if (v.country) {
                countrySet.add(v.country)
                const c = (countryMap[v.country] ??= { name: v.country, count: 0, cities: new Set() })
                c.count++
                if (v.city) c.cities.add(v.city)
            }
        }
    }

    const countries = Object.values(countryMap)
        .map((c) => ({ name: c.name, count: c.count, cities: Array.from(c.cities) }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))

    const ratings: number[] = []
    for (const ev of events) {
        if (ev.rating) ratings.push(ev.rating)
    }
    const averageRating = ratings.length > 0
        ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10
        : null

    const topArtists = Object.entries(artistCount)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)

    const topCities = Object.entries(cityCount)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))

    const topVenues = Object.values(venueMap).sort((a, b) => b.count - a.count)

    const eventsWithWeather = events.filter((ev) => ev.weather != null)
    const rainyShows = eventsWithWeather.filter((ev) => ev.weather!.isRain).length

    const eventsWithEarProtectionAnswer = events.filter((ev) => ev.usedEarProtection != null)
    const earProtectionShows = eventsWithEarProtectionAnswer.filter((ev) => ev.usedEarProtection === true).length

    return {
        uniqueArtists: artistSet.size,
        uniqueVenues: Object.keys(venueMap).length,
        uniqueCities: Array.from(citySet),
        uniqueCountries: Array.from(countrySet),
        countries,
        topArtists,
        topCities,
        artistDiscovery: { firstTime: firstTimeShows, repeat: repeatShows },
        topVenues,
        averageRating,
        totalRated: ratings.length,
        rainyShows,
        totalWithWeather: eventsWithWeather.length,
        earProtectionShows,
        totalWithEarProtectionAnswer: eventsWithEarProtectionAnswer.length,
    }
}

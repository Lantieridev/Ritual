import type { Artist, Expense, Venue } from '@/src/core/types'
import type { Festival } from '@/src/domains/festivals/data'
import type { VenueEvent, VenueTip } from '@/src/domains/venues/data'
import type { ArtistEvent } from '@/src/domains/artists/data'
import type { EventWithAttendance, SuggestionCandidateRow } from '@/src/domains/events/data'
import type { EventAttendance } from '@/src/domains/events/attendance-data'
import type { EventMessage } from '@/src/domains/events/messages-data'
import type { EventPhoto } from '@/src/domains/events/photo-actions'
import type { ExpenseSummary, VenueArtistSpendEstimate } from '@/src/domains/expenses/data'
import type { StatsData } from '@/src/domains/stats/data'
import { aggregateEventStats } from '@/src/domains/stats/aggregate'

export const DEMO_USER_ID = 'demo-user'
export const DEMO_USERNAME = 'demo'

export function isDemoId(id: string | null | undefined): boolean {
    return typeof id === 'string' && id.startsWith('demo-')
}

/** Local artwork for a sample artist, so the showcase never depends on third-party images. */
export function getDemoArtwork(artistName: string | null | undefined): string | null {
    const artist = ARTISTS.find((candidate) => candidate.name === artistName)
    return artist ? `/demo/${artist.id}.svg` : null
}

function atDays(now: Date, days: number, hour = 21, minute = 0): string {
    const date = new Date(now)
    date.setDate(date.getDate() + days)
    date.setHours(hour, minute, 0, 0)
    return date.toISOString()
}

function dayOnly(iso: string): string {
    return iso.slice(0, 10)
}

export interface DemoArtist extends Artist {
    events: ArtistEvent[]
}

export interface DemoVenue extends Venue {
    events: VenueEvent[]
}

export interface DemoEvent extends EventWithAttendance {
    attendance: NonNullable<EventWithAttendance['attendance']>
    usedEarProtection?: boolean | null
}

export interface DemoExpense extends Expense {
    splits: Array<{ user_id: string; username: string | null }>
}

export interface DemoData {
    events: DemoEvent[]
    attendance: Map<string, EventAttendance>
    venues: DemoVenue[]
    artists: DemoArtist[]
    festivals: Festival[]
    expenses: DemoExpense[]
    messages: Map<string, EventMessage[]>
    tips: Map<string, VenueTip[]>
}

const ARTISTS = [
    { id: 'demo-artist-1', name: 'LUNA NEGRA', genre: 'Post-punk' },
    { id: 'demo-artist-2', name: 'Los Vecinos del Sur', genre: 'Rock' },
    { id: 'demo-artist-3', name: 'Mora Insomnia', genre: 'Electrónica' },
    { id: 'demo-artist-4', name: 'Templo Etéreo', genre: 'Shoegaze' },
    { id: 'demo-artist-5', name: 'Cielo Roto', genre: 'Indie' },
    { id: 'demo-artist-6', name: 'La Máquina del Barrio', genre: 'Funk' },
    { id: 'demo-artist-7', name: 'Vera Nocturna', genre: 'Synthwave' },
    { id: 'demo-artist-8', name: 'Dúo Fósforo', genre: 'Experimental' },
]

export function buildDemoData(now: Date = new Date()): DemoData {
    const venues: DemoVenue[] = [
        { id: 'demo-venue-1', name: 'Galpón Sur', address: 'Av. Belgrano 1420', city: 'CABA', country: 'Argentina', lat: null, lng: null, status: 'aprobado', events: [] },
        { id: 'demo-venue-2', name: 'Club Hélice', address: 'Gorriti 3780', city: 'CABA', country: 'Argentina', lat: null, lng: null, status: 'aprobado', events: [] },
        { id: 'demo-venue-3', name: 'Teatro Ciego', address: 'Zelaya 3006', city: 'CABA', country: 'Argentina', lat: null, lng: null, status: 'aprobado', events: [] },
        { id: 'demo-venue-4', name: 'Estadio Ribera', address: 'Camino Centenario 2500', city: 'La Plata', country: 'Argentina', lat: null, lng: null, status: 'aprobado', events: [] },
        { id: 'demo-venue-5', name: 'Sala Búnker', address: 'Sarmiento 940', city: 'Rosario', country: 'Argentina', lat: null, lng: null, status: 'aprobado', events: [] },
    ]
    const venueById = new Map(venues.map((venue) => [venue.id, venue]))

    const seed = [
        { id: 'demo-event-1', name: 'LUNA NEGRA + Dúo Fósforo', days: -12, hour: 21, venueId: 'demo-venue-4', artistIds: ['demo-artist-1', 'demo-artist-8'], status: 'went', rating: 5, review: 'Un cierre demoledor. La batería de Luna Negra sonó como una tormenta seca y el Dúo Fósforo abrió con un set hipnótico.', notes: 'Setlist: Viento Sur, Marea Negra, Fósforo.', ear: true, zone: 'Campo' },
        { id: 'demo-event-2', name: 'Los Vecinos del Sur', days: -28, hour: 20, venueId: 'demo-venue-1', artistIds: ['demo-artist-2'], status: 'went', rating: 4, review: 'Barrio, humo y coros. Sonaron más crudos que en el disco, que es exactamente lo que uno va a buscar.', notes: null, ear: true, zone: 'Campo General' },
        { id: 'demo-event-3', name: 'LUNA NEGRA — Ruido Blanco', days: -55, hour: 21, venueId: 'demo-venue-2', artistIds: ['demo-artist-1'], status: 'went', rating: 5, review: 'Segunda vez que las veo y sonaron todavía más grandes. El bis con luces rojas me dejó sin aire.', notes: 'Compré la remera negra del tour.', ear: null, zone: 'Platea' },
        { id: 'demo-event-4', name: 'LUNA NEGRA + Templo Etéreo', days: -80, hour: 20, venueId: 'demo-venue-3', artistIds: ['demo-artist-1', 'demo-artist-4'], status: 'went', rating: 3, review: 'Templo Etéreo estuvo impecable; el sonido de la sala jugó en contra en el tramo final.', notes: null, ear: false, zone: 'Pullman' },
        { id: 'demo-event-5', name: 'Cielo Roto', days: -110, hour: 22, venueId: 'demo-venue-5', artistIds: ['demo-artist-5', 'demo-artist-8'], status: 'went', rating: 4, review: 'Viaje corto a Rosario por un show que valía cada kilómetro. La versión lenta de “Óxido” se quedó conmigo.', notes: null, ear: true, zone: 'Campo' },
        { id: 'demo-event-6', name: 'Mora Insomnia — Noche Sintética', days: 8, hour: 23, venueId: 'demo-venue-2', artistIds: ['demo-artist-3'], status: 'going', rating: null, review: null, notes: null, ear: null, zone: null },
        { id: 'demo-event-7', name: 'Vera Nocturna', days: 17, hour: 21, venueId: 'demo-venue-3', artistIds: ['demo-artist-7'], status: 'interested', rating: null, review: null, notes: null, ear: null, zone: null },
        { id: 'demo-event-8', name: 'Festival Bruma — Día 1', days: 26, hour: 18, venueId: 'demo-venue-4', artistIds: ['demo-artist-1', 'demo-artist-3', 'demo-artist-6'], status: 'going', rating: null, review: null, notes: null, ear: null, zone: null },
    ] as const

    const events: DemoEvent[] = seed.map((row) => {
        const venue = venueById.get(row.venueId)!
        const date = atDays(now, row.days, row.hour)
        return {
            id: row.id,
            name: row.name,
            date,
            venue_id: venue.id,
            status: 'aprobado',
            created_at: atDays(now, row.days - 30, 12),
            time_known: true,
            ticket_url: row.status === 'going' ? 'https://example.com/entradas' : null,
            poster_url: null,
            venues: { name: venue.name, city: venue.city ?? null, country: venue.country ?? null, lat: null, lng: null },
            lineups: row.artistIds.map((artistId) => {
                const artist = ARTISTS.find((candidate) => candidate.id === artistId)!
                return {
                    artists: { id: artist.id, name: artist.name, genre: artist.genre },
                    stage: row.artistIds.length > 2 ? 'Escenario Principal' : null,
                    start_time: null,
                    is_headliner: artistId === row.artistIds[0],
                    b2b_group: null,
                }
            }),
            attendance: [{ id: `demo-attendance-${row.id.slice(-1)}`, status: row.status, user_id: DEMO_USER_ID, rating: row.rating, review: row.review }],
            usedEarProtection: row.ear,
        }
    })

    const attendance = new Map<string, EventAttendance>()
    for (const row of seed) {
        const event = events.find((candidate) => candidate.id === row.id)!
        const current = event.attendance[0]!
        attendance.set(row.id, {
            id: current.id,
            status: row.status as EventAttendance['status'],
            rating: row.rating,
            review: row.review,
            notes: row.notes,
            used_ear_protection: row.ear,
            zone: row.zone,
        })
    }

    for (const event of events) {
        const venue = venueById.get(event.venue_id ?? '')
        if (!venue) continue
        venue.events.push({
            id: event.id,
            name: event.name,
            date: event.date,
            lineups: (event.lineups ?? []).map((lineup) => ({ artists: { name: lineup.artists.name } })),
            attendance: [{ status: event.attendance[0]?.status ?? 'interested', zone: attendance.get(event.id)?.zone ?? null }],
        })
    }
    for (const venue of venues) {
        venue.events.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    }

    const artists: DemoArtist[] = ARTISTS.map((artist) => ({
        ...artist,
        image_url: `/demo/${artist.id}.svg`,
        spotify_id: null,
        status: 'aprobado',
        events: events
            .filter((event) => (event.lineups ?? []).some((lineup) => lineup.artists.id === artist.id))
            .map((event) => ({
                id: event.id,
                name: event.name,
                date: event.date,
                venues: event.venues ? { name: event.venues.name, city: event.venues.city ?? null } : null,
                event_photos: [],
                attendance: event.attendance.map((current) => ({ status: current.status, rating: current.rating ?? null, review: current.review ?? null })),
            }))
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
    }))

    const festivalEvents = (eventIds: string[]) => eventIds.map((eventId, index) => {
        const event = events.find((candidate) => candidate.id === eventId)!
        return {
            id: `demo-festival-event-${eventId.slice(-1)}`,
            day_label: `Día ${index + 1}`,
            events: {
                id: event.id,
                name: event.name,
                date: event.date,
                lineups: (event.lineups ?? []).map((lineup) => ({
                    artists: { id: lineup.artists.id, name: lineup.artists.name },
                    stage: index === 0 ? 'Escenario Principal' : 'Escenario Río',
                    start_time: index === 0 ? '20:30' : '18:00',
                })),
            },
        }
    })

    const festivals: Festival[] = [
        {
            id: 'demo-festival-1', name: 'Festival Bruma', edition: '2026', start_date: dayOnly(atDays(now, 26, 18)), end_date: dayOnly(atDays(now, 27, 23)),
            venue_id: 'demo-venue-4', city: 'La Plata', country: 'Argentina', website: 'https://example.com/bruma', poster_url: null,
            notes: 'Dos días, tres escenarios y una posta de comida que vale la pena.', created_at: atDays(now, -40, 12),
            venues: { name: 'Estadio Ribera', city: 'La Plata' },
            festival_events: festivalEvents(['demo-event-8']),
            festival_attendance: [{ status: 'going', rating: null, review: null }],
        },
        {
            id: 'demo-festival-2', name: 'Ruido del Río', edition: '2025', start_date: dayOnly(atDays(now, -110, 16)), end_date: dayOnly(atDays(now, -110, 23)),
            venue_id: 'demo-venue-5', city: 'Rosario', country: 'Argentina', website: null, poster_url: null,
            notes: 'Edición chica, sonido enorme.', created_at: atDays(now, -160, 12),
            venues: { name: 'Sala Búnker', city: 'Rosario' },
            festival_events: festivalEvents(['demo-event-5']),
            festival_attendance: [{ status: 'went', rating: 5, review: 'Cielo Roto cerró con la sala entera cantando.' }],
        },
    ]

    const expenseSeed: Array<[string, number, string, string | null, string]> = [
        ['demo-event-1', 48000, 'Entradas', 'Dos entradas campo', atDays(now, -12, 20)],
        ['demo-event-1', 18500, 'Transporte', 'Micro a La Plata', atDays(now, -12, 23)],
        ['demo-event-2', 22000, 'Entradas', null, atDays(now, -28, 20)],
        ['demo-event-2', 9800, 'Comida', 'Después del show', atDays(now, -28, 23)],
        ['demo-event-5', 56000, 'Entradas', 'Festival Ruido del Río', atDays(now, -110, 16)],
        ['demo-event-5', 24000, 'Merch', 'Remera Cielo Roto', atDays(now, -110, 22)],
    ]
    const expenses: DemoExpense[] = expenseSeed.map(([eventId, amount, category, note, date], index) => ({
        id: `demo-expense-${index + 1}`,
        user_id: DEMO_USER_ID,
        amount,
        category,
        note,
        event_id: eventId,
        date,
        created_at: date,
        splits: [],
    }))

    const messages = new Map<string, EventMessage[]>([
        ['demo-event-6', [
            { id: 'demo-message-1', user_id: DEMO_USER_ID, body: '¿Alguien va en auto? Tengo dos lugares desde Palermo.', created_at: atDays(now, -2, 19), author_username: DEMO_USERNAME },
            { id: 'demo-message-2', user_id: 'demo-user-2', body: 'Yo me sumo. ¿A qué hora están abriendo puertas?', created_at: atDays(now, -1, 11), author_username: 'vecina' },
            { id: 'demo-message-3', user_id: DEMO_USER_ID, body: 'A las 22. Te escribo por privado.', created_at: atDays(now, -1, 12), author_username: DEMO_USERNAME },
        ]],
    ])

    const tips = new Map<string, VenueTip[]>([
        ['demo-venue-1', [{ id: 'demo-tip-1', venue_id: 'demo-venue-1', category: 'cola', body: 'La fila de campo avanza rápido por la puerta lateral.', created_at: atDays(now, -30, 12) }]],
        ['demo-venue-4', [{ id: 'demo-tip-2', venue_id: 'demo-venue-4', category: 'estacionamiento', body: 'Conviene estacionar sobre Camino Centenario y caminar cinco minutos.', created_at: atDays(now, -20, 12) }]],
    ])

    return { events, attendance, venues, artists, festivals, expenses, messages, tips }
}

export function getDemoAttendance(eventId: string, now?: Date): EventAttendance | null {
    return buildDemoData(now).attendance.get(eventId) ?? null
}

export function getDemoAttendanceBatch(eventIds: readonly string[], now?: Date): Array<EventAttendance | null> {
    const attendance = buildDemoData(now).attendance
    return eventIds.map((id) => attendance.get(id) ?? null)
}

export function getDemoPhotos(): EventPhoto[] {
    return []
}

export function getDemoMessages(eventId: string, now?: Date): EventMessage[] {
    return buildDemoData(now).messages.get(eventId) ?? []
}

export function getDemoTips(venueId: string, now?: Date): VenueTip[] {
    return buildDemoData(now).tips.get(venueId) ?? []
}

export function getDemoSpendEstimate(): VenueArtistSpendEstimate {
    return { averageTotal: 38200, eventsConsidered: 4 }
}

export function getDemoWishlistIds(): string[] {
    return ['demo-artist-1', 'demo-artist-3', 'demo-artist-7']
}

export function getDemoWishlistArtists(now?: Date): Array<{ id: string; name: string }> {
    const artists = buildDemoData(now).artists
    return getDemoWishlistIds()
        .map((id) => artists.find((artist) => artist.id === id))
        .filter((artist): artist is DemoArtist => Boolean(artist))
        .map((artist) => ({ id: artist.id, name: artist.name }))
}

export function getDemoExpenseSummary(now?: Date): ExpenseSummary {
    const expenses = buildDemoData(now).expenses
    const byCategory: Record<string, number> = {}
    const byYear: Record<string, number> = {}
    let total = 0
    for (const expense of expenses) {
        total += expense.amount
        byCategory[expense.category] = (byCategory[expense.category] ?? 0) + expense.amount
        const year = String(new Date(expense.date).getFullYear())
        byYear[year] = (byYear[year] ?? 0) + expense.amount
    }
    return { total, byCategory, byYear, count: expenses.length }
}

export function getDemoStats(now: Date = new Date()): StatsData {
    const data = buildDemoData(now)
    const past = data.events.filter((event) => event.attendance[0]?.status === 'went')
    const aggregate = aggregateEventStats(past.map((event) => ({
        lineups: (event.lineups ?? []).map((lineup) => ({ artists: lineup.artists })),
        venues: event.venues,
        rating: event.attendance[0]?.rating ?? null,
        usedEarProtection: event.usedEarProtection ?? null,
    })))
    const showsByYear: Record<string, number> = {}
    for (const event of data.events) {
        const year = String(new Date(event.date).getFullYear())
        showsByYear[year] = (showsByYear[year] ?? 0) + 1
    }
    return {
        totalShows: data.events.length,
        showsAttended: past.length,
        showsGoing: data.events.filter((event) => event.attendance[0]?.status === 'going').length,
        showsInterested: data.events.filter((event) => event.attendance[0]?.status === 'interested').length,
        uniqueArtists: aggregate.uniqueArtists,
        uniqueVenues: aggregate.uniqueVenues,
        uniqueCities: aggregate.uniqueCities,
        uniqueCountries: aggregate.uniqueCountries,
        showsByYear,
        topArtists: aggregate.topArtists,
        topVenues: aggregate.topVenues,
        averageRating: aggregate.averageRating,
        totalRated: aggregate.totalRated,
        rainyShows: 0,
        totalWithWeather: 0,
        earProtectionShows: aggregate.earProtectionShows,
        totalWithEarProtectionAnswer: aggregate.totalWithEarProtectionAnswer,
        recentActivity: [...past]
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
            .map((event) => ({
                id: event.id,
                name: event.name,
                date: event.date,
                venueName: event.venues?.name ?? null,
                venueCity: event.venues?.city ?? null,
                status: event.attendance[0]?.status ?? null,
                rating: event.attendance[0]?.rating ?? null,
            })),
    }
}

export function getDemoSuggestionCandidates(now: Date = new Date()): SuggestionCandidateRow[] {
    return buildDemoData(now).events
        .filter((event) => new Date(event.date).getTime() > now.getTime())
        .map((event) => ({
            id: event.id,
            name: event.name ?? 'Recital',
            date: event.date,
            venues: event.venues
                ? { name: event.venues.name, city: event.venues.city ?? null, lat: event.venues.lat ?? null, lng: event.venues.lng ?? null }
                : null,
            lineups: (event.lineups ?? []).map((lineup) => ({ artists: { id: lineup.artists.id, name: lineup.artists.name } })),
        }))
}

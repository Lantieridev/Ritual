import type { Artist, EventWithRelations, Expense, Venue } from '@/src/core/types'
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
import { summarizeUpcoming } from '@/src/domains/stats/upcoming'
import { demoFallbackArtwork, demoPhotoSrc } from './photos'

export const DEMO_USER_ID = 'demo-user'
export const DEMO_USERNAME = 'demo'

export function isDemoId(id: string | null | undefined): boolean {
    return typeof id === 'string' && id.startsWith('demo-')
}

/** Photo of a sample artist, by name. */
export function getDemoArtwork(artistName: string | null | undefined): string | null {
    const artist = ARTISTS.find((candidate) => candidate.name === artistName)
    if (!artist) return null
    return artist.image_url ?? demoPhotoSrc(artist.id) ?? demoFallbackArtwork(artist.id)
}

function atDays(now: Date, days: number, hour = 21, minute = 0): string {
    const date = new Date(now)
    date.setDate(date.getDate() + days)
    date.setHours(hour, minute, 0, 0)
    return date.toISOString()
}

/** Edition label of a festival: the year it actually starts, so name, chip and dates always agree. */
function editionOf(startDate: string): string {
    return startDate.slice(0, 4)
}

function dayOnly(iso: string): string {
    return iso.slice(0, 10)
}

interface SeedRow {
    id: string
    name: string
    days: number
    hour: number
    venueId: string
    artistIds: readonly string[]
    status: string
    rating: number | null
    review: string | null
    notes: string | null
    ear: boolean | null
    zone: string | null
    has_ticket?: boolean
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
    /** Shows del catálogo que el visitante todavía no marcó: sin asistencia. */
    catalogEvents: DemoEvent[]
    attendance: Map<string, EventAttendance>
    venues: DemoVenue[]
    artists: DemoArtist[]
    festivals: Festival[]
    expenses: DemoExpense[]
    messages: Map<string, EventMessage[]>
    tips: Map<string, VenueTip[]>
}

const ARTISTS = [
    { id: 'demo-artist-1', name: 'Divididos', genre: 'Rock' },
    { id: 'demo-artist-2', name: 'Las Pelotas', genre: 'Rock' },
    { id: 'demo-artist-3', name: 'Bandalos Chinos', genre: 'Pop' },
    { id: 'demo-artist-4', name: 'Babasónicos', genre: 'Rock alternativo' },
    { id: 'demo-artist-5', name: 'El Mató a un Policía Motorizado', genre: 'Indie' },
    { id: 'demo-artist-6', name: 'Ciro y los Persas', genre: 'Rock' },
    { id: 'demo-artist-7', name: 'Conociendo Rusia', genre: 'Pop rock' },
    { id: 'demo-artist-8', name: 'Catupecu Machu', genre: 'Rock alternativo' },
    { id: 'demo-artist-9', name: 'Los Espíritus', genre: 'Rock psicodélico' },
    { id: 'demo-artist-10', name: 'Louta', genre: 'Indie' },
    { id: 'demo-artist-11', name: 'Usted Señalemelo', genre: 'Indie pop' },
    { id: 'demo-artist-12', name: 'Fito Páez', genre: 'Rock' },
    { id: 'demo-artist-13', name: 'Charly García', genre: 'Rock' },
    { id: 'demo-artist-14', name: 'Illya Kuryaki and the Valderramas', genre: 'Funk' },
    { id: 'demo-artist-15', name: 'Airbag', genre: 'Rock' },
    { id: 'demo-artist-16', name: 'Wos', genre: 'Hip hop' },
    { id: 'demo-artist-17', name: 'Trueno', genre: 'Hip hop' },
    {
        id: 'demo-artist-18',
        name: 'Los Fundamentalistas del Aire Acondicionado',
        genre: 'Rock',
        image_url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/20/Indio_Solari_2011.jpg/3840px-Indio_Solari_2011.jpg',
        image_credit: 'Edgardo Andrés Kevorkian',
        image_license: 'CC BY-SA 2.0',
        image_source_url: 'https://commons.wikimedia.org/wiki/File:Indio_Solari_2011.jpg',
    },
]

export function buildDemoData(now: Date = new Date()): DemoData {
    const venues: DemoVenue[] = [
        { id: 'demo-venue-1', name: 'Estadio Obras Sanitarias', address: null, city: 'CABA', country: 'Argentina', lat: null, lng: null, status: 'aprobado', events: [] },
        { id: 'demo-venue-2', name: 'Luna Park', address: null, city: 'CABA', country: 'Argentina', lat: null, lng: null, status: 'aprobado', events: [] },
        { id: 'demo-venue-3', name: 'Teatro Gran Rex', address: null, city: 'CABA', country: 'Argentina', lat: null, lng: null, status: 'aprobado', events: [] },
        { id: 'demo-venue-4', name: 'Estadio Único de La Plata – Diego Armando Maradona', address: 'Av. 25 y Av. 32', city: 'La Plata', country: 'Argentina', lat: null, lng: null, status: 'aprobado', events: [] },
        { id: 'demo-venue-5', name: 'Teatro del Libertador', address: null, city: 'Córdoba', country: 'Argentina', lat: null, lng: null, status: 'aprobado', events: [] },
        { id: 'demo-venue-6', name: 'Niceto Club', address: null, city: 'CABA', country: 'Argentina', lat: null, lng: null, status: 'aprobado', events: [] },
        { id: 'demo-venue-7', name: 'Teatro Vorterix', address: null, city: 'CABA', country: 'Argentina', lat: null, lng: null, status: 'aprobado', events: [] },
        { id: 'demo-venue-8', name: 'Teatro Independencia', address: null, city: 'Mendoza', country: 'Argentina', lat: null, lng: null, status: 'aprobado', events: [] },
        { id: 'demo-venue-9', name: 'Teatro Coliseo', address: null, city: 'CABA', country: 'Argentina', lat: null, lng: null, status: 'aprobado', events: [] },
        { id: 'demo-venue-10', name: 'Microestadio Malvinas Argentinas', address: null, city: 'CABA', country: 'Argentina', lat: null, lng: null, status: 'aprobado', events: [] },
        { id: 'demo-venue-12', name: 'Estadio Centenario', address: null, city: 'Montevideo', country: 'Uruguay', lat: null, lng: null, status: 'aprobado', events: [] },
        { id: 'demo-venue-13', name: 'Teatro Caupolicán', address: null, city: 'Santiago', country: 'Chile', lat: null, lng: null, status: 'aprobado', events: [] },
        { id: 'demo-venue-11', name: 'Estadio Ferro', address: null, city: 'CABA', country: 'Argentina', lat: null, lng: null, status: 'aprobado', events: [] },
    ]
    const venueById = new Map(venues.map((venue) => [venue.id, venue]))

    const handSeed: SeedRow[] = [
        { id: 'demo-event-1', name: 'Divididos + Ciro y los Persas', days: -12, hour: 21, venueId: 'demo-venue-4', artistIds: ['demo-artist-1', 'demo-artist-6'], status: 'went', rating: 5, review: 'Un cierre demoledor y todo el estadio cantando. (Reseña de muestra.)', notes: 'Anotá acá el setlist o lo que no querés olvidar.', ear: true, zone: 'Campo' },
        { id: 'demo-event-2', name: 'Las Pelotas', days: -28, hour: 20, venueId: 'demo-venue-1', artistIds: ['demo-artist-2'], status: 'went', rating: 4, review: 'Barrio, humo y coros. (Reseña de muestra.)', notes: null, ear: true, zone: 'Campo' },
        { id: 'demo-event-3', name: 'Divididos', days: -55, hour: 21, venueId: 'demo-venue-2', artistIds: ['demo-artist-1'], status: 'went', rating: 5, review: 'Segunda vez y todavía más grande. (Reseña de muestra.)', notes: 'Compré la remera del tour.', ear: null, zone: 'Platea' },
        { id: 'demo-event-4', name: 'Babasónicos', days: -80, hour: 20, venueId: 'demo-venue-3', artistIds: ['demo-artist-4', 'demo-artist-1'], status: 'went', rating: 3, review: 'Gran show, lo vi desde muy atrás. (Reseña de muestra.)', notes: null, ear: false, zone: 'Pullman' },
        { id: 'demo-event-5', name: 'El Mató a un Policía Motorizado', days: -110, hour: 22, venueId: 'demo-venue-5', artistIds: ['demo-artist-5', 'demo-artist-6'], status: 'went', rating: 4, review: 'Un viaje que valía cada kilómetro. (Reseña de muestra.)', notes: null, ear: true, zone: 'Campo' },
        { id: 'demo-event-6', name: 'Los Fundamentalistas del Aire Acondicionado — Noche 1', days: 128, hour: 20, venueId: 'demo-venue-4', artistIds: ['demo-artist-18'], status: 'going', rating: null, review: null, notes: 'Puertas 17:00, show 20:30.', ear: null, zone: null },
        { id: 'demo-event-34', name: 'Los Fundamentalistas del Aire Acondicionado — Noche 2', days: 129, hour: 20, venueId: 'demo-venue-4', artistIds: ['demo-artist-18'], status: 'going', rating: null, review: null, notes: 'Puertas 17:00, show 20:30.', ear: null, zone: null },
        { id: 'demo-event-35', name: 'Los Fundamentalistas del Aire Acondicionado', days: -190, hour: 20, venueId: 'demo-venue-4', artistIds: ['demo-artist-18'], status: 'went', rating: 5, review: 'La misa en La Plata, noche inolvidable. (Reseña de muestra.)', notes: 'Campo, llegamos temprano.', ear: true, zone: 'Campo' },
        { id: 'demo-event-36', name: 'Los Fundamentalistas del Aire Acondicionado', days: -420, hour: 20, venueId: 'demo-venue-11', artistIds: ['demo-artist-18'], status: 'went', rating: 5, review: 'Tembló todo el estadio desde el primer acorde. (Reseña de muestra.)', notes: 'Remera de la gira.', ear: true, zone: 'Campo' },
        { id: 'demo-event-7', name: 'Conociendo Rusia', days: 17, hour: 21, venueId: 'demo-venue-3', artistIds: ['demo-artist-7'], status: 'interested', rating: null, review: null, notes: null, ear: null, zone: null },
        { id: 'demo-event-8', name: 'Festival Bruma — Día 1', days: 26, hour: 20, venueId: 'demo-venue-4', artistIds: ['demo-artist-1', 'demo-artist-3'], status: 'going', rating: null, review: null, notes: null, ear: null, zone: 'Campo', has_ticket: true },
        { id: 'demo-event-9', name: 'Festival Bruma — Día 2', days: 27, hour: 18, venueId: 'demo-venue-4', artistIds: ['demo-artist-5'], status: 'going', rating: null, review: null, notes: null, ear: null, zone: null },
        { id: 'demo-event-10', name: 'Los Espíritus', days: -140, hour: 21, venueId: 'demo-venue-7', artistIds: ['demo-artist-9'], status: 'went', rating: 4, review: 'Psicodelia pesada, sala llena. (Reseña de muestra.)', notes: null, ear: true, zone: 'Campo' },
        { id: 'demo-event-11', name: 'Catupecu Machu', days: -170, hour: 21, venueId: 'demo-venue-1', artistIds: ['demo-artist-8'], status: 'went', rating: 5, review: 'Cantamos todo, hasta lo que no sabíamos. (Reseña de muestra.)', notes: 'Remera nueva.', ear: true, zone: 'Campo' },
        { id: 'demo-event-12', name: 'Louta', days: -200, hour: 22, venueId: 'demo-venue-6', artistIds: ['demo-artist-10'], status: 'went', rating: 4, review: 'Íntimo y con muy buen sonido. (Reseña de muestra.)', notes: null, ear: false, zone: 'Campo' },
        { id: 'demo-event-13', name: 'Usted Señalemelo', days: -235, hour: 21, venueId: 'demo-venue-3', artistIds: ['demo-artist-11'], status: 'went', rating: 5, review: 'Sonó impecable desde la primera. (Reseña de muestra.)', notes: null, ear: null, zone: 'Platea' },
        { id: 'demo-event-14', name: 'Babasónicos', days: -270, hour: 21, venueId: 'demo-venue-2', artistIds: ['demo-artist-4'], status: 'went', rating: 4, review: 'Cada vez más teatral. (Reseña de muestra.)', notes: null, ear: true, zone: 'Platea' },
        { id: 'demo-event-15', name: 'Las Pelotas', days: -310, hour: 20, venueId: 'demo-venue-5', artistIds: ['demo-artist-2'], status: 'went', rating: 5, review: 'Viaje a Córdoba que valió la pena. (Reseña de muestra.)', notes: null, ear: true, zone: 'Campo' },
        { id: 'demo-event-16', name: 'Divididos', days: -350, hour: 21, venueId: 'demo-venue-4', artistIds: ['demo-artist-1', 'demo-artist-9'], status: 'went', rating: 5, review: 'Estadio lleno y lluvia fina. (Reseña de muestra.)', notes: null, ear: true, zone: 'Campo' },
        { id: 'demo-event-17', name: 'Divididos en Montevideo', days: -400, hour: 21, venueId: 'demo-venue-12', artistIds: ['demo-artist-1'], status: 'went', rating: 5, review: 'Cruzamos el charco para verlos. (Reseña de muestra.)', notes: null, ear: true, zone: 'Campo' },
        { id: 'demo-event-18', name: 'Babasónicos en Santiago', days: -520, hour: 21, venueId: 'demo-venue-13', artistIds: ['demo-artist-4'], status: 'went', rating: 4, review: 'Primera vez cruzando la cordillera por un show. (Reseña de muestra.)', notes: null, ear: false, zone: 'Platea' },
        { id: 'demo-event-19', name: 'Charly García', days: -440, hour: 21, venueId: 'demo-venue-3', artistIds: ['demo-artist-13'], status: 'went', rating: 5, review: null, notes: null, ear: true, zone: 'Platea' },
        { id: 'demo-event-32', name: 'Illya Kuryaki and the Valderramas', days: -480, hour: 21, venueId: 'demo-venue-9', artistIds: ['demo-artist-14'], status: 'went', rating: 4, review: null, notes: null, ear: null, zone: 'Campo' },
        { id: 'demo-event-33', name: 'Airbag', days: -560, hour: 21, venueId: 'demo-venue-11', artistIds: ['demo-artist-15'], status: 'went', rating: null, review: null, notes: null, ear: false, zone: 'Campo' },
        { id: 'demo-event-37', name: 'Conociendo Rusia', days: -18, hour: 21, venueId: 'demo-venue-3', artistIds: ['demo-artist-7'], status: 'missed', rating: null, review: null, notes: null, ear: null, zone: null },
        // Catálogo: shows que existen pero que el visitante todavía no marcó. Alimentan las sugerencias y los festivales.
        { id: 'demo-event-20', name: 'Los Espíritus', days: 12, hour: 21, venueId: 'demo-venue-7', artistIds: ['demo-artist-9'], status: 'catalog', rating: null, review: null, notes: null, ear: null, zone: null },
        { id: 'demo-event-21', name: 'Catupecu Machu', days: 19, hour: 21, venueId: 'demo-venue-1', artistIds: ['demo-artist-8'], status: 'catalog', rating: null, review: null, notes: null, ear: null, zone: null },
        { id: 'demo-event-22', name: 'Louta', days: 33, hour: 22, venueId: 'demo-venue-6', artistIds: ['demo-artist-10'], status: 'catalog', rating: null, review: null, notes: null, ear: null, zone: null },
        { id: 'demo-event-23', name: 'Usted Señalemelo', days: 41, hour: 21, venueId: 'demo-venue-3', artistIds: ['demo-artist-11'], status: 'catalog', rating: null, review: null, notes: null, ear: null, zone: null },
        { id: 'demo-event-24', name: 'Festival Aurora — Día 1', days: 45, hour: 19, venueId: 'demo-venue-8', artistIds: ['demo-artist-2', 'demo-artist-10'], status: 'catalog', rating: null, review: null, notes: null, ear: null, zone: null },
        { id: 'demo-event-25', name: 'Festival Aurora — Día 2', days: 46, hour: 18, venueId: 'demo-venue-8', artistIds: ['demo-artist-4'], status: 'catalog', rating: null, review: null, notes: null, ear: null, zone: null },
        { id: 'demo-event-26', name: 'Costa Sonora', days: 70, hour: 20, venueId: 'demo-venue-2', artistIds: ['demo-artist-3', 'demo-artist-7'], status: 'catalog', rating: null, review: null, notes: null, ear: null, zone: null },
        { id: 'demo-event-28', name: 'Fito Páez', days: 55, hour: 21, venueId: 'demo-venue-10', artistIds: ['demo-artist-12'], status: 'catalog', rating: null, review: null, notes: null, ear: null, zone: null },
        { id: 'demo-event-29', name: 'Charly García', days: 62, hour: 21, venueId: 'demo-venue-9', artistIds: ['demo-artist-13'], status: 'catalog', rating: null, review: null, notes: null, ear: null, zone: null },
        { id: 'demo-event-30', name: 'Airbag', days: 80, hour: 21, venueId: 'demo-venue-11', artistIds: ['demo-artist-15'], status: 'catalog', rating: null, review: null, notes: null, ear: null, zone: null },
        { id: 'demo-event-31', name: 'Wos + Trueno', days: 110, hour: 21, venueId: 'demo-venue-10', artistIds: ['demo-artist-16', 'demo-artist-17'], status: 'catalog', rating: null, review: null, notes: null, ear: null, zone: null },
        { id: 'demo-event-27', name: 'Tierra Adentro', days: 95, hour: 19, venueId: 'demo-venue-5', artistIds: ['demo-artist-6', 'demo-artist-5'], status: 'catalog', rating: null, review: null, notes: null, ear: null, zone: null },
    ]

    // Historial largo (fines de 2023 a hoy): un visitante que lleva años usando Ritual.
    // Charly, Illya y Airbag se vieron una sola vez (a mano, arriba); Wos y Trueno todavía no.
    const PAST_ARTISTS = ['demo-artist-12', 'demo-artist-1', 'demo-artist-2', 'demo-artist-4', 'demo-artist-5', 'demo-artist-3', 'demo-artist-8', 'demo-artist-9', 'demo-artist-10', 'demo-artist-11', 'demo-artist-6', 'demo-artist-7']
    const PAST_VENUES = ['demo-venue-8', 'demo-venue-1', 'demo-venue-2', 'demo-venue-3', 'demo-venue-6', 'demo-venue-7', 'demo-venue-9', 'demo-venue-10', 'demo-venue-11', 'demo-venue-4', 'demo-venue-5']
    const PAST_RATINGS = [5, 4, 4, 3, 5, 4, 5, 2, 4, 5]
    const PAST_REVIEWS = [
        'Sonido impecable y repertorio de lujo. (Reseña de muestra.)',
        'Me quedé sin voz de tanto cantar. (Reseña de muestra.)',
        'Un poco corto, pero valió cada peso. (Reseña de muestra.)',
        'Lo vi desde lejos y aun así se sintió enorme. (Reseña de muestra.)',
        'La mejor noche del año, sin dudas. (Reseña de muestra.)',
        null,
        'Entré con dudas y salí fanático. (Reseña de muestra.)',
        'Llovió, nos mojamos y no importó. (Reseña de muestra.)',
    ]
    const PAST_ZONES = ['Campo', 'Platea', 'Pullman', 'Palco']
    const generated: SeedRow[] = Array.from({ length: 30 }, (_, i) => {
        const first = PAST_ARTISTS[i % PAST_ARTISTS.length]!
        const second = i % 4 === 0 ? PAST_ARTISTS[(i + 5) % PAST_ARTISTS.length]! : null
        const names = [first, second].filter((id): id is string => id !== null).map((id) => ARTISTS.find((a) => a.id === id)!.name)
        return {
            id: `demo-event-${100 + i}`,
            name: names.join(' + '),
            days: -(380 + i * 33),
            hour: 20 + (i % 3),
            venueId: PAST_VENUES[i % PAST_VENUES.length]!,
            artistIds: second ? [first, second] : [first],
            status: 'went',
            // Un visitante real no puntúa todo: la mitad de los shows viejos queda sin nota.
            rating: i % 2 === 1 ? null : PAST_RATINGS[i % PAST_RATINGS.length]!,
            review: i % 2 === 1 ? null : PAST_REVIEWS[i % PAST_REVIEWS.length]!,
            notes: i % 5 === 0 ? 'Guardé la entrada de este.' : null,
            ear: i % 3 === 0 ? false : i % 3 === 1 ? true : null,
            zone: PAST_ZONES[i % PAST_ZONES.length]!,
        }
    })
    const seed: SeedRow[] = [...handSeed, ...generated]

    const isCatalog = (row: (typeof seed)[number]) => row.status === 'catalog'
    const allEvents: DemoEvent[] = seed.map((row) => {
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
            ticket_url: null,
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
            attendance: isCatalog(row) ? [] : [{ id: `demo-attendance-${row.id.replace('demo-event-', '')}`, status: row.status, user_id: DEMO_USER_ID, rating: row.rating, review: row.review }],
            usedEarProtection: row.ear,
        }
    })

    // "events" son los del visitante (con asistencia); "catalogEvents", los del catálogo que todavía no marcó.
    const events = allEvents.filter((event) => event.attendance.length > 0)
    const catalogEvents = allEvents.filter((event) => event.attendance.length === 0)

    const attendance = new Map<string, EventAttendance>()
    for (const row of seed) {
        if (isCatalog(row)) continue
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
            has_ticket: (row as { has_ticket?: boolean }).has_ticket ?? false,
        })
    }

    for (const event of allEvents) {
        const venue = venueById.get(event.venue_id ?? '')
        if (!venue) continue
        venue.events.push({
            id: event.id,
            name: event.name,
            date: event.date,
            lineups: (event.lineups ?? []).map((lineup) => ({ artists: { name: lineup.artists.name } })),
            attendance: event.attendance.length > 0 ? [{ status: event.attendance[0]!.status, zone: attendance.get(event.id)?.zone ?? null }] : [],
        })
    }
    for (const venue of venues) {
        venue.events.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    }

    const artists: DemoArtist[] = ARTISTS.map((artist) => ({
        ...artist,
        image_url: artist.image_url ?? demoPhotoSrc(artist.id) ?? demoFallbackArtwork(artist.id),
        spotify_id: null,
        status: 'aprobado',
        events: allEvents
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
        const event = allEvents.find((candidate) => candidate.id === eventId)!
        return {
            id: `demo-festival-event-${eventId.replace('demo-event-', '')}`,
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
            id: 'demo-festival-1', name: 'Festival Bruma', start_date: dayOnly(atDays(now, 26, 18)), edition: editionOf(dayOnly(atDays(now, 26, 18))), end_date: dayOnly(atDays(now, 27, 23)),
            venue_id: 'demo-venue-4', city: 'La Plata', country: 'Argentina', website: 'https://example.com/bruma', poster_url: null,
            notes: 'Dos días, tres escenarios y una posta de comida que vale la pena. (Festival de muestra.)', created_at: atDays(now, -40, 12),
            venues: { name: 'Estadio Ribera', city: 'La Plata' },
            festival_events: festivalEvents(['demo-event-8', 'demo-event-9']),
            festival_attendance: [{ status: 'going', rating: null, review: null }],
        },
        {
            id: 'demo-festival-2', name: 'Ruido del Río', start_date: dayOnly(atDays(now, -110, 16)), edition: editionOf(dayOnly(atDays(now, -110, 16))), end_date: dayOnly(atDays(now, -110, 23)),
            venue_id: 'demo-venue-5', city: 'Rosario', country: 'Argentina', website: null, poster_url: null,
            notes: 'Edición chica, sonido enorme.', created_at: atDays(now, -160, 12),
            venues: { name: 'Sala Búnker', city: 'Rosario' },
            festival_events: festivalEvents(['demo-event-5']),
            festival_attendance: [{ status: 'went', rating: 5, review: 'Cierre con la sala entera cantando. (Reseña de muestra.)' }],
        },
        {
            id: 'demo-festival-3', name: 'Festival Aurora', start_date: dayOnly(atDays(now, 45, 19)), edition: editionOf(dayOnly(atDays(now, 45, 19))), end_date: dayOnly(atDays(now, 46, 23)),
            venue_id: 'demo-venue-8', city: 'Mendoza', country: 'Argentina', website: null, poster_url: null,
            notes: 'Dos noches al pie de la cordillera. (Festival de muestra.)', created_at: atDays(now, -30, 12),
            venues: { name: 'Teatro Independencia', city: 'Mendoza' },
            festival_events: festivalEvents(['demo-event-24', 'demo-event-25']),
            festival_attendance: [{ status: 'interested', rating: null, review: null }],
        },
        {
            id: 'demo-festival-4', name: 'Costa Sonora', start_date: dayOnly(atDays(now, 70, 20)), edition: editionOf(dayOnly(atDays(now, 70, 20))), end_date: dayOnly(atDays(now, 70, 23)),
            venue_id: 'demo-venue-2', city: 'Mar del Plata', country: 'Argentina', website: null, poster_url: null,
            notes: 'Una noche frente al mar. (Festival de muestra.)', created_at: atDays(now, -20, 12),
            venues: { name: 'Luna Park', city: 'CABA' },
            festival_events: festivalEvents(['demo-event-26']),
            festival_attendance: [],
        },
        {
            id: 'demo-festival-5', name: 'Tierra Adentro', start_date: dayOnly(atDays(now, 95, 19)), edition: editionOf(dayOnly(atDays(now, 95, 19))), end_date: dayOnly(atDays(now, 95, 23)),
            venue_id: 'demo-venue-5', city: 'Córdoba', country: 'Argentina', website: null, poster_url: null,
            notes: 'Rock de las sierras. (Festival de muestra.)', created_at: atDays(now, -10, 12),
            venues: { name: 'Teatro del Libertador', city: 'Córdoba' },
            festival_events: festivalEvents(['demo-event-27']),
            festival_attendance: [],
        },
    ]

    const expenseSeed: Array<[string, number, string, string | null, string]> = [
        ['demo-event-1', 48000, 'Entrada', 'Dos entradas campo', atDays(now, -12, 20)],
        ['demo-event-1', 18500, 'Transporte', 'Micro a La Plata', atDays(now, -12, 23)],
        ['demo-event-2', 22000, 'Entrada', null, atDays(now, -28, 20)],
        ['demo-event-2', 9800, 'Comida y bebida', 'Después del show', atDays(now, -28, 23)],
        ['demo-event-5', 56000, 'Entrada', 'Festival Ruido del Río', atDays(now, -110, 16)],
        ['demo-event-5', 24000, 'Merch', 'Remera del tour', atDays(now, -110, 22)],
        ['demo-event-10', 30000, 'Entrada', null, atDays(now, -140, 20)],
        ['demo-event-11', 52000, 'Entrada', 'Dos entradas campo', atDays(now, -170, 20)],
        ['demo-event-11', 15000, 'Merch', 'Remera nueva', atDays(now, -170, 23)],
        ['demo-event-12', 26000, 'Entrada', null, atDays(now, -200, 21)],
        ['demo-event-13', 34000, 'Entrada', null, atDays(now, -235, 20)],
        ['demo-event-14', 41000, 'Entrada', 'Platea', atDays(now, -270, 20)],
        ['demo-event-15', 38000, 'Entrada', null, atDays(now, -310, 19)],
        ['demo-event-15', 42000, 'Transporte', 'Micro a Córdoba', atDays(now, -310, 8)],
        ['demo-event-16', 58000, 'Entrada', 'Dos entradas campo', atDays(now, -350, 20)],
    ]
    for (const row of generated) {
        const n = Number(row.id.replace('demo-event-', ''))
        expenseSeed.push([row.id, 24000 + (n % 6) * 6000, 'Entrada', null, atDays(now, row.days, 19)])
        if (n % 3 === 0) expenseSeed.push([row.id, 9000 + (n % 4) * 2500, 'Transporte', 'Viaje de ida y vuelta', atDays(now, row.days, 23)])
        if (n % 4 === 1) expenseSeed.push([row.id, 7000 + (n % 5) * 1500, 'Comida y bebida', null, atDays(now, row.days, 22)])
    }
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

    return { events, catalogEvents, attendance, venues, artists, festivals, expenses, messages, tips }
}

export function getDemoAttendance(eventId: string, now?: Date): EventAttendance | null {
    return buildDemoData(now).attendance.get(eventId) ?? null
}

export function getDemoAttendanceBatch(eventIds: readonly string[], now?: Date): Array<EventAttendance | null> {
    const attendance = buildDemoData(now).attendance
    return eventIds.map((id) => attendance.get(id) ?? null)
}

/** Static, license-safe placeholder crowd photos (generated SVGs under public/demo). */
export function getDemoPhotos(eventId?: string, now?: Date): EventPhoto[] {
    if (!eventId) return []
    const attended = buildDemoData(now).attendance.get(eventId)?.status === 'went'
    if (!attended) return []
    const n = Number(eventId.replace(/\D/g, '')) || 0
    return [0, 1].map((k) => {
        const url = `/demo/demo-photo-${((n + k) % 4) + 1}.svg`
        return { id: `demo-photo-${eventId}-${k}`, event_id: eventId, storage_path: url, caption: k === 0 ? 'Foto de muestra' : null, created_at: new Date(0).toISOString(), url }
    })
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
    for (const event of past) {
        const year = String(new Date(event.date).getFullYear())
        showsByYear[year] = (showsByYear[year] ?? 0) + 1
    }
    const upcoming = summarizeUpcoming(
        data.events.map((event) => ({
            id: event.id,
            name: event.name,
            date: event.date,
            status: event.attendance[0]?.status ?? null,
            venueName: event.venues?.name ?? null,
            venueCity: event.venues?.city ?? null,
        })),
        now
    )
    return {
        totalShows: data.events.length,
        showsAttended: past.length,
        showsGoing: data.events.filter((event) => event.attendance[0]?.status === 'going').length,
        showsInterested: data.events.filter((event) => event.attendance[0]?.status === 'interested').length,
        uniqueArtists: aggregate.uniqueArtists,
        uniqueVenues: aggregate.uniqueVenues,
        uniqueCities: aggregate.uniqueCities,
        uniqueCountries: aggregate.uniqueCountries,
        countries: aggregate.countries,
        showsByYear,
        upcomingByYear: upcoming.upcomingByYear,
        nextShow: upcoming.nextShow,
        topArtists: aggregate.topArtists,
        topCities: aggregate.topCities,
        artistDiscovery: aggregate.artistDiscovery,
        topVenues: aggregate.topVenues,
        averageRating: aggregate.averageRating,
        totalRated: aggregate.totalRated,
        rainyShows: 2,
        totalWithWeather: past.length,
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
    const data = buildDemoData(now)
    return [...data.events, ...data.catalogEvents]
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

export const DEMO_FEATURED_EVENT_IDS = ['demo-event-6', 'demo-event-34'] as const

export function getDemoFeaturedEvents(now: Date = new Date()): EventWithRelations[] {
    const { events } = buildDemoData(now)
    const byId = new Map(events.map((event) => [event.id, event]))
    return DEMO_FEATURED_EVENT_IDS
        .map((id) => byId.get(id))
        .filter((event): event is DemoEvent => Boolean(event))
}

import { notFound } from 'next/navigation'
import Link from 'next/link'
import type { Metadata } from 'next'
import { gql } from 'urql'
import { getClient } from '@/src/graphql/client'
import type { GraphQLVenueEvent, GraphQLVenueTip, GraphQLVenueWithEvents } from '@/src/core/types'
import { routes } from '@/src/core/lib/routes'
import { isPastEvent } from '@/src/core/lib/dates'
import { formatDate } from '@/src/core/lib/utils'
import { getCurrentUserId } from '@/src/core/auth/session'
import { isDemoId } from '@/src/domains/demo/data'
import { FallbackImage } from '@/src/domains/demo/FallbackImage'
import { demoPhotoSrc } from '@/src/domains/demo/photos'
import { AddVenueTipForm } from '@/src/domains/venues/components'
import { tallyZonesVisited } from '@/src/domains/venues/zones'
import { eventSubtitleArtists } from '@/src/domains/venues/event-subtitle'
import { generateMusicVenueJsonLd } from '@/src/core/seo/jsonld'
import { getAppBaseUrl } from '@/src/core/lib/app-url'

const VenueDetailQuery = gql`
  query VenueDetail($id: ID!) {
    venue(id: $id) {
      id
      name
      city
      country
      address
      events {
        id
        name
        date
        lineups { artist { name } }
        attendance { status zone }
      }
      tips {
        id
        category
        body
        createdAt
      }
    }
  }
`

const TIP_CATEGORY_LABELS: Record<string, string> = {
    estacionamiento: 'Estacionamiento',
    cola: 'Cola / entrada',
    que_llevar: 'Qué llevar',
    otro: 'Otro',
}

async function fetchVenue(id: string): Promise<GraphQLVenueWithEvents | null> {
    const { data } = await getClient().query<{ venue: GraphQLVenueWithEvents | null }>(
        VenueDetailQuery,
        { id }
    ).toPromise()
    return data?.venue ?? null
}

interface VenueDetailPageProps {
    params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: VenueDetailPageProps): Promise<Metadata> {
    const { id } = await params
    const venue = await fetchVenue(id)
    if (!venue) return { title: 'Sede no encontrada | RITUAL' }
    return {
        title: `${venue.name} | RITUAL`,
        description: `Historial de shows en ${venue.name}${venue.city ? `, ${venue.city}` : ''}.`,
        ...(isDemoId(venue.id) ? { robots: { index: false } } : {}),
    }
}

export default async function VenueDetailPage({ params }: VenueDetailPageProps) {
    const { id } = await params
    const [venue, userId] = await Promise.all([fetchVenue(id), getCurrentUserId()])

    if (!venue) notFound()

    const isDemo = isDemoId(venue.id)
    const photo = isDemo ? demoPhotoSrc(venue.id) : null
    const pastEvents = venue.events.filter((e) => isPastEvent(e.date))
    const upcomingEvents = venue.events.filter((e) => !isPastEvent(e.date))
    const nightsHere = venue.events.filter((e) => e.attendance?.[0]?.status === 'went').length
    const zoneTally = tallyZonesVisited(venue.events)
    const maxZoneCount = Math.max(...zoneTally.map((z) => z.count), 1)

    return (
        <main className="min-h-screen bg-ritual-bg text-ritual-bone">
            {!isDemo && (
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{
                        __html: JSON.stringify(generateMusicVenueJsonLd(venue, getAppBaseUrl())),
                    }}
                />
            )}
            <div className="max-w-3xl mx-auto px-6 md:px-8 py-16">
                <Link
                    href={routes.venues.list}
                    className="inline-flex items-center gap-2 font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text hover:text-ritual-gray-text transition-colors mb-10"
                >
                    ← Sedes
                </Link>

                {photo && (
                    <div className="relative mb-8 h-56 md:h-96 overflow-hidden bg-ritual-panel">
                        <div className="absolute inset-0 ritual-photo">
                            <FallbackImage src={photo} alt={venue.name} fill className="object-cover" priority sizes="(max-width: 768px) 100vw, 768px" />
                        </div>
                    </div>
                )}

                <div className="mb-10">
                    <p className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text mb-2">
                        {[venue.city, venue.country].filter(Boolean).join(' · ')}
                    </p>
                    <h1 className="font-display text-6xl md:text-8xl leading-[0.85] uppercase text-ritual-bone mb-2">
                        {venue.name}
                    </h1>
                    {nightsHere > 0 && (
                        <p className="font-label text-[11px] tracking-[0.1em] uppercase text-ritual-red-hover mt-3">
                            {nightsHere} {nightsHere === 1 ? 'noche tuya' : 'noches tuyas'} acá
                        </p>
                    )}
                    {venue.address && <p className="font-body text-sm text-ritual-gray-text mt-2">📍 {venue.address}</p>}
                </div>

                <div className="grid grid-cols-3 gap-4 mb-12">
                    {[
                        { label: 'Shows en total', value: venue.events.length },
                        { label: 'Pasados', value: pastEvents.length },
                        { label: 'Próximos', value: upcomingEvents.length },
                    ].map(({ label, value }) => (
                        <div key={label} className="border border-ritual-border bg-ritual-surface p-4 text-center">
                            <p className="font-display text-3xl text-ritual-bone tabular-nums">{value}</p>
                            <p className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text mt-1">{label}</p>
                        </div>
                    ))}
                </div>

                {/* Zonas donde estuviste — issue #28. Un plano a escala del lugar
                    necesitaría geometría real por sede que Ritual no tiene
                    (el issue lo deja como catálogo "opcional"); esto muestra lo
                    que sí hay: en qué zona estuviste cada noche, tal cual la
                    cargaste. */}
                {zoneTally.length > 0 && (
                    <section className="mb-12">
                        <h2 className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text mb-5">
                            Zonas donde estuviste
                        </h2>
                        <div className="space-y-3">
                            {zoneTally.map(({ zone, count }) => {
                                const pct = (count / maxZoneCount) * 100
                                return (
                                    <div key={zone} className="flex items-center gap-4">
                                        <span className="w-32 shrink-0 font-label text-xs text-ritual-gray-text truncate" title={zone}>
                                            {zone}
                                        </span>
                                        <div className="flex-1 h-6 bg-ritual-surface overflow-hidden">
                                            <div className="h-full bg-ritual-red transition-all" style={{ width: `${pct}%` }} />
                                        </div>
                                        <span className="w-8 font-figure text-lg text-ritual-bone tabular-nums shrink-0">{count}</span>
                                    </div>
                                )
                            })}
                        </div>
                    </section>
                )}

                {venue.events.length === 0 ? (
                    <div className="py-16 text-center">
                        <p className="font-body text-ritual-gray-text">No hay shows registrados en esta sede.</p>
                    </div>
                ) : (
                    <div className="space-y-10">
                        {upcomingEvents.length > 0 && (
                            <section>
                                <h2 className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text mb-5">Próximos</h2>
                                <EventList events={upcomingEvents} />
                            </section>
                        )}
                        {pastEvents.length > 0 && (
                            <section>
                                <h2 className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text mb-5">Tus noches acá</h2>
                                <EventList events={pastEvents} />
                            </section>
                        )}
                    </div>
                )}

                {/* Tips crowdsourced — issue #60. Lectura pública siempre; el
                    form de alta sólo si hay sesión, la escritura la bloquea RLS igual. */}
                <section className="mt-16 pt-10 border-t border-ritual-border-subtle">
                    <h2 className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text mb-5">
                        Tips de quienes ya fueron
                    </h2>
                    {venue.tips.length === 0 ? (
                        <p className="font-body text-sm text-ritual-gray-text mb-6">Todavía no hay tips para esta sede.</p>
                    ) : (
                        <ul className="divide-y divide-ritual-border-subtle mb-6">
                            {venue.tips.map((tip: GraphQLVenueTip) => (
                                <li key={tip.id} className="py-4">
                                    <span className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-red-hover">
                                        {TIP_CATEGORY_LABELS[tip.category] ?? tip.category}
                                    </span>
                                    <p className="font-body text-sm text-ritual-bone mt-1">{tip.body}</p>
                                </li>
                            ))}
                        </ul>
                    )}
                    {userId ? (
                        <AddVenueTipForm venueId={venue.id} />
                    ) : (
                        <p className="font-body text-sm text-ritual-gray-text">
                            <Link
                                href={isDemo ? routes.signup : routes.login}
                                className="text-ritual-red-hover underline underline-offset-4"
                            >
                                {isDemo ? 'Creá tu cuenta' : 'Ingresá'}
                            </Link>{' '}
                            para dejar un tip.
                        </p>
                    )}
                </section>
            </div>
        </main>
    )
}

function EventList({ events }: { events: GraphQLVenueEvent[] }) {
    return (
        <ul className="divide-y divide-ritual-border-subtle">
            {events.map((ev) => {
                const dateObj = new Date(ev.date)
                const artists = eventSubtitleArtists(ev.name, ev.lineups?.map((l) => l.artist?.name))
                return (
                    <li key={ev.id}>
                        <Link
                            href={routes.events.detail(ev.id)}
                            className="group flex items-center gap-5 py-4 transition-colors"
                        >
                            <div className="w-12 shrink-0 text-center">
                                <p className="font-label text-ritual-micro font-bold text-ritual-gray-text uppercase">
                                    {formatDate(dateObj, { month: 'short' })}
                                </p>
                                <p className="font-display text-2xl text-ritual-bone leading-none mt-0.5">
                                    {dateObj.getDate()}
                                </p>
                                <p className="font-label text-ritual-micro text-ritual-gray-text">{dateObj.getFullYear()}</p>
                            </div>

                            <div className="flex-1 min-w-0">
                                <p className="font-dense font-extrabold text-ritual-bone truncate">{ev.name || artists[0] || 'Recital'}</p>
                                {artists.length > 0 && (
                                    <p className="font-label text-xs text-ritual-gray-text mt-0.5 truncate">
                                        {artists.slice(0, 3).join(' · ')}{artists.length > 3 ? ` +${artists.length - 3}` : ''}
                                    </p>
                                )}
                            </div>

                            <span className="font-label text-ritual-micro tracking-[0.1em] uppercase text-ritual-red-hover opacity-0 group-hover:opacity-100 transition-opacity shrink-0">Ver →</span>
                        </Link>
                    </li>
                )
            })}
        </ul>
    )
}

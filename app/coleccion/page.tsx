import type { Metadata } from 'next'
import { FallbackImage } from '@/src/domains/demo/FallbackImage'
import { Poster, nameLines } from '@/src/core/components/ui/Poster'
import Link from 'next/link'
import { gql } from 'urql'
import { getClient } from '@/src/graphql/client'
import type { GraphQLArtist, GraphQLFestival, GraphQLVenue } from '@/src/core/types'
import type { Artist } from '@/src/core/types'
import { listMyEvents } from '@/src/domains/events/service'
import { aggregateEventStats } from '@/src/domains/stats/aggregate'
import { buildArtistShelves, buildCollectionTerritory, type CollectionArtist } from '@/src/domains/artists/collection-view'
import { buildCollectionDiary, diaryHeadline, parseCollectionView } from '@/src/domains/events/collection-diary'
import { CollectionDiaryHeader, CollectionDiaryGrid, CollectionDiaryList } from '@/src/domains/events/components'
import { routes } from '@/src/core/lib/routes'
import { isPastEvent } from '@/src/core/lib/dates'
import { LinkButton, EmptyState } from '@/src/core/components/ui'
import { PageShell, MobileHeroAction } from '@/src/core/components/layout'
import { getArtistImage } from '@/src/core/lib/artist-image'
import { getCurrentUserId, getViewer } from '@/src/core/auth/session'
import { isDemoAccount } from '@/src/core/auth/demo-account'
import { getDemoArtwork, isDemoId } from '@/src/domains/demo/data'
import { demoFallbackArtwork, isDemoPhotoSrc } from '@/src/domains/demo/photos'

export const metadata: Metadata = {
    title: 'Archivo | RITUAL',
    description: 'Artistas, sedes y festivales — la forma de tu historia musical.',
}

type Tab = 'artistas' | 'sedes' | 'festivales'

interface PageProps {
    searchParams: Promise<{ tab?: Tab; vista?: string }>
}

async function withImage(artist: CollectionArtist) {
    // Las bandas de muestra tienen foto local: no se le pregunta a Spotify/Deezer.
    if (isDemoId(artist.id)) return { ...artist, image: getDemoArtwork(artist.name) ?? demoFallbackArtwork(artist.id) }
    // The seeded demo account stores the sample photo URL on its artists (their ids are
    // real UUIDs, not demo- ids); using it avoids asking Spotify/Deezer for sample bands.
    if (artist.image_url && isDemoPhotoSrc(artist.image_url)) return { ...artist, image: artist.image_url }
    const { image } = await getArtistImage(artist.name)
    return { ...artist, image }
}

export default async function CollectionPage({ searchParams }: PageProps) {
    const { tab = 'artistas', vista } = await searchParams
    // Resuelto acá (no como `<CollectionDiaryView vista={vista} />` sin
    // resolver) para que el árbol devuelto no lleve ningún Server Component
    // async pendiente — mismo resultado final en Next.js, pero además
    // renderizable directo por @testing-library bajo Vitest.
    const mobileDiary = await CollectionDiaryView({ vista })
    const isGuest = (await getCurrentUserId()) === null

    return (
        <PageShell title="Archivo" description="Artistas, sedes y festivales — la forma de tu historia.">
            {/* Escritorio: 3 tabs (artistas/sedes/festivales) sin cambios de
                este WU — mobile reemplaza todo esto por el diario de shows de
                abajo. Mismo patrón hidden/md:block que buscar-mobile
                (app/buscar/page.tsx). El texto de PageShell.description queda
                intacto para las dos vistas — la spec pide que desktop no
                cambie ni un byte, y viewport-scopearlo tocaría PageShell, un
                componente compartido fuera del alcance aditivo de este
                cambio (D-9). Que en mobile ya no haya pestañas es deuda de
                copy aceptada para v1, no algo para resolver acá. */}
            <div className="hidden md:block" data-testid="coleccion-desktop">
                <div className="flex border-b border-ritual-border-subtle mb-8">
                    {([
                        ['artistas', 'Artistas'],
                        ['sedes', 'Sedes'],
                        ['festivales', 'Festivales'],
                    ] as const).map(([value, label]) => (
                        <Link
                            key={value}
                            href={`${routes.collection}?tab=${value}`}
                            aria-current={tab === value ? 'page' : undefined}
                            className={`px-5 py-3 font-label text-ritual-micro tracking-[0.16em] uppercase border-b-2 -mb-px transition-colors ${tab === value ? 'border-ritual-red text-ritual-bone' : 'border-transparent text-ritual-gray-text hover:text-ritual-gray-text'
                                }`}
                        >
                            {label}
                        </Link>
                    ))}
                </div>

                {tab === 'artistas' && <ArtistsShelvesView />}
                {tab === 'sedes' && <VenuesTab />}
                {tab === 'festivales' && <FestivalsTab />}
            </div>

            {/* Mobile: diario de shows vistos, sin tabs — reemplaza artistas/
                sedes/festivales por una sola línea de tiempo (D-9: el título
                "Archivo" de PageShell no se duplica acá). La bajada de
                PageShell sigue hablando de las tres pestañas de escritorio,
                que acá no existen — deuda de copy aceptada para v1 (D-9),
                no una pantalla nueva de texto para no tocar PageShell. */}
            <div className="md:hidden" data-testid="coleccion-mobile">
                {/* Cargar un show vive arriba de la lista, en el flujo (no flotante). */}
                {!isGuest && (
                    <Link
                        href={routes.events.new}
                        className="flex w-full items-center justify-center min-h-[48px] mb-2 bg-ritual-red text-ritual-white font-figure text-[18px] tracking-[0.08em] uppercase"
                    >
                        Cargar show
                    </Link>
                )}
                {mobileDiary}
                {/* Sin cuenta no hay dónde guardar un show: se manda a crearla. */}
                {isGuest && <MobileHeroAction label="Crear mi cuenta" href={routes.signup} />}
            </div>
        </PageShell>
    )
}

/**
 * Diario mobile de shows vistos (coleccion-mobile). `listMyEvents()` está
 * memoizado con `cache()` de React (D-7, service.ts) así que compartir esta
 * llamada con `ArtistsShelvesView` de arriba no duplica la consulta real
 * dentro de la misma request, aunque los dos árboles siempre rendericen
 * server-side (uno oculto por CSS, no condicionalmente).
 */
async function CollectionDiaryView({ vista }: { vista?: string }) {
    const myEvents = await listMyEvents()
    // Guests and the seeded demo account share the sample photos; their rows
    // carry no image of their own, so they are matched by artist name.
    const viewer = await getViewer()
    const useDemoArt = viewer.kind === 'anonymous' || isDemoAccount(viewer.user)
    const rows = buildCollectionDiary(myEvents).map((row) =>
        useDemoArt ? { ...row, image: row.image ?? getDemoArtwork(row.name) } : row
    )

    if (rows.length === 0) {
        // Sin `action`: el CTA "Cargar show" ya va arriba de la lista
        // (CollectionPage) — un segundo botón acá sería el mismo dos veces.
        return <EmptyState title="Todavía no cargaste ningún show." description="Los que ya viste también cuentan." />
    }

    const view = parseCollectionView(vista)

    return (
        <>
            <CollectionDiaryHeader headline={diaryHeadline(rows)} view={view} />
            {view === 'lista' ? <CollectionDiaryList rows={rows} /> : <CollectionDiaryGrid rows={rows} />}
        </>
    )
}

const ArtistsTabQuery = gql`
  query CollectionArtists {
    artists { id name genre imageUrl spotifyId }
    wishlistArtistIds
  }
`

/** buildArtistShelves/buildCollectionTerritory consumen la forma del dominio. */
function toDomainArtist(artist: GraphQLArtist): Artist {
    return {
        id: artist.id,
        name: artist.name,
        genre: artist.genre,
        image_url: artist.imageUrl,
        spotify_id: artist.spotifyId,
    }
}

async function ArtistsShelvesView() {
    // Issue #63: listEventsWithAttendance() barría el catálogo COMPARTIDO
    // completo (hasta MAX_EVENTS, sin paginar) para después descartar todo lo
    // que no fuera 'went' del usuario -el mismo corte silencioso que ya se
    // había arreglado en getPersonalStats/getMyEvents. listMyEvents() parte
    // de `attendance` filtrada por user_id, así que el tamaño de esta query
    // depende del historial propio, no del catálogo entero.
    const [artistsResult, wentEvents] = await Promise.all([
        getClient().query<{ artists: GraphQLArtist[]; wishlistArtistIds: string[] }>(
            ArtistsTabQuery,
            {}
        ).toPromise(),
        listMyEvents().then((events) => events.filter((e) => e.attendance?.[0]?.status === 'went')),
    ])
    if (artistsResult.error) throw artistsResult.error
    const { data } = artistsResult
    const artists = (data?.artists ?? []).map(toDomainArtist)
    const wishlistIds = data?.wishlistArtistIds ?? []

    if (artists.length === 0) {
        return (
            <EmptyState
                title="No hay artistas cargados"
                description="Agregá un artista para poder armar lineups en los recitales."
                action={{ label: '+ Nuevo artista', href: routes.artists.new }}
            />
        )
    }

    const agg = aggregateEventStats(wentEvents.map((e) => ({ lineups: e.lineups, venues: e.venues, rating: e.attendance?.[0]?.rating ?? null })))
    const shelves = buildArtistShelves(artists, agg.topArtists, new Set(wishlistIds))
    const territory = buildCollectionTerritory(artists, agg.topArtists, agg.topVenues)

    const [core, returned, once, gaps] = await Promise.all([
        Promise.all(shelves.core.map(withImage)),
        Promise.all(shelves.returned.map(withImage)),
        Promise.all(shelves.once.map(withImage)),
        Promise.all(shelves.gaps.map(withImage)),
    ])

    return (
        <div className="space-y-12">
            <LinkButton href={routes.artists.new} variant="secondary" className="px-4 py-2 w-fit">
                + Nuevo artista
            </LinkButton>

            {territory.uniqueArtistsSeen > 0 && (
                <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <TerritoryBox label="Artistas vistos" value={territory.uniqueArtistsSeen} />
                    <TerritoryBox label="Repetidos" value={`${territory.repeatedArtists} de ${territory.uniqueArtistsSeen}`} />
                    {territory.homeVenue && <TerritoryBox label="Tu sede casa" value={territory.homeVenue.name} />}
                    {territory.topGenres[0] && <TerritoryBox label="Tu género" value={territory.topGenres[0].genre} />}
                </section>
            )}

            <ArtistShelf title="Tu núcleo duro" artists={core} />
            <ArtistShelf title="Volviste a verlas" artists={returned} />
            <ArtistShelf title="Las viste una vez" artists={once} />
            <ArtistShelf title="Los huecos — en tu wishlist" artists={gaps} />

            {shelves.catalog.length > 0 && (
                <section>
                    <h2 className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text mb-4">Resto del catálogo</h2>
                    <ul className="flex flex-wrap gap-2">
                        {shelves.catalog.map((a) => (
                            <li key={a.id}>
                                <Link href={routes.artists.detail(a.id)} className="font-label text-xs text-ritual-gray-text hover:text-ritual-gray-text border border-ritual-border px-3 py-1.5 block">
                                    {a.name}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </div>
    )
}

function TerritoryBox({ label, value }: { label: string; value: string | number }) {
    return (
        <div className="border border-ritual-border bg-ritual-surface p-4 text-center">
            <p className="font-display text-2xl text-ritual-bone truncate">{value}</p>
            <p className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text mt-1">{label}</p>
        </div>
    )
}

function ArtistShelf({ title, artists }: { title: string; artists: Array<CollectionArtist & { image: string | null }> }) {
    if (artists.length === 0) return null
    return (
        <section>
            <h2 className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text mb-4">{title}</h2>
            <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {artists.map((artist) => (
                    <li key={artist.id}>
                        <Link
                            href={routes.artists.detail(artist.id)}
                            className="group relative block overflow-hidden border border-ritual-border bg-ritual-surface hover:border-ritual-border-2 transition-colors"
                        >
                            <div className="relative aspect-square w-full overflow-hidden bg-ritual-panel">
                                <Poster lines={nameLines(artist.name)} seed={artist.name} />
                                {artist.image ? (
                                    <div className="absolute inset-0 ritual-photo">
                                        <FallbackImage src={artist.image} alt={artist.name} fill className="object-cover transition-transform duration-500 group-hover:scale-105" sizes="(max-width: 640px) 50vw, 25vw" />
                                    </div>
                                ) : null}
                                {artist.image && (
                                    <div className="absolute inset-0 bg-gradient-to-t from-ritual-bg/90 via-transparent to-transparent" />
                                )}
                                {artist.timesSeen > 0 && (
                                    <span className="absolute top-2 right-2 font-figure text-lg text-ritual-red-hover bg-ritual-bg/70 px-1.5">{artist.timesSeen}×</span>
                                )}
                            </div>
                            <p className="font-dense font-extrabold text-sm text-ritual-bone truncate p-3">{artist.name}</p>
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    )
}

const VenuesTabQuery = gql`
  query CollectionVenues {
    venues { id name city country address }
  }
`

async function VenuesTab() {
    const { data, error } = await getClient().query<{ venues: GraphQLVenue[] }>(VenuesTabQuery, {}).toPromise()
    if (error) throw error
    const venues = data?.venues ?? []

    if (venues.length === 0) {
        return (
            <EmptyState
                title="No hay sedes cargadas"
                description="Agregá una sede para poder crear recitales."
                action={{ label: '+ Nueva sede', href: routes.venues.new }}
            />
        )
    }

    return (
        <div className="space-y-6">
            <LinkButton href={routes.venues.new} variant="secondary" className="px-4 py-2 w-fit">
                + Nueva sede
            </LinkButton>
            <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {venues.map((v) => (
                    <li key={v.id}>
                        <Link
                            href={routes.venues.detail(v.id)}
                            className="group flex flex-col gap-1 border border-ritual-border bg-ritual-surface p-5 hover:border-ritual-border-2 transition-colors"
                        >
                            <p className="font-subtitle font-black uppercase text-ritual-bone">{v.name}</p>
                            {(v.city || v.country) && (
                                <p className="font-label text-xs text-ritual-gray-text">{[v.city, v.country].filter(Boolean).join(', ')}</p>
                            )}
                            {v.address && <p className="font-body text-xs text-ritual-gray-text mt-0.5">{v.address}</p>}
                        </Link>
                    </li>
                ))}
            </ul>
        </div>
    )
}

const FESTIVAL_STATUS_LABEL: Record<string, string> = {
    interested: 'Me interesa',
    going: 'Voy',
    went: 'Fui ✓',
}

const FestivalsTabQuery = gql`
  query CollectionFestivals {
    festivals {
      id
      name
      edition
      startDate
      city
      country
      festivalAttendance { status }
    }
  }
`

type CollectionFestival = Pick<GraphQLFestival, 'id' | 'name' | 'edition' | 'city' | 'country'> & {
    startDate: string
    festivalAttendance: Array<{ status: string }>
}

async function FestivalsTab() {
    const { data, error } = await getClient().query<{ festivals: CollectionFestival[] }>(
        FestivalsTabQuery,
        {}
    ).toPromise()
    if (error) throw error
    const festivals = data?.festivals ?? []
    const upcoming = festivals.filter((f) => !isPastEvent(f.startDate))
    const past = festivals.filter((f) => isPastEvent(f.startDate))

    if (festivals.length === 0) {
        return (
            <EmptyState
                title="Todavía no hay festivales"
                description="Registrá los festivales a los que fuiste o que querés ir."
                action={{ label: '+ Agregar festival', href: routes.festivals.new }}
            />
        )
    }

    return (
        <div className="space-y-8">
            <LinkButton href={routes.festivals.new} variant="secondary" className="px-4 py-2 w-fit">
                + Nuevo festival
            </LinkButton>
            {upcoming.length > 0 && <FestivalList title="Próximos" festivals={upcoming} />}
            {past.length > 0 && <FestivalList title="Historial" festivals={past} />}
        </div>
    )
}

function FestivalList({ title, festivals }: { title: string; festivals: CollectionFestival[] }) {
    return (
        <section>
            <h2 className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text mb-4">{title}</h2>
            <ul className="divide-y divide-ritual-border-subtle">
                {festivals.map((festival) => {
                    const status = festival.festivalAttendance?.[0]?.status
                    return (
                        <li key={festival.id}>
                            <Link href={routes.festivals.detail(festival.id)} className="group flex items-center gap-5 py-4">
                                <div className="flex-1 min-w-0">
                                    <p className="font-subtitle font-black uppercase text-ritual-bone truncate">
                                        {festival.name} {festival.edition && <span className="text-ritual-red-hover">{festival.edition}</span>}
                                    </p>
                                    <p className="font-label text-xs text-ritual-gray-text mt-0.5">{[festival.city, festival.country].filter(Boolean).join(', ')}</p>
                                </div>
                                {status && FESTIVAL_STATUS_LABEL[status] && (
                                    <span className="font-label text-ritual-micro uppercase tracking-[0.1em] text-ritual-red-hover border border-ritual-red/40 px-2 py-0.5 shrink-0">
                                        {FESTIVAL_STATUS_LABEL[status]}
                                    </span>
                                )}
                                <span className="font-label text-ritual-micro tracking-[0.1em] uppercase text-ritual-gray-text opacity-0 group-hover:opacity-100 transition-opacity shrink-0">Ver →</span>
                            </Link>
                        </li>
                    )
                })}
            </ul>
        </section>
    )
}

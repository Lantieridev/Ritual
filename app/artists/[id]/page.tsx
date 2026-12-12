import { notFound } from 'next/navigation'
import Link from 'next/link'
import { FallbackImage } from '@/src/domains/demo/FallbackImage'
import type { Metadata } from 'next'
import { gql } from 'urql'
import { getClient } from '@/src/graphql/client'
import type { GraphQLArtistWithEvents } from '@/src/core/types'
import type { ArtistWithEvents } from '@/src/domains/artists/service'
import { routes } from '@/src/core/lib/routes'
import { getCurrentUserId } from '@/src/core/auth/session'
import { searchSpotifyArtist, isSpotifyConfigured } from '@/src/core/lib/spotify'
import { getLastFmArtistInfo, isLastFmConfigured } from '@/src/core/lib/lastfm'
import { isTicketmasterConfigured, searchTicketmasterEvents } from '@/src/core/lib/ticketmaster'
import { getDemoArtwork, isDemoId } from '@/src/domains/demo/data'
import { Poster, initialLines } from '@/src/core/components/ui/Poster'
import { PhotoCredit } from '@/src/core/components/ui/PhotoCredit'
import { pickHeroPicture } from '@/src/domains/events/hero-picture'
import { getArtistImage } from '@/src/core/lib/artist-image'
import { WishlistButton } from '@/src/domains/artists/components/WishlistButton'
import { ArtistProfile } from '@/src/domains/artists/components/ArtistProfile'
import { buildArtistEnrichment } from '@/src/domains/artists/enrichment'
import { generateMusicGroupJsonLd } from '@/src/core/seo/jsonld'
import { getAppBaseUrl } from '@/src/core/lib/app-url'
import { getAttendanceForEventsBatch } from '@/src/domains/events/service'

const ArtistDetailQuery = gql`
  query ArtistDetail($id: ID!) {
    artist(id: $id) {
      id
      name
      genre
      imageUrl
      imageCredit
      imageLicense
      imageSourceUrl
      spotifyId
      events {
        id
        name
        date
        venue { name city }
        photos { storagePath caption }
        attendance { status rating review }
      }
    }
    wishlistArtistIds
  }
`

/**
 * El enrichment y ArtistProfile consumen la forma snake_case del dominio,
 * así que la respuesta de GraphQL se traduce acá en el borde en vez de
 * reescribir esos módulos (y sus tests) para el rename de campos.
 */
function toDomainArtist(artist: GraphQLArtistWithEvents): ArtistWithEvents {
    return {
        id: artist.id,
        name: artist.name,
        genre: artist.genre,
        image_url: artist.imageUrl,
        image_credit: artist.imageCredit,
        image_license: artist.imageLicense,
        image_source_url: artist.imageSourceUrl,
        spotify_id: artist.spotifyId,
        events: artist.events.map((event) => ({
            id: event.id,
            name: event.name,
            date: event.date,
            venues: event.venue,
            event_photos: event.photos.map((photo) => ({
                storage_path: photo.storagePath,
                caption: photo.caption,
            })),
            attendance: event.attendance,
        })),
    }
}

interface ArtistDetailPageProps {
    params: Promise<{ id: string }>
}

async function fetchArtistDetail(id: string) {
    const { data } = await getClient().query<{
        artist: GraphQLArtistWithEvents | null
        wishlistArtistIds: string[]
    }>(ArtistDetailQuery, { id }).toPromise()
    return {
        artist: data?.artist ? toDomainArtist(data.artist) : null,
        wishlistIds: data?.wishlistArtistIds ?? [],
    }
}

export async function generateMetadata({ params }: ArtistDetailPageProps): Promise<Metadata> {
    const { id } = await params
    const { artist } = await fetchArtistDetail(id)
    if (!artist) return { title: 'Artista no encontrado | RITUAL' }
    return {
        title: `${artist.name} | RITUAL`,
        description: `Historial de shows de ${artist.name} en RITUAL.`,
        ...(isDemoId(artist.id) ? { robots: { index: false } } : {}),
    }
}

export default async function ArtistDetailPage({ params }: ArtistDetailPageProps) {
    const { id } = await params
    const { artist, wishlistIds } = await fetchArtistDetail(id)

    if (!artist) notFound()

    // En demo no consultamos servicios externos: la ficha debe verse igual
    // con el backend caído y sin depender de API keys.
    const isDemo = isDemoId(artist.id)
    let spotifyArtist: Awaited<ReturnType<typeof searchSpotifyArtist>>['artist'] = null
    let lastfmArtist: Awaited<ReturnType<typeof getLastFmArtistInfo>>['artist'] = null
    let upcomingEvents: Awaited<ReturnType<typeof searchTicketmasterEvents>>['events'] = []

    if (!isDemo) {
        const [spotifyResult, lastfmResult, tmEventsResult] = await Promise.allSettled([
            isSpotifyConfigured() ? searchSpotifyArtist(artist.name) : Promise.resolve({ artist: null }),
            isLastFmConfigured() ? getLastFmArtistInfo(artist.name) : Promise.resolve({ artist: null }),
            isTicketmasterConfigured()
                ? searchTicketmasterEvents({ keyword: artist.name })
                : Promise.resolve({ events: [] }),
        ])

        spotifyArtist = spotifyResult.status === 'fulfilled' ? spotifyResult.value.artist : null
        lastfmArtist = lastfmResult.status === 'fulfilled' ? lastfmResult.value.artist : null
        upcomingEvents = tmEventsResult.status === 'fulfilled' ? tmEventsResult.value.events.slice(0, 5) : []
    }

    const inWishlist = wishlistIds.includes(artist.id)
    const canAddShows = (await getCurrentUserId()) !== null

    const {
        heroImage: externalHeroImage,
        tags,
        similarArtists,
        bio,
        listeners,
        spotifyFollowers,
        spotifyUrl,
        internalPast,
        internalUpcoming,
        timesSeen,
        averageRating,
        bestNight,
    } = buildArtistEnrichment(artist, spotifyArtist, lastfmArtist)
    const userId = await getCurrentUserId()
    const upcomingAttendance = userId
        ? await getAttendanceForEventsBatch(internalUpcoming.map((event) => event.id), userId)
        : internalUpcoming.map(() => null)
    const upcomingStatuses = Object.fromEntries(internalUpcoming.map((event, index) => [event.id, upcomingAttendance[index]?.status ?? null]))
    // Without a Spotify or stored picture, ask the other catalogue and credit it.
    const catalog = !isDemo && !externalHeroImage ? await getArtistImage(artist.name) : null
    const heroImage = isDemo ? getDemoArtwork(artist.name) : (externalHeroImage ?? catalog?.image)
    const heroCredit = artist.image_credit
        ? {
            label: artist.image_credit,
            href: artist.image_source_url ?? null,
            license: artist.image_license ?? null,
        }
        : catalog
            ? pickHeroPicture([], null, catalog).credit
            : spotifyArtist && spotifyUrl && heroImage?.startsWith('https://i.scdn.co/')
                ? { label: 'Spotify', href: spotifyUrl }
                : null

    return (
        <main className="min-h-screen bg-ritual-bg text-ritual-bone">
            {!isDemo && (
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{
                        __html: JSON.stringify(generateMusicGroupJsonLd(artist, getAppBaseUrl())),
                    }}
                />
            )}
            {/* Hero */}
            <div className="relative h-80 md:h-[30rem] w-full overflow-hidden bg-ritual-panel">
                <Poster lines={initialLines(artist.name)} seed={artist.name} backdrop />
                {heroImage ? (
                    <div className="absolute inset-0 ritual-photo">
                        <FallbackImage src={heroImage} alt={artist.name} fill className={isDemo ? 'object-cover object-center' : 'object-cover object-top'} priority sizes="100vw" />
                    </div>
                ) : null}
                <div className="absolute inset-0 bg-gradient-to-t from-ritual-bg via-ritual-bg/60 to-transparent" />

                <div className="absolute top-0 left-0 right-0 p-6 z-10">
                    <Link
                        href={routes.artists.list}
                        className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-light-3 hover:text-ritual-bone transition-colors bg-ritual-bg/40 backdrop-blur-sm px-3 py-1.5"
                    >
                        ← Artistas
                    </Link>
                </div>

                <PhotoCredit credit={heroCredit} className="absolute right-3 bottom-3 z-20" />

                <div className="absolute bottom-0 left-0 right-0 p-6 md:p-10 z-10">
                    <h1 className="font-display text-5xl md:text-8xl leading-[0.85] uppercase text-ritual-bone">
                        {artist.name}
                    </h1>
                    <div className="flex flex-wrap items-center gap-4 mt-3">
                        {timesSeen > 0 && (
                            <span className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-red-hover">
                                {timesSeen} {timesSeen === 1 ? 'vez' : 'veces'}{averageRating != null && ` · ${averageRating.toFixed(1)} promedio`}
                            </span>
                        )}
                        {tags.slice(0, 3).map((tag) => (
                            <span key={tag} className="font-label text-ritual-micro uppercase tracking-[0.1em] text-ritual-gray-light-2 border border-ritual-border-2 px-2.5 py-0.5">
                                {tag}
                            </span>
                        ))}
                    </div>
                </div>
            </div>

            {/* Contenido */}
            <div className="max-w-4xl mx-auto px-6 md:px-8 py-10 space-y-8">
                <div className="flex items-center justify-between">
                    {canAddShows ? (
                        <WishlistButton artistId={artist.id} initialInWishlist={inWishlist} />
                    ) : (
                        // Sin cuenta no hay a quién seguir: el botón normal lleva a crearla.
                        <Link
                            href={routes.signup}
                            className="inline-flex items-center gap-2.5 rounded-xl border border-white/15 bg-white/[0.06] px-5 py-2.5 text-sm font-semibold text-zinc-300 transition-all hover:border-white/30 hover:bg-white/10 hover:text-white"
                        >
                            <span className="text-base" aria-hidden="true">☆</span>
                            Seguir
                        </Link>
                    )}

                    {spotifyUrl && (
                        <a
                            href={spotifyUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-label text-ritual-micro tracking-[0.1em] uppercase text-ritual-gray-text hover:text-ritual-gray-text transition-colors"
                        >
                            Abrir en Spotify →
                        </a>
                    )}
                </div>

                <ArtistProfile
                    artist={artist}
                    bio={bio}
                    similarArtists={similarArtists}
                    upcomingEvents={upcomingEvents}
                    internalUpcoming={internalUpcoming}
                    upcomingStatuses={upcomingStatuses}
                    canMarkAttendance={userId !== null}
                    internalPast={internalPast}
                    timesSeen={timesSeen}
                    canAddShows={canAddShows}
                    averageRating={averageRating}
                    bestNight={bestNight}
                    stats={{ listeners, spotifyFollowers }}
                />
            </div>
        </main>
    )
}

import * as React from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { generateWebApplicationJsonLd } from '@/src/core/seo/jsonld'
import { getAppBaseUrl } from '@/src/core/lib/app-url'
import { getLocale } from '@/src/core/i18n/server'
import { GuestValueProp } from '@/src/domains/events/components/GuestValueProp'
import { listMyEvents, listUpcomingEvents } from '@/src/domains/events/service'
import { getGuestCommunityHighlights } from '@/src/domains/events/community-highlights'
import { listActiveFeaturedEvents } from '@/src/domains/events/featured-events'
import type { EventWithAttendance } from '@/src/domains/events/service'
import { buildHomeFeed, buildHomeHeroState, guestHasSuggestions, heroEventOf, pickRecentSeen, resolveInitialOpen } from '@/src/domains/events/home-view'
import { HomeHero } from '@/src/domains/events/components/HomeHero'
import { OnThisDayStrip } from '@/src/domains/events/components/OnThisDayStrip'
import { pickOnThisDay } from '@/src/domains/events/on-this-day'
import { getHeroVenueDetails } from '@/src/domains/events/hero-details'
import { gql } from 'urql'
import { getClient } from '@/src/graphql/client'
import type { GraphQLArtist, GraphQLFestival } from '@/src/core/types'
import { routes } from '@/src/core/lib/routes'
import { formatDate } from '@/src/core/lib/utils'
import { isPastEvent } from '@/src/core/lib/dates'
import { StarRating } from '@/src/core/components/ui'
import { Container } from '@/src/core/components/layout'
import { getArtistImage } from '@/src/core/lib/artist-image'
import { findProfile } from '@/src/domains/auth/service'
import { getCurrentUserId } from '@/src/core/auth/session'
import { isDemoAccount } from '@/src/core/auth/demo-flag'
import { createClient } from '@/src/core/lib/supabase/server'
import { getServerDictionary } from '@/src/core/i18n/server'
import { getOnboardingState } from '@/src/domains/onboarding/service'
import { HomeOnboardingClient } from '@/src/domains/onboarding/components/HomeOnboardingClient'
import { searchApprovedDiscoveries } from '@/src/domains/search/service'

export async function HomeOnboardingSection({ userId }: { userId: string }) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const isDemo = isDemoAccount(user)
  if (isDemo) return null
  const [onboardingState, { dict }] = await Promise.all([
    getOnboardingState(supabase, userId, isDemo).catch(() => null),
    getServerDictionary(),
  ])
  if (!onboardingState) return null
  return (
    <div className="mx-auto max-w-5xl px-4 pt-4">
      <HomeOnboardingClient
        initialState={onboardingState}
        isDemo={isDemo}
        onboardingCopy={dict.onboarding}
        checklistCopy={dict.onboarding.checklist}
      />
    </div>
  )
}
import { getHomeSuggestions, getFirstTimeSeeds } from '@/src/domains/recommendations/service'
import { getDemoArtwork, getDemoFeaturedEvents } from '@/src/domains/demo/data'
import { formatReason } from '@/src/domains/recommendations/reasons'
import { SuggestionsStrip, SuggestionsStripSkeleton } from '@/src/domains/recommendations/components/SuggestionsStrip'

export const metadata: Metadata = {
  title: 'RITUAL — Tu historial de recitales',
  description: 'Registrá, recordá y revivé cada show que fuiste. Tu archivo musical personal.',
}

const HomePageQuery = gql`
  query HomePage {
    wishlistArtists { id name }
    festivals {
      id
      name
      edition
      startDate
      endDate
      city
      country
      festivalAttendance { status }
    }
  }
`

type HomeFestival = Pick<GraphQLFestival, 'id' | 'name' | 'edition' | 'city' | 'country'> & {
  startDate: string
  endDate: string | null
  festivalAttendance: Array<{ status: string }>
}

/**
 * buildHomeHeroState y el JSX de abajo consumen la forma snake_case del
 * dominio, así que la respuesta de GraphQL se traduce acá en el borde en vez
 * de reescribir home-view (y sus tests) para el rename de campos.
 */
function toHeroFestival(festival: HomeFestival) {
  return {
    id: festival.id,
    name: festival.name,
    edition: festival.edition,
    city: festival.city,
    country: festival.country,
    start_date: festival.startDate,
    end_date: festival.endDate,
    festival_attendance: festival.festivalAttendance,
  }
}

/**
 * La franja de sugerencias del home (issue #81) — reemplaza "Cerca tuyo" y
 * "En tu ciudad" por un único `getHomeSuggestions`, que ya cruza catálogo +
 * Ticketmaster contra el gusto y la ubicación de quien mira. Vive en su
 * propio Suspense (JD-006): nunca bloquea el resto de Home. `heading` le
 * llega a `getHomeSuggestions` sin `city` (esa parte no la conoce el
 * dominio de recomendaciones); acá se completa con `profile.location` antes
 * de pasarla a `SuggestionsStrip`, que es quien arma el título/nota finales
 * vía `stripHeading()`.
 */
async function SuggestionsSection({
  userId,
  wishlistArtists,
  allEvents,
  city,
  now,
}: {
  userId: string | null
  wishlistArtists: Array<Pick<GraphQLArtist, 'id' | 'name'>>
  allEvents: EventWithAttendance[]
  city: string | null
  now: Date
}) {
  const { heading, candidates } = await getHomeSuggestions(userId, wishlistArtists, allEvents, now)
  if (candidates.length === 0) return null

  return (
    <SuggestionsStrip
      heading={{ ...heading, city }}
      candidates={candidates.map((candidate) => ({
        key: candidate.key,
        href: candidate.href,
        headliner: candidate.headliner,
        venueName: candidate.venueName,
        startsAt: candidate.startsAt,
        reason: formatReason(candidate.reason, candidate.distanceKm),
        image: candidate.image,
      }))}
    />
  )
}

interface HomePageProps {
  /** `?entrada=hoy` — deep link de la banda de "Tu entrada de hoy" de vuelta a Home (issue #82). */
  searchParams?: Promise<{ entrada?: string | string[] }>
}

export default async function HomePage({ searchParams }: HomePageProps = {}) {
  const params = searchParams ? await searchParams : {}
  const userId = await getCurrentUserId()
  const [allEvents, homeResult, catalogUpcoming, communityHighlights, profile, featuredEvents, discoveries] = await Promise.all([
    userId ? listMyEvents() : Promise.resolve([]),
    getClient().query<{
      wishlistArtists: Array<Pick<GraphQLArtist, 'id' | 'name'>>
      festivals: HomeFestival[]
    }>(HomePageQuery, {}).toPromise(),
    userId ? Promise.resolve([]) : listUpcomingEvents(),
    userId ? Promise.resolve(null) : getGuestCommunityHighlights(),
    userId ? findProfile(userId) : Promise.resolve(null),
    userId ? Promise.resolve([]) : listActiveFeaturedEvents(),
    userId ? Promise.resolve([]) : searchApprovedDiscoveries(6),
  ])
  if (homeResult.error) throw homeResult.error
  const data = homeResult.data
  // getCurrentUserId() ya va cacheado por request (ver session.ts) — layout.tsx
  // y listMyEvents() ya pagan este costo, así que este llamado no suma una
  // validación de JWT nueva.
  const festivals = (data?.festivals ?? []).map(toHeroFestival)
  const now = new Date()

  const { nextShow, byYear, years } = buildHomeFeed(allEvents, 'went', now)
  const baseSliderEvents = featuredEvents.length > 0 ? featuredEvents : getDemoFeaturedEvents(now)
  const featuredIds = new Set(baseSliderEvents.map((e) => e.id))
  const sliderEvents = [
    ...baseSliderEvents,
    ...catalogUpcoming.filter((e) => !featuredIds.has(e.id)),
  ]
  const heroState = buildHomeHeroState(nextShow, festivals, now, {
    myEvents: allEvents,
    signedIn: Boolean(userId),
    catalogUpcoming,
  })

  // La foto de fondo sale del show que protagoniza el estado (el próximo, el
  // de anoche, la efeméride o el del catálogo); primera vez no lleva foto.
  const heroEvent = heroEventOf(heroState)
  const heroHeadliner = heroEvent?.lineups?.[0]?.artists.name ?? heroEvent?.name ?? null

  // No se condiciona a que Spotify esté configurado: getArtistImage prueba
  // Spotify y cae en Deezer, que no pide credenciales. Antes, sin las dos
  // variables de Spotify el hero se quedaba sin fondo — que es el caso por
  // defecto de cualquier instalación recién clonada.
  // Sample shows use local artwork instead of asking a third party about made-up bands.
  const heroImagePromise = heroHeadliner && userId !== null
    ? getArtistImage(heroHeadliner).then(({ image }) => image)
    : Promise.resolve(getDemoArtwork(heroHeadliner))

  // Dirección y clima del show que protagoniza el hero mobile de Hoy — sólo
  // aplica a show-today/normal (el resto de los estados no tiene un show por
  // delante que mostrar). Nunca se espera acá: HomeHero la resuelve en su
  // propio Suspense (issue #82/#8, R1-008), así el resto del hero no queda
  // atado a que Open-Meteo responda.
  const heroDetails =
    heroState.kind === 'show-today'
      ? getHeroVenueDetails(heroState.event)
      : heroState.kind === 'normal'
        ? getHeroVenueDetails(heroState.nextShow)
        : null

  // "Lo último que viste" del hero mobile (issue #82) — sólo los shows
  // propios que el usuario ya vio, sin importar si tienen puntaje.
  const recentSeen = pickRecentSeen(allEvents, now)
  // Abre el talón de esta noche al llegar desde la banda (?entrada=hoy),
  // sólo cuando el estado sigue siendo show-today (R1-007).
  const initialOpen = resolveInitialOpen(params.entrada, heroState)

  const upcomingFestivals = festivals
    .filter((f) => !isPastEvent(f.end_date ?? f.start_date, now))
    .filter((f) => !(heroState.kind === 'festival' && f.id === heroState.festival.id))
    .slice(0, 4)

  const hasArchive = byYear && years.length > 0
  const archiveCount = allEvents.filter((e) => e.attendance?.[0]?.status === 'went').length

  // Primera vez no lleva franja de sugerencias (mock hoyVacio): no hay nada
  // propio todavía sobre lo cual afinar, y la seguridad de la semilla fija
  // vive aparte, en FirstTimeHero. Sin sesión la consume el propio GuestHero
  // (JD-006, ver más abajo); el resto de los estados la renderiza la página
  // como sección aparte, justo después del hero.
  // Un visitante sin sesión sólo tiene shows de muestra, que ya están en su
  // archivo de muestra: la franja saldría vacía, así que ni se monta.
  const hasSuggestions = userId !== null || guestHasSuggestions(catalogUpcoming, allEvents)
  const suggestionsElement =
    heroState.kind === 'first-time' || !hasSuggestions ? null : (
      <React.Suspense fallback={<SuggestionsStripSkeleton />}>
        <SuggestionsSection
          userId={userId}
          wishlistArtists={data?.wishlistArtists ?? []}
          allEvents={allEvents}
          city={profile?.location ?? null}
          now={now}
        />
      </React.Suspense>
    )
  const isGuest = heroState.kind === 'guest'

  // Sólo primera vez lleva la escalera de semillas (issue #81) — el resto de
  // los estados ya tiene un show propio del cual partir. `userId` siempre es
  // no-nulo acá (primera vez implica sesión iniciada), el chequeo es sólo
  // para que TypeScript lo sepa. Nunca se espera: HomeHero la resuelve en su
  // propio Suspense, igual que `seeds`/`details` (R1-008).
  const seedsPromise = heroState.kind === 'first-time' && userId ? getFirstTimeSeeds(userId) : undefined
  const locale = await getLocale()

  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(generateWebApplicationJsonLd(getAppBaseUrl(), locale)),
        }}
      />
      {userId && (
        <React.Suspense fallback={null}>
          <HomeOnboardingSection userId={userId} />
        </React.Suspense>
      )}
      <React.Suspense
        fallback={
          // El talón de acá abajo sólo dura hasta que resuelva
          // `heroImagePromise` — un esqueleto en vez de `suggestionsElement`
          // evita ejecutar `getHomeSuggestions` dos veces (una acá, otra en
          // el hero real de abajo), que sería una ida doble a Supabase y a
          // Ticketmaster en cada carga sin sesión.
          <HomeHero
            state={heroState}
            backgroundImage={null}
            suggestions={isGuest && hasSuggestions ? <SuggestionsStripSkeleton /> : undefined}
            seeds={seedsPromise}
            {...(isGuest && sliderEvents.length > 0 ? { featuredEvents: sliderEvents } : {})}
          />
        }
      >
        <HomeHero
          state={heroState}
          backgroundImage={heroImagePromise}
          details={heroDetails}
          recentSeen={recentSeen}
          initialOpen={initialOpen}
          suggestions={isGuest ? suggestionsElement : undefined}
          seeds={seedsPromise}
          {...(isGuest && sliderEvents.length > 0 ? { featuredEvents: sliderEvents } : {})}
        />
      </React.Suspense>

      {isGuest && <GuestValueProp locale={locale === 'en' ? 'en' : 'es'} demoLogin={Boolean(process.env.DEMO_EMAIL && process.env.DEMO_PASSWORD)} />}
      {!isGuest && heroState.kind !== 'past-only' && heroState.kind !== 'first-time' && (
        <div className="px-5 md:px-10 py-4 bg-ritual-panel border-t border-dashed border-ritual-border-subtle">
          <Link
            href={routes.events.new}
            className="inline-flex items-center justify-center min-h-[48px] w-full md:w-auto px-6 bg-ritual-red text-ritual-white font-figure text-[18px] tracking-[0.08em] uppercase"
          >
            Cargar show
          </Link>
        </div>
      )}

      {!isGuest && <OnThisDayStrip items={pickOnThisDay(allEvents, now)} />}

      {!isGuest && suggestionsElement}

      {upcomingFestivals.length > 0 && (
        <section className="snap-start py-12 md:py-28 bg-ritual-panel">
          <Container>
          <p className="font-label text-ritual-micro tracking-[0.32em] text-ritual-red-hover uppercase">Se vienen · festivales</p>
          <h2 className="font-display text-[7vh] leading-[0.9] uppercase text-ritual-bone mt-2 mb-10">
            Las romerías<br />del año
          </h2>
          <ul className="divide-y divide-ritual-border-subtle">
            {upcomingFestivals.map((f) => {
              const days = Math.max(0, Math.ceil((new Date(f.start_date).getTime() - now.getTime()) / 86400000))
              return (
                <li key={f.id}>
                  <Link
                    href={routes.festivals.detail(f.id)}
                    className="group flex items-center gap-4 md:gap-6 py-5 md:py-6"
                  >
                    <div className="w-11 md:w-16 shrink-0">
                      <p className="font-figure text-2xl text-ritual-red-hover leading-none">{days}d</p>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-display text-3xl uppercase text-ritual-bone md:truncate">
                        {f.name} {f.edition && <span className="text-ritual-red-hover">{f.edition}</span>}
                      </p>
                      <p className="font-label text-ritual-micro text-ritual-gray-text mt-1">
                        {[f.city, f.country].filter(Boolean).join(', ')}
                      </p>
                    </div>
                    <span className="font-label text-ritual-micro tracking-[0.16em] text-ritual-red-hover uppercase opacity-0 group-hover:opacity-100 transition-opacity">
                      Ver →
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
          </Container>
        </section>
      )}

      {isGuest && catalogUpcoming.length > 0 && (
        <section className="snap-start py-12 md:py-20 bg-ritual-bg">
          <Container>
            <p className="font-label text-ritual-micro tracking-[0.32em] text-ritual-red-hover uppercase">Próximos shows</p>
            <h2 className="font-display text-5xl uppercase text-ritual-bone mt-2 mb-8">
              Lo que se viene
            </h2>
            <ul className="divide-y divide-ritual-border-subtle">
              {catalogUpcoming.slice(0, 6).map((ev) => {
                const headliner = ev.lineups?.[0]?.artists.name ?? ev.name ?? 'Recital'
                const venue = [ev.venues?.name, ev.venues?.city].filter(Boolean).join(' · ')
                return (
                  <li key={ev.id}>
                    <Link href={routes.events.detail(ev.id)} className="group flex items-center gap-4 py-4">
                      <div className="min-w-0 flex-1">
                        <p className="font-dense font-extrabold text-ritual-bone line-clamp-2 md:truncate">
                          {headliner}
                        </p>
                        <p className="font-label text-ritual-micro text-ritual-gray-text mt-0.5 truncate">
                          {[ev.date.slice(0, 10), venue].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                      <span className="font-label text-ritual-micro tracking-[0.16em] text-ritual-red-hover uppercase opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                        Ver →
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </Container>
        </section>
      )}
      {isGuest && discoveries.length > 0 && (
        <section className="mx-auto max-w-5xl px-4 py-8" aria-labelledby="discovered-events-title">
          <h2 id="discovered-events-title" className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text mb-3">Shows recién anunciados</h2>
          <ul className="divide-y divide-ritual-border-subtle">
            {discoveries.map((ev) => (
              <li key={ev.id} className="flex items-center justify-between gap-4 py-3">
                <span>
                  <span className="block font-dense font-extrabold text-ritual-bone">{ev.artist_name}</span>
                  <span className="block font-label text-xs text-ritual-gray-text">{[ev.venue_name, ev.city].filter(Boolean).join(', ')}</span>
                </span>
                <span className="flex items-center gap-3">
                  <span className="font-label text-xs text-ritual-gray-text">{formatDate(ev.starts_at, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                  {ev.ticket_url && <a href={ev.ticket_url} target="_blank" rel="noreferrer" className="font-label text-xs text-ritual-red">Entradas</a>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {isGuest && communityHighlights && (communityHighlights.most_attended_event || communityHighlights.most_followed_artists.length > 0 || communityHighlights.shows_this_week > 0) && (
        <section className="snap-start py-12 md:py-20 bg-ritual-panel">
          <Container>
            <p className="font-label text-ritual-micro tracking-[0.32em] text-ritual-red-hover uppercase">Comunidad Ritual</p>
            <h2 className="font-display text-4xl md:text-5xl uppercase text-ritual-bone mt-2 mb-8">
              En la escena
            </h2>
            <div className="grid gap-6 md:grid-cols-3">
              {communityHighlights.shows_this_week > 0 && (
                <div className="border border-ritual-border-subtle p-5">
                  <p className="font-label text-ritual-micro tracking-[0.16em] text-ritual-gray-text uppercase">Esta semana</p>
                  <p className="font-figure text-4xl text-ritual-bone mt-2">{communityHighlights.shows_this_week}</p>
                  <p className="font-body text-sm text-ritual-gray-text mt-1">shows próximos en agenda</p>
                </div>
              )}
              {communityHighlights.most_attended_event && (
                <Link
                  href={routes.events.detail(communityHighlights.most_attended_event.id)}
                  className="border border-ritual-border-subtle p-5 hover:border-ritual-red transition-colors block"
                >
                  <p className="font-label text-ritual-micro tracking-[0.16em] text-ritual-gray-text uppercase">Más concurrido del mes</p>
                  <p className="font-display text-2xl uppercase text-ritual-bone mt-2 truncate">
                    {communityHighlights.most_attended_event.name || 'Recital'}
                  </p>
                  <p className="font-body text-sm text-ritual-gray-text mt-1">
                    {communityHighlights.most_attended_event.attendee_count} asistentes
                  </p>
                </Link>
              )}
              {communityHighlights.most_followed_artists.length > 0 && (
                <div className="border border-ritual-border-subtle p-5">
                  <p className="font-label text-ritual-micro tracking-[0.16em] text-ritual-gray-text uppercase">Artistas más seguidos</p>
                  <ul className="mt-2 space-y-1.5">
                    {communityHighlights.most_followed_artists.map((artist) => (
                      <li key={artist.id} className="flex items-center justify-between text-sm">
                        <span className="text-ritual-bone font-dense truncate">{artist.name}</span>
                        <span className="text-ritual-gray-text font-label text-ritual-micro shrink-0 ml-2">
                          {artist.follower_count}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </Container>
        </section>
      )}

      {/* Sin archivo esta sección no suma: primera vez y sin sesión ya tienen
          su propia invitación arriba, y "0 talones" no le dice nada a nadie. */}
      {hasArchive && (
      <section className="pt-12 pb-10 md:py-20 bg-ritual-bg">
        <Container>
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div>
            <p className="font-label text-ritual-micro tracking-[0.32em] text-ritual-red-hover uppercase">Tu archivo</p>
            <h2 className="font-display text-5xl uppercase text-ritual-bone mt-2">
              {archiveCount} talones
            </h2>
          </div>
          <p className="font-body italic text-ritual-gray-text max-w-xs text-right">
            Acá el scroll se suelta: la ceremonia terminó, ahora es catálogo.
          </p>
        </div>

          <div className="space-y-10">
            {years.map((year) => (
              <div key={year}>
                <p className="font-label text-ritual-micro tracking-[0.14em] text-ritual-gray-text uppercase mb-3">{year}</p>
                <ul className="divide-y divide-ritual-border-subtle">
                  {byYear[year].map((ev) => {
                    const artists = ev.lineups?.map((l) => l.artists.name) ?? []
                    const rating = ev.attendance?.[0]?.rating
                    return (
                      <li key={ev.id}>
                        <Link href={routes.events.detail(ev.id)} className="group flex items-center gap-4 py-3">
                          <div className="min-w-0 flex-1">
                            <p className="font-dense font-extrabold text-ritual-bone line-clamp-2 md:truncate">
                              {ev.name || artists[0] || 'Recital'}
                            </p>
                            <p className="font-label text-ritual-micro text-ritual-gray-text mt-0.5 truncate">
                              {ev.venues?.name}
                            </p>
                          </div>
                          {rating && <StarRating value={rating} size="xs" />}
                          <span className="font-label text-ritual-micro tracking-[0.16em] text-ritual-red-hover uppercase opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                            Ver →
                          </span>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))}
          </div>

        <div className="mt-10">
          {userId !== null ? (
            <Link
              href={routes.events.new}
              className="font-label text-ritual-micro tracking-[0.16em] text-ritual-gray-text uppercase border border-ritual-border px-6 py-3 inline-block"
            >
              + Cargar a mano
            </Link>
          ) : (
            <Link
              href={routes.signup}
              className="font-label text-ritual-micro tracking-[0.16em] text-ritual-bone uppercase bg-ritual-red px-6 py-3 inline-block"
            >
              Crear mi archivo
            </Link>
          )}
        </div>
        </Container>
      </section>
      )}
    </main>
  )
}

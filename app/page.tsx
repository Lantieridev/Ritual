import * as React from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { generateWebApplicationJsonLd } from '@/src/core/seo/jsonld'
import { getAppBaseUrl } from '@/src/core/lib/app-url'
import { getLocale } from '@/src/core/i18n/server'
import { getDictionary } from '@/src/core/i18n/dictionaries'
import { GuestValueProp } from '@/src/domains/events/components/GuestValueProp'
import { listMyEvents, listUpcomingEvents } from '@/src/domains/events/service'
import { getGuestCommunityHighlights } from '@/src/domains/events/community-highlights'
import { listActiveFeaturedEvents } from '@/src/domains/events/featured-events'
import { buildHomeFeed, buildHomeHeroState, guestHasSuggestions, heroEventOf, pickRecentSeen, resolveInitialOpen } from '@/src/domains/events/home-view'
import { buildTicketNudges } from '@/src/domains/events/ticket-nudges'
import { HomeHero } from '@/src/domains/events/components/HomeHero'
import { TicketNudgeBanner } from '@/src/domains/events/components/TicketNudgeBanner'
import { OnThisDayStrip } from '@/src/domains/events/components/OnThisDayStrip'
import { pickOnThisDay } from '@/src/domains/events/on-this-day'
import { getHeroVenueDetails } from '@/src/domains/events/hero-details'
import { gql } from 'urql'
import { getClient } from '@/src/graphql/client'
import type { GraphQLArtist, GraphQLFestival } from '@/src/core/types'
import { routes } from '@/src/core/lib/routes'
import { isPastEvent } from '@/src/core/lib/dates'
import { getArtistImage } from '@/src/core/lib/artist-image'
import { findProfile } from '@/src/domains/auth/service'
import { getCurrentUserId } from '@/src/core/auth/session'
import { getDemoCredentials } from '@/src/core/auth/demo-account'
import { getFirstTimeSeeds } from '@/src/domains/recommendations/service'
import { pickVenueSuggestions } from '@/src/domains/recommendations/venue-suggestions'
import { VenueSuggestionsStrip } from '@/src/domains/recommendations/components/VenueSuggestionsStrip'
import { getDemoArtwork, getDemoFeaturedEvents } from '@/src/domains/demo/data'
import { SuggestionsStripSkeleton } from '@/src/domains/recommendations/components/SuggestionsStrip'
import { HomeOnboardingSection } from './_home/HomeOnboardingSection'
import { SuggestionsSection } from './_home/HomeSuggestionsSection'
import { HomeFestivalsSection } from './_home/HomeFestivalsSection'
import { HomeCommunitySection, HomeGuestCatalogSection } from './_home/HomeCommunitySection'
import { HomeArchiveSection } from './_home/HomeArchiveSection'

export { HomeOnboardingSection }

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

interface HomePageProps {
  /** `?entrada=hoy` — deep link de la banda de "Tu entrada de hoy" de vuelta a Home (issue #82). */
  searchParams?: Promise<{ entrada?: string | string[] }>
}

export default async function HomePage({ searchParams }: HomePageProps = {}) {
  const params = searchParams ? await searchParams : {}
  const userId = await getCurrentUserId()
  const [allEvents, homeResult, catalogUpcoming, communityHighlights, profile, featuredEvents] = await Promise.all([
    userId ? listMyEvents() : Promise.resolve([]),
    getClient().query<{
      wishlistArtists: Array<Pick<GraphQLArtist, 'id' | 'name'>>
      festivals: HomeFestival[]
    }>(HomePageQuery, {}).toPromise(),
    userId ? Promise.resolve([]) : listUpcomingEvents(),
    userId ? Promise.resolve(null) : getGuestCommunityHighlights(),
    userId ? findProfile(userId) : Promise.resolve(null),
    userId ? Promise.resolve([]) : listActiveFeaturedEvents(),
  ])
  if (homeResult.error) throw homeResult.error
  const data = homeResult.data
  const festivals = (data?.festivals ?? []).map(toHeroFestival)
  const now = new Date()

  const { nextShow, byYear, years } = buildHomeFeed(allEvents, 'went', now)
  const ticketNudges = userId ? buildTicketNudges(allEvents, now) : []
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

  const heroEvent = heroEventOf(heroState)
  const heroHeadliner = heroEvent?.lineups?.[0]?.artists.name ?? heroEvent?.name ?? null

  const heroImagePromise = heroHeadliner && userId !== null
    ? getArtistImage(heroHeadliner).then(({ image }) => image)
    : Promise.resolve(getDemoArtwork(heroHeadliner))

  const heroDetails =
    heroState.kind === 'show-today'
      ? getHeroVenueDetails(heroState.event)
      : heroState.kind === 'normal'
        ? getHeroVenueDetails(heroState.nextShow)
        : null

  const recentSeen = pickRecentSeen(allEvents, now)
  const initialOpen = resolveInitialOpen(params.entrada, heroState)

  const upcomingFestivals = festivals
    .filter((f) => !isPastEvent(f.end_date ?? f.start_date, now))
    .filter((f) => !(heroState.kind === 'festival' && f.id === heroState.festival.id))
    .slice(0, 4)

  const hasArchive = byYear && years.length > 0
  const archiveCount = allEvents.filter((e) => e.attendance?.[0]?.status === 'went').length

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

  const seedsPromise = heroState.kind === 'first-time' && userId ? getFirstTimeSeeds(userId) : undefined
  const locale = await getLocale()
  const dict = getDictionary(locale)
  const hasVisitedVenues =
    !isGuest &&
    allEvents.some((e) => Boolean(e.venue_id) && (e.attendance ?? []).some((a) => a.status === 'went'))
  const venueUpcoming = hasVisitedVenues ? await listUpcomingEvents(30) : []
  const venueSuggestions = hasVisitedVenues ? pickVenueSuggestions(allEvents, venueUpcoming) : []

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
      {userId && ticketNudges.length > 0 && (
        <div className="mx-auto max-w-5xl px-4 pt-4">
          <TicketNudgeBanner items={ticketNudges} />
        </div>
      )}
      <React.Suspense
        fallback={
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

      {isGuest && <GuestValueProp locale={locale === 'en' ? 'en' : 'es'} demoLogin={Boolean(getDemoCredentials())} />}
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
      {!isGuest && <VenueSuggestionsStrip suggestions={venueSuggestions} labels={dict.venueSuggestions} />}

      <HomeFestivalsSection festivals={upcomingFestivals} now={now} />

      {isGuest && <HomeGuestCatalogSection catalogUpcoming={catalogUpcoming} />}
      {isGuest && <HomeCommunitySection communityHighlights={communityHighlights} />}

      {hasArchive && (
        <HomeArchiveSection byYear={byYear} years={years.map(Number)} archiveCount={archiveCount} userId={userId} />
      )}
    </main>
  )
}

import type { Metadata } from 'next'
import Link from 'next/link'
import { PageShell } from '@/src/core/components/layout'
import { routes } from '@/src/core/lib/routes'
import { LinkButton } from '@/src/core/components/ui'
import { isTicketmasterConfigured, searchTicketmasterEvents } from '@/src/core/lib/ticketmaster'
import { isSetlistFmConfigured, getSetlistsByArtist } from '@/src/core/lib/setlistfm'
import { searchCatalog, searchNearby, searchUpcomingEvents, type UpcomingEvent } from '@/src/domains/search/service'
import { toSearchRows, nearbyToSearchRows, filterLabel, parseSearchFilter, type SearchFilter } from '@/src/domains/search/rows'
import { parseDateWindow } from '@/src/domains/search/dateWindow'
import { createClient } from '@/src/core/lib/supabase/server'
import { findProfile } from '@/src/domains/auth/service'
import { getCurrentUserId } from '@/src/core/auth/session'
import { getServerDictionary } from '@/src/core/i18n/server'
import { BuscarCarteleraTab } from './_components/BuscarCarteleraTab'
import { BuscarArchivoTab } from './_components/BuscarArchivoTab'
import { BuscarMobileView } from './_components/BuscarMobileView'

export const metadata: Metadata = {
  title: 'Buscar | RITUAL',
  description: 'Shows en cartelera e historial, o en tu archivo ya guardado.',
}

type SearchParams = {
  artist?: string
  location?: string
  source?: 'future' | 'past'
  window?: string
  tab?: 'cartelera' | 'archivo'
  q?: string
  filtro?: string
}

interface PageProps {
  searchParams: Promise<SearchParams>
}

function tabHref(tab: 'cartelera' | 'archivo', params: SearchParams) {
  const usp = new URLSearchParams()
  if (tab === 'cartelera') {
    if (params.artist) usp.set('artist', params.artist)
    if (params.location) usp.set('location', params.location)
    usp.set('source', params.source ?? 'future')
  } else if (params.q) {
    usp.set('q', params.q)
  }
  usp.set('tab', tab)
  return `/buscar?${usp.toString()}`
}

export default async function BuscarPage({ searchParams }: PageProps) {
  const params = await searchParams
  const tab = params.tab ?? 'cartelera'
  const source = params.source ?? 'future'
  const dateWindow = parseDateWindow(params.window ?? (source === 'past' ? 'past' : 'upcoming'))
  const hasQuery = Boolean(params.artist?.trim() || params.location?.trim())

  const tmConfigured = isTicketmasterConfigured()
  const slConfigured = isSetlistFmConfigured()

  let tmEvents: Awaited<ReturnType<typeof searchTicketmasterEvents>>['events'] = []
  let tmError: string | undefined
  let upcoming: UpcomingEvent[] = []
  if (tab === 'cartelera' && !hasQuery) {
    upcoming = await searchUpcomingEvents({ window: dateWindow })
  }
  let slSetlists: Awaited<ReturnType<typeof getSetlistsByArtist>>['setlists'] = []
  let slError: string | undefined

  if (tab === 'cartelera') {
    if (hasQuery && source === 'future') {
      const [tmResult, upcomingResult] = await Promise.all([
        tmConfigured
          ? searchTicketmasterEvents({ keyword: params.artist, city: params.location })
          : Promise.resolve({ events: [], total: 0, error: undefined }),
        searchUpcomingEvents({ keyword: params.artist, city: params.location, window: dateWindow }),
      ])

      tmEvents = tmResult.events
      tmError = tmResult.error
      upcoming = upcomingResult
    }
    if (hasQuery && source === 'past') {
      const [slResult, upcomingResult] = await Promise.all([
        slConfigured && params.artist?.trim()
          ? getSetlistsByArtist(params.artist.trim())
          : Promise.resolve({ setlists: [], error: undefined }),
        searchUpcomingEvents({ keyword: params.artist, city: params.location, window: 'past' }),
      ])
      slSetlists = slResult.setlists
      slError = slResult.error
      upcoming = upcomingResult
    }
  }

  let profileLocation: string | undefined
  if (tab === 'cartelera' && !params.location?.trim()) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      const profile = await findProfile(user.id)
      profileLocation = profile?.location ?? undefined
    }
  }

  const isGuest = (await getCurrentUserId()) === null
  const query = params.q?.trim() ?? ''
  const filtro: SearchFilter = parseSearchFilter(params.filtro)
  const { dict } = await getServerDictionary()
  const searchCopy = dict.layout.search

  const archiveResults = query.length >= 2 ? await searchCatalog(query) : null
  const archiveTotal = archiveResults
    ? archiveResults.events.length + archiveResults.artists.length + archiveResults.venues.length + archiveResults.festivals.length
    : 0

  const nearbyResult = filtro === 'cerca' ? await searchNearby(query || undefined) : null
  const mobileRows =
    filtro === 'cerca'
      ? nearbyResult?.status === 'ok'
        ? nearbyToSearchRows(nearbyResult.venues)
        : []
      : archiveResults
        ? toSearchRows(archiveResults, filtro)
        : []
  const mobileFilterLabel = filterLabel(filtro)

  return (
    <PageShell
      title="Buscar"
      action={
        isGuest ? (
          <LinkButton href={routes.signup} variant="secondary" className="px-4 py-2">
            Crear mi cuenta
          </LinkButton>
        ) : (
          <LinkButton href={routes.events.new} variant="secondary" className="px-4 py-2">
            + Cargar a mano
          </LinkButton>
        )
      }
    >
      <div className="hidden md:block" data-testid="buscar-desktop">
        <div className="flex border-b border-ritual-border-subtle mb-8">
          <Link
            href={tabHref('cartelera', params)}
            className={`px-5 py-3 font-label text-ritual-micro tracking-[0.16em] uppercase border-b-2 -mb-px transition-colors ${
              tab === 'cartelera' ? 'border-ritual-red text-ritual-bone' : 'border-transparent text-ritual-gray-text hover:text-ritual-gray-text'
            }`}
          >
            En cartelera
          </Link>
          <Link
            href={tabHref('archivo', params)}
            className={`px-5 py-3 font-label text-ritual-micro tracking-[0.16em] uppercase border-b-2 -mb-px transition-colors ${
              tab === 'archivo' ? 'border-ritual-red text-ritual-bone' : 'border-transparent text-ritual-gray-text hover:text-ritual-gray-text'
            }`}
          >
            En tu archivo
          </Link>
        </div>

        {tab === 'cartelera' ? (
          <BuscarCarteleraTab
            artist={params.artist}
            location={params.location}
            source={source}
            dateWindow={dateWindow}
            hasQuery={hasQuery}
            profileLocation={profileLocation}
            upcoming={upcoming}
            tmEvents={tmEvents}
            tmError={tmError}
            slSetlists={slSetlists}
            slError={slError}
            slConfigured={slConfigured}
            searchCopy={searchCopy}
          />
        ) : (
          <BuscarArchivoTab
            query={query}
            archiveResults={archiveResults}
            archiveTotal={archiveTotal}
          />
        )}
      </div>

      <BuscarMobileView
        query={query}
        filtro={filtro}
        nearbyResult={nearbyResult}
        mobileFilterLabel={mobileFilterLabel}
        mobileRows={mobileRows}
      />
    </PageShell>
  )
}

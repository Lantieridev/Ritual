import Link from 'next/link'
import { Suspense } from 'react'
import { routes } from '@/src/core/lib/routes'
import { formatDate } from '@/src/core/lib/utils'
import { EmptyState } from '@/src/core/components/ui/EmptyState'
import { SearchEventsForm } from '@/src/domains/events/components/SearchEventsForm'
import { SetlistResults } from '@/src/domains/events/components/SetlistResults'
import { FutureEventsResults } from '@/src/domains/events/components/FutureEventsResults'
import { QuickFilterChips } from '@/src/domains/search/components/QuickFilterChips'
import type { UpcomingEvent } from '@/src/domains/search/service'
import type { EventDateWindow } from '@/src/domains/search/dateWindow'
import type { searchTicketmasterEvents } from '@/src/core/lib/ticketmaster'
import type { getSetlistsByArtist } from '@/src/core/lib/setlistfm'

interface BuscarCarteleraTabProps {
  artist?: string
  location?: string
  source: 'future' | 'past'
  dateWindow: EventDateWindow
  hasQuery: boolean
  profileLocation?: string
  upcoming: UpcomingEvent[]
  tmEvents: Awaited<ReturnType<typeof searchTicketmasterEvents>>['events']
  tmError?: string
  slSetlists: Awaited<ReturnType<typeof getSetlistsByArtist>>['setlists']
  slError?: string
  slConfigured: boolean
  searchCopy: {
    upcoming: string
    noUpcoming: string
    chipUpcoming: string
    chipThisMonth: string
    chipPast: string
    chipCity: string
  }
}

export function BuscarCarteleraTab({
  artist,
  location,
  source,
  dateWindow,
  hasQuery,
  profileLocation,
  upcoming,
  tmEvents,
  tmError,
  slSetlists,
  slError,
  slConfigured,
  searchCopy,
}: BuscarCarteleraTabProps) {
  return (
    <>
      <div className="flex gap-1 mb-6">
        <Link
          href={`/buscar?${new URLSearchParams({ ...(artist ? { artist } : {}), source: 'future', tab: 'cartelera' }).toString()}`}
          className={`px-4 py-2 font-label text-ritual-micro tracking-[0.1em] uppercase ${source === 'future' ? 'bg-ritual-surface-high text-ritual-bone' : 'text-ritual-gray-text hover:text-ritual-gray-text'}`}
        >
          Shows futuros
        </Link>
        <Link
          href={`/buscar?${new URLSearchParams({ ...(artist ? { artist } : {}), source: 'past', tab: 'cartelera' }).toString()}`}
          className={`px-4 py-2 font-label text-ritual-micro tracking-[0.1em] uppercase ${source === 'past' ? 'bg-ritual-surface-high text-ritual-bone' : 'text-ritual-gray-text hover:text-ritual-gray-text'}`}
        >
          Historial pasado
        </Link>
      </div>

      <QuickFilterChips
        activeWindow={dateWindow}
        artist={artist}
        activeCity={location}
        profileCity={profileLocation}
        labels={{
          upcoming: searchCopy.chipUpcoming,
          thisMonth: searchCopy.chipThisMonth,
          past: searchCopy.chipPast,
          city: searchCopy.chipCity,
        }}
      />

      <Suspense fallback={<div className="h-24 animate-pulse bg-ritual-surface max-w-md" />}>
        <SearchEventsForm
          configured
          initialArtist={artist}
          initialLocation={location ?? profileLocation}
          showLocationTab={source === 'future'}
          source={source}
        />
      </Suspense>

      {(tmError || slError) && (
        <div className="mt-4 border border-ritual-red/30 bg-ritual-red/10 px-4 py-3" role="alert">
          <p className="font-body text-sm text-ritual-red-hover">{tmError || slError}</p>
        </div>
      )}

      {source === 'past' && !artist?.trim() && hasQuery && (
        <p className="mt-4 font-body text-sm text-ritual-gray-text">La búsqueda de historial solo funciona por artista.</p>
      )}

      {source === 'future' && upcoming.length > 0 && hasQuery && (
        <section className="mt-6">
          <p className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text mb-3">
            En Ritual ({upcoming.length})
          </p>
          <ul className="divide-y divide-ritual-border-subtle">
            {upcoming.map((ev) => (
              <li key={ev.id}>
                <Link href={routes.events.detail(ev.id)} className="flex items-center justify-between gap-4 py-3">
                  <span className="min-w-0">
                    <span className="block font-dense font-extrabold text-ritual-bone truncate">{ev.name || 'Recital'}</span>
                    <span className="block font-label text-xs text-ritual-gray-text truncate">
                      {[ev.venueName, ev.venueCity].filter(Boolean).join(', ')}
                    </span>
                  </span>
                  <span className="font-label text-xs text-ritual-gray-text whitespace-nowrap">
                    {formatDate(ev.date, { day: 'numeric', month: 'short', year: 'numeric' })}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {source === 'future' && upcoming.length > 0 && !hasQuery && (
        <section className="mt-8" aria-label={searchCopy.upcoming}>
          <p className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text mb-3">
            {searchCopy.upcoming} ({upcoming.length})
          </p>
          <ul className="divide-y divide-ritual-border-subtle">
            {upcoming.map((ev) => (
              <li key={ev.id}>
                <Link href={routes.events.detail(ev.id)} className="flex items-center justify-between gap-4 py-3">
                  <span className="min-w-0">
                    <span className="block font-dense font-extrabold text-ritual-bone truncate">{ev.name || 'Recital'}</span>
                    <span className="block font-label text-xs text-ritual-gray-text truncate">
                      {[ev.venueName, ev.venueCity].filter(Boolean).join(', ')}
                    </span>
                  </span>
                  <span className="font-label text-xs text-ritual-gray-text whitespace-nowrap">
                    {formatDate(ev.date, { day: 'numeric', month: 'short', year: 'numeric' })}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {hasQuery && !tmError && !slError && (
        <>
          {source === 'future' && (tmEvents.length > 0 || upcoming.length === 0) && (
            <FutureEventsResults events={tmEvents} searchQuery={artist || location} />
          )}
          {source === 'past' && slConfigured && artist?.trim() && <SetlistResults setlists={slSetlists} />}
        </>
      )}

      {!hasQuery && source === 'future' && upcoming.length === 0 && (
        <EmptyState title={searchCopy.upcoming} description={searchCopy.noUpcoming} className="border-dashed mt-8" />
      )}
      {!hasQuery && source === 'past' && slConfigured && (
        <EmptyState title="Historial de shows" description="Nombre exacto del artista, vía Setlist.fm." className="border-dashed mt-8" />
      )}
    </>
  )
}

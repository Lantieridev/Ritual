import Link from 'next/link'
import { routes } from '@/src/core/lib/routes'
import { formatDate } from '@/src/core/lib/utils'
import { festivalMetaLine } from '@/src/domains/search/festivalMeta'
import type { searchCatalog } from '@/src/domains/search/service'

interface BuscarArchivoTabProps {
  query: string
  archiveResults: Awaited<ReturnType<typeof searchCatalog>> | null
  archiveTotal: number
}

export function BuscarArchivoTab({ query, archiveResults, archiveTotal }: BuscarArchivoTabProps) {
  return (
    <>
      <form method="GET" action={routes.search} className="mb-8 max-w-md">
        <input type="hidden" name="tab" value="archivo" />
        <input
          type="search"
          name="q"
          defaultValue={query}
          placeholder="Nombre de artista, evento o venue..."
          autoFocus
          autoComplete="off"
          className="w-full border border-ritual-border bg-ritual-surface px-4 py-3 font-body text-ritual-bone placeholder-ritual-gray-mid focus:border-ritual-red focus:outline-none focus:ring-1 focus:ring-ritual-red/40"
        />
      </form>

      {query.length >= 2 && archiveResults && (
        <div className="space-y-8">
          {archiveTotal === 0 && (
            <p className="font-body text-ritual-gray-text text-center py-8">
              Sin resultados para <strong className="text-ritual-gray-text">&quot;{query}&quot;</strong>
            </p>
          )}
          {archiveResults.events.length > 0 && (
            <section>
              <p className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text mb-3">
                Eventos ({archiveResults.events.length})
              </p>
              <ul className="divide-y divide-ritual-border-subtle">
                {archiveResults.events.map((ev) => (
                  <li key={ev.id}>
                    <Link href={routes.events.detail(ev.id)} className="flex items-center justify-between gap-4 py-3 group">
                      <span className="font-dense font-extrabold text-ritual-bone truncate">{ev.name || 'Recital'}</span>
                      <span className="font-label text-xs text-ritual-gray-text whitespace-nowrap">
                        {formatDate(ev.date, { day: 'numeric', month: 'short', year: 'numeric' })}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {archiveResults.artists.length > 0 && (
            <section>
              <p className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text mb-3">
                Artistas ({archiveResults.artists.length})
              </p>
              <ul className="divide-y divide-ritual-border-subtle">
                {archiveResults.artists.map((artist) => (
                  <li key={artist.id}>
                    <Link href={routes.artists.detail(artist.id)} className="flex items-center gap-3 py-3">
                      <span className="font-dense font-extrabold text-ritual-bone">{artist.name}</span>
                      {artist.genre && <span className="font-label text-xs text-ritual-gray-text">{artist.genre}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {archiveResults.venues.length > 0 && (
            <section>
              <p className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text mb-3">
                Venues ({archiveResults.venues.length})
              </p>
              <ul className="divide-y divide-ritual-border-subtle">
                {archiveResults.venues.map((venue) => (
                  <li key={venue.id}>
                    <Link href={routes.venues.detail(venue.id)} className="flex items-center justify-between gap-4 py-3">
                      <span className="font-dense font-extrabold text-ritual-bone truncate">{venue.name}</span>
                      {venue.city && <span className="font-label text-xs text-ritual-gray-text whitespace-nowrap">{venue.city}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {archiveResults.festivals.length > 0 && (
            <section>
              <p className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-text mb-3">
                Festivales ({archiveResults.festivals.length})
              </p>
              <ul className="divide-y divide-ritual-border-subtle">
                {archiveResults.festivals.map((festival) => {
                  const meta = festivalMetaLine(festival.edition, festival.city)
                  return (
                    <li key={festival.id}>
                      <Link href={routes.festivals.detail(festival.id)} className="flex items-center justify-between gap-4 py-3">
                        <span className="font-dense font-extrabold text-ritual-bone truncate">{festival.name}</span>
                        {meta && <span className="font-label text-xs text-ritual-gray-text whitespace-nowrap">{meta}</span>}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}
        </div>
      )}

      {query.length > 0 && query.length < 2 && (
        <p className="font-body text-sm text-ritual-gray-text text-center py-4">Escribí al menos 2 caracteres.</p>
      )}
      {!query && (
        <p className="font-body text-sm text-ritual-gray-text text-center py-8">Buscá entre lo que ya guardaste.</p>
      )}
    </>
  )
}

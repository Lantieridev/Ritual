import Link from 'next/link'
import { SearchField } from '@/src/domains/search/components/SearchField'
import { SearchFilters } from '@/src/domains/search/components/SearchFilters'
import { SearchRowList } from '@/src/domains/search/components/SearchRowList'
import { NearbyNotice } from '@/src/domains/search/components/NearbyNotice'
import type { SearchFilter, SearchRow } from '@/src/domains/search/rows'
import type { searchNearby } from '@/src/domains/search/service'

interface BuscarMobileViewProps {
  query: string
  filtro: SearchFilter
  nearbyResult: Awaited<ReturnType<typeof searchNearby>> | null
  mobileFilterLabel: string | null
  mobileRows: SearchRow[]
}

export function BuscarMobileView({
  query,
  filtro,
  nearbyResult,
  mobileFilterLabel,
  mobileRows,
}: BuscarMobileViewProps) {
  return (
    <div className="md:hidden" data-testid="buscar-mobile">
      <SearchField defaultValue={query} filter={filtro} />
      <SearchFilters active={filtro} query={query} />

      <div className="pt-6">
        {filtro === 'cerca' ? (
          nearbyResult && nearbyResult.status !== 'ok' ? (
            <NearbyNotice status={nearbyResult.status} />
          ) : (
            <>
              {mobileFilterLabel && (
                <p className="font-label text-ritual-micro tracking-[0.24em] uppercase text-ritual-gray-mid-2 mb-3">
                  {mobileFilterLabel}
                </p>
              )}
              {mobileRows.length === 0 ? (
                <p className="font-body text-sm text-ritual-gray-text text-center py-8">Ninguna sede guardada cerca tuyo todavía.</p>
              ) : (
                <SearchRowList rows={mobileRows} />
              )}
            </>
          )
        ) : query.length === 0 ? (
          <p className="font-body text-sm text-ritual-gray-text text-center py-8">Buscá entre lo que ya guardaste.</p>
        ) : query.length < 2 ? (
          <p className="font-body text-sm text-ritual-gray-text text-center py-4">Escribí al menos 2 caracteres.</p>
        ) : (
          <>
            {mobileFilterLabel && (
              <p className="font-label text-ritual-micro tracking-[0.24em] uppercase text-ritual-gray-mid-2 mb-3">
                {mobileFilterLabel}
              </p>
            )}
            {mobileRows.length === 0 ? (
              <p className="font-body text-ritual-gray-text text-center py-8">
                Sin resultados para <strong className="text-ritual-gray-text">&quot;{query}&quot;</strong>
              </p>
            ) : (
              <SearchRowList rows={mobileRows} />
            )}
          </>
        )}

        <Link
          href="/buscar?tab=cartelera"
          className="mt-6 inline-block font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-mid"
        >
          ¿No está en tu archivo? Buscá en cartelera →
        </Link>
      </div>
    </div>
  )
}

'use server'

import { listCatalogArtistsPage } from '@/src/domains/artists/service'
import type { Page } from '@/src/core/pagination/cursor'
import type { CatalogArtist } from '@/src/domains/artists/data'

/** Next page of the catalog, skipping the artists already shown on a shelf (bound by the page). */
export async function loadMoreCatalogArtists(excludeIds: string[], cursor: string): Promise<Page<CatalogArtist>> {
  return listCatalogArtistsPage({ cursor, excludeIds })
}

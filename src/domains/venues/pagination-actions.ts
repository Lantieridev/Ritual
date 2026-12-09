'use server'

import { listVenuesPage } from '@/src/domains/venues/service'
import type { Page } from '@/src/core/pagination/cursor'
import type { VenueListItem } from '@/src/domains/venues/data'

/** Next page of the venue list (reads only; the cursor is validated server-side). */
export async function loadMoreVenues(cursor: string): Promise<Page<VenueListItem>> {
  return listVenuesPage({ cursor })
}

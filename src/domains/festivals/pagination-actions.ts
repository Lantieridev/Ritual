'use server'

import { listFestivalsPage } from '@/src/domains/festivals/service'
import type { Page } from '@/src/core/pagination/cursor'
import type { FestivalListItem } from '@/src/domains/festivals/data'

/** Next page of the festival list, newest first. */
export async function loadMoreFestivals(cursor: string): Promise<Page<FestivalListItem>> {
  return listFestivalsPage({ cursor })
}

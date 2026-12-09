'use client'

import Link from 'next/link'
import { LoadMoreList } from '@/src/core/components/ui/LoadMoreList'
import { Skeleton } from '@/src/core/components/ui/Skeleton'
import { routes } from '@/src/core/lib/routes'
import type { Page } from '@/src/core/pagination/cursor'
import type { VenueListItem } from '@/src/domains/venues/data'

interface Props {
  initialItems: VenueListItem[]
  initialCursor: string | null
  loadMore: (cursor: string) => Promise<Page<VenueListItem>>
}

const GRID = 'grid gap-3 md:grid-cols-2 lg:grid-cols-3'

function VenueSkeleton() {
  return (
    <ul className={`${GRID} w-full`} aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <li key={i}>
          <Skeleton className="h-24 w-full motion-reduce:animate-none" />
        </li>
      ))}
    </ul>
  )
}

export function VenuesPagedList({ initialItems, initialCursor, loadMore }: Props) {
  return (
    <LoadMoreList initialItems={initialItems} initialCursor={initialCursor} loadMore={loadMore} skeleton={<VenueSkeleton />}>
      {(venues) => (
        <ul className={GRID}>
          {venues.map((v) => (
            <li key={v.id}>
              <Link
                href={routes.venues.detail(v.id)}
                className="group flex flex-col gap-1 border border-ritual-border bg-ritual-surface p-5 hover:border-ritual-border-2 transition-colors"
              >
                <p className="font-subtitle font-black uppercase text-ritual-bone">{v.name}</p>
                {(v.city || v.country) && (
                  <p className="font-label text-xs text-ritual-gray-text">{[v.city, v.country].filter(Boolean).join(', ')}</p>
                )}
                {v.address && <p className="font-body text-xs text-ritual-gray-text mt-0.5">{v.address}</p>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </LoadMoreList>
  )
}

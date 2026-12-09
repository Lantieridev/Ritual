'use client'

import Link from 'next/link'
import { LoadMoreList } from '@/src/core/components/ui/LoadMoreList'
import { Skeleton } from '@/src/core/components/ui/Skeleton'
import { routes } from '@/src/core/lib/routes'
import type { Page } from '@/src/core/pagination/cursor'
import type { CatalogArtist } from '@/src/domains/artists/data'

interface Props {
  initialItems: CatalogArtist[]
  initialCursor: string | null
  loadMore: (cursor: string) => Promise<Page<CatalogArtist>>
}

function PillsSkeleton() {
  return (
    <div className="flex w-full flex-wrap gap-2" aria-hidden="true">
      {[24, 32, 20, 28, 24, 36].map((w, i) => (
        <Skeleton key={i} className="h-8 motion-reduce:animate-none" style={{ width: `${w * 4}px` }} />
      ))}
    </div>
  )
}

export function CatalogArtistsPagedList({ initialItems, initialCursor, loadMore }: Props) {
  return (
    <LoadMoreList initialItems={initialItems} initialCursor={initialCursor} loadMore={loadMore} skeleton={<PillsSkeleton />}>
      {(artists) => (
        <ul className="flex flex-wrap gap-2">
          {artists.map((a) => (
            <li key={a.id}>
              <Link href={routes.artists.detail(a.id)} className="font-label text-xs text-ritual-gray-text hover:text-ritual-gray-text border border-ritual-border px-3 py-1.5 block">
                {a.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </LoadMoreList>
  )
}

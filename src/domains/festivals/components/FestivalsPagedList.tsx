'use client'

import Link from 'next/link'
import { Fragment } from 'react'
import { LoadMoreList } from '@/src/core/components/ui/LoadMoreList'
import { Skeleton } from '@/src/core/components/ui/Skeleton'
import { routes } from '@/src/core/lib/routes'
import { isPastEvent } from '@/src/core/lib/dates'
import type { Page } from '@/src/core/pagination/cursor'
import type { FestivalListItem } from '@/src/domains/festivals/data'

interface Props {
  initialItems: FestivalListItem[]
  initialCursor: string | null
  loadMore: (cursor: string) => Promise<Page<FestivalListItem>>
}

const STATUS_LABEL: Record<string, string> = {
  interested: 'Me interesa',
  going: 'Voy',
  went: 'Fui ✓',
}

function RowsSkeleton() {
  return (
    <div className="w-full space-y-3" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-14 w-full motion-reduce:animate-none" />
      ))}
    </div>
  )
}

/** Newest first, so "Próximos" always precede "Historial" even across pages. */
export function FestivalsPagedList({ initialItems, initialCursor, loadMore }: Props) {
  return (
    <LoadMoreList initialItems={initialItems} initialCursor={initialCursor} loadMore={loadMore} skeleton={<RowsSkeleton />}>
      {(festivals) => (
        <ul className="divide-y divide-ritual-border-subtle">
          {festivals.map((festival, index) => {
            const past = isPastEvent(festival.start_date)
            const startsGroup = index === 0 || isPastEvent(festivals[index - 1].start_date) !== past
            const status = festival.festival_attendance?.[0]?.status
            return (
              <Fragment key={festival.id}>
                {startsGroup && (
                  <li role="presentation" className="border-b-0 pb-4 pt-6 first:pt-0">
                    <h2 className="font-label text-ritual-micro tracking-[0.2em] uppercase text-ritual-gray-text">
                      {past ? 'Historial' : 'Próximos'}
                    </h2>
                  </li>
                )}
                <li>
                  <Link href={routes.festivals.detail(festival.id)} className="group flex items-center gap-5 py-4">
                    <div className="flex-1 min-w-0">
                      <p className="font-subtitle font-black uppercase text-ritual-bone truncate">
                        {festival.name} {festival.edition && <span className="text-ritual-red-hover">{festival.edition}</span>}
                      </p>
                      <p className="font-label text-xs text-ritual-gray-text mt-0.5">{[festival.city, festival.country].filter(Boolean).join(', ')}</p>
                    </div>
                    {status && STATUS_LABEL[status] && (
                      <span className="font-label text-ritual-micro uppercase tracking-[0.1em] text-ritual-red-hover border border-ritual-red/40 px-2 py-0.5 shrink-0">
                        {STATUS_LABEL[status]}
                      </span>
                    )}
                    <span className="font-label text-ritual-micro tracking-[0.1em] uppercase text-ritual-gray-text opacity-0 group-hover:opacity-100 transition-opacity shrink-0">Ver →</span>
                  </Link>
                </li>
              </Fragment>
            )
          })}
        </ul>
      )}
    </LoadMoreList>
  )
}

import Link from 'next/link'
import { routes } from '@/src/core/lib/routes'
import { formatDate } from '@/src/core/lib/utils'
import type { VenueSuggestion } from '@/src/domains/recommendations/venue-suggestions'

export interface VenueSuggestionsStripLabels {
  title: string
  note: string
  viewAll: string
  visitsSuffix: string
}

export interface VenueSuggestionsStripProps {
  suggestions: readonly VenueSuggestion[]
  labels: VenueSuggestionsStripLabels
}

const SECTION_CLASSES =
  'bg-ritual-bg md:px-[max(2rem,calc((100%-80rem)/2+2rem))] md:py-16 border-t border-dashed border-ritual-border-subtle'
const CARD_CLASSES =
  'group relative flex h-full w-full flex-col justify-end overflow-hidden border border-ritual-mobile-line p-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ritual-red'

export function VenueSuggestionsStrip({ suggestions, labels }: VenueSuggestionsStripProps) {
  if (suggestions.length === 0) return null

  return (
    <section aria-labelledby="venue-suggestions-heading" className={SECTION_CLASSES}>
      <div className="flex items-end justify-between gap-[14px] px-5 pt-[22px] md:mb-10 md:flex-wrap md:gap-4 md:px-0 md:pt-0">
        <div>
          <h2 id="venue-suggestions-heading" className="font-display text-[28px] leading-[0.9] uppercase text-ritual-bone md:text-[7vh]">
            {labels.title}
          </h2>
          <p className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-gray-mid-2 mt-2">{labels.note}</p>
        </div>
        <Link
          href={routes.events.search}
          className="inline-flex min-h-[44px] items-end pb-[3px] font-label text-ritual-micro tracking-[0.16em] uppercase text-ritual-gray-text border-b border-ritual-mobile-line"
        >
          {labels.viewAll}
        </Link>
      </div>
      <ul role="list" className="flex gap-3 overflow-x-auto px-5 pt-[14px] pb-6 md:h-[42vh] md:px-0 md:pt-0 md:pb-0">
        {suggestions.map(({ event, venueName, visitCount }) => {
          const when = formatDate(event.date, { day: 'numeric', month: 'short' })
          const headliner = event.lineups?.[0]?.artists?.name ?? event.name

          return (
            <li
              key={event.id}
              className="h-[240px] w-[228px] flex-none motion-safe:transition-[flex-basis] motion-safe:duration-500 md:h-[42vh] md:w-auto md:basis-64 md:hover:basis-80"
            >
              <Link href={routes.events.detail(event.id)} className={CARD_CLASSES}>
                <div aria-hidden="true" className="absolute inset-0 ritual-photo-fallback" />
                <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-ritual-panel from-[5%] to-ritual-panel/10 to-[60%]" />
                <p className="relative font-display text-[25px] leading-[0.92] uppercase text-ritual-bone">{headliner}</p>
                <p className="relative font-label text-ritual-micro tracking-[0.1em] uppercase text-ritual-gray-text mt-[6px]">{venueName}</p>
                <time
                  dateTime={event.date}
                  className="absolute left-3 top-3 bg-ritual-red px-2 font-figure text-[17px] tracking-[0.06em] text-ritual-white"
                >
                  {when}
                </time>
                <p className="relative font-body italic text-[12px] text-ritual-red-hover mt-[2px]">
                  {visitCount} {labels.visitsSuffix}
                </p>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

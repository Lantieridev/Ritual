'use client'

import { useDictionary } from '@/src/core/i18n/client'
import { discoveryKey, type DiscoveredEventRow } from './review-data'

export type QuickFilter = 'all' | 'cordoba' | 'month' | 'newArtist' | 'existingArtist'
export type SortOrder = 'date' | 'sources'
export type StatusFilter = 'pending' | 'matched'

export const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ritual-red-hover focus-visible:ring-offset-2 focus-visible:ring-offset-ritual-panel'
export const MONO = 'font-label text-ritual-micro tracking-[0.18em] uppercase text-ritual-gray-light'
export const FIELD = `h-10 w-full min-w-0 px-3 bg-ritual-surface-high border border-ritual-gray-muted font-body text-sm normal-case tracking-normal text-ritual-bone placeholder:text-ritual-gray-text [color-scheme:dark] ${FOCUS}`
export const LINK = `inline-flex min-h-6 items-center font-body underline underline-offset-2 text-ritual-bone hover:text-ritual-white ${FOCUS}`

export const isCordoba = (row: DiscoveredEventRow) => discoveryKey(row.city) === 'cordoba'

export function matchesQuick(row: DiscoveredEventRow, quick: QuickFilter, month: string) {
  if (quick === 'cordoba') return isCordoba(row)
  if (quick === 'month') return row.event_day.startsWith(month)
  if (quick === 'newArtist') return row.is_new_artist
  if (quick === 'existingArtist') return !row.is_new_artist
  return true
}

export function ExternalLink({ href, children }: { href: string; children: React.ReactNode }) {
  const newTab = useDictionary().adminDiscovered.check.newTab
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={LINK}>
      {children}
      <span className="sr-only"> ({newTab})</span>
    </a>
  )
}

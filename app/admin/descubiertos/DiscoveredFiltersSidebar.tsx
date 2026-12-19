'use client'

import { useDictionary } from '@/src/core/i18n/client'
import { venueLabel, type DiscoveredEventRow } from './review-data'
import {
  FIELD,
  FOCUS,
  MONO,
  matchesQuick,
  type QuickFilter,
  type SortOrder,
  type StatusFilter,
} from './discovered-styles'

interface DiscoveredFiltersSidebarProps {
  pending: DiscoveredEventRow[]
  visible: DiscoveredEventRow[]
  currentId: string | undefined
  month: string
  search: string
  onSearchChange: (value: string) => void
  quick: QuickFilter
  onQuickChange: (value: QuickFilter) => void
  status: StatusFilter
  onStatusChange: (value: StatusFilter) => void
  source: string
  onSourceChange: (value: string) => void
  sources: string[]
  city: string
  onCityChange: (value: string) => void
  cities: string[]
  showFilters: boolean
  onToggleFilters: () => void
  sort: SortOrder
  onSortChange: (value: SortOrder) => void
  isPending: boolean
  bulkShowsCount: number
  onOpenBulk: () => void
  onSelect: (id: string) => void
  shortDate: (iso: string) => string
}

export function DiscoveredFiltersSidebar({
  pending,
  visible,
  currentId,
  month,
  search,
  onSearchChange,
  quick,
  onQuickChange,
  status,
  onStatusChange,
  source,
  onSourceChange,
  sources,
  city,
  onCityChange,
  cities,
  showFilters,
  onToggleFilters,
  sort,
  onSortChange,
  isPending,
  bulkShowsCount,
  onOpenBulk,
  onSelect,
  shortDate,
}: DiscoveredFiltersSidebarProps) {
  const t = useDictionary().adminDiscovered

  const chip = (active: boolean) =>
    `shrink-0 min-h-9 md:min-h-8 px-3.5 md:px-3 rounded-full border font-body text-[13px] md:text-xs ${FOCUS} ${
      active
        ? 'border-ritual-red bg-ritual-red text-ritual-white font-bold'
        : 'border-ritual-gray-muted text-ritual-bone font-medium hover:border-ritual-bone'
    }`

  const quickChip = (value: QuickFilter, label: React.ReactNode, className = '') => (
    <button
      type="button"
      aria-pressed={quick === value}
      onClick={() => onQuickChange(value !== 'all' && quick === value ? 'all' : value)}
      className={`${chip(quick === value)} ${className}`}
    >
      {label}
    </button>
  )

  const count = (value: QuickFilter) => pending.filter((e) => matchesQuick(e, value, month)).length

  const searchField = (
    <label className={`flex flex-col gap-1.5 ${MONO}`}>
      {t.filters.searchLabel}
      <input
        type="search"
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder={t.filters.searchPlaceholder}
        className={FIELD}
      />
    </label>
  )

  return (
    <aside aria-label={t.queueLabel} className="flex flex-col md:min-h-0 md:border-r md:border-ritual-mobile-ghost">
      <div className="flex flex-col gap-1.5 px-[18px] pt-[18px] pb-2 md:sr-only">
        <p className="font-label text-ritual-micro tracking-[0.18em] uppercase text-ritual-red-hover">{t.eyebrow}</p>
        <h1 className="font-display text-[40px] leading-none uppercase text-ritual-bone">{t.title}</h1>
        <p className="font-body text-sm text-ritual-gray-light">
          {pending.length} {t.subtitle}
        </p>
      </div>

      <div className="flex flex-col md:gap-3 md:px-6 md:py-5 md:border-b md:border-ritual-mobile-ghost">
        <div className="hidden md:block">{searchField}</div>
        <div
          role="group"
          aria-label={t.filters.groupLabel}
          className="flex gap-2 overflow-x-auto px-[18px] py-2.5 md:flex-wrap md:overflow-visible md:p-0"
        >
          {quickChip(
            'all',
            <>
              <span className="md:hidden">{t.filters.all}</span>
              <span className="hidden md:inline">{t.title}</span> · {count('all')}
            </>
          )}
          {quickChip(
            'cordoba',
            <>
              Córdoba<span className="md:hidden"> · {count('cordoba')}</span>
            </>
          )}
          {quickChip(
            'month',
            <>
              {t.filters.thisMonth}
              <span className="md:hidden"> · {count('month')}</span>
            </>
          )}
          {quickChip('existingArtist', t.filters.existingArtist)}
          {quickChip('newArtist', t.newArtist)}
          <button
            type="button"
            aria-expanded={showFilters}
            onClick={onToggleFilters}
            className={`${chip(showFilters)} md:hidden`}
          >
            {t.filters.more}
          </button>
        </div>
        {showFilters && (
          <div className="grid grid-cols-2 gap-3 px-[18px] pb-2 md:hidden">
            <div className="col-span-2">{searchField}</div>
            <label className={`flex flex-col gap-1.5 ${MONO}`}>
              {t.filters.sourceLabel}
              <select value={source} onChange={(e) => onSourceChange(e.target.value)} className={FIELD}>
                <option value="all">{t.filters.allSources}</option>
                {sources.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label className={`flex flex-col gap-1.5 ${MONO}`}>
              {t.filters.cityLabel}
              <select value={city} onChange={(e) => onCityChange(e.target.value)} className={FIELD}>
                <option value="all">{t.filters.allCities}</option>
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className={`flex flex-col gap-1.5 ${MONO}`}>
              {t.filters.statusLabel}
              <select value={status} onChange={(e) => onStatusChange(e.target.value as StatusFilter)} className={FIELD}>
                <option value="pending">{t.filters.statusPending}</option>
                <option value="matched">{t.filters.statusMatched}</option>
              </select>
            </label>
          </div>
        )}
        <div className="flex flex-col gap-2.5 px-[18px] pb-2.5 md:p-0">
          <label className={`flex flex-col gap-1.5 ${MONO}`}>
            {t.sort.label}
            <select value={sort} onChange={(e) => onSortChange(e.target.value as SortOrder)} className={FIELD}>
              <option value="date">{t.sort.date}</option>
              <option value="sources">{t.sort.sources}</option>
            </select>
          </label>
          <button
            type="button"
            disabled={isPending || bulkShowsCount === 0}
            onClick={onOpenBulk}
            className={`min-h-10 border border-ritual-bone px-3 py-2 font-body text-[13px] font-bold text-ritual-bone hover:bg-ritual-surface-high disabled:opacity-50 ${FOCUS}`}
          >
            {t.bulk.action}
          </button>
        </div>
      </div>

      <ul aria-label={t.queueLabel} className="hidden md:block md:flex-1 md:overflow-y-auto">
        {visible.map((e) => {
          const selected = e.id === currentId
          return (
            <li key={e.id} className="border-b border-ritual-border">
              <button
                type="button"
                aria-current={selected ? 'true' : undefined}
                onClick={() => onSelect(e.id)}
                className={`flex w-full flex-col gap-1 py-3.5 pr-6 pl-[21px] border-l-[3px] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ritual-red-hover ${
                  selected ? 'border-l-ritual-red bg-ritual-surface-high' : 'border-l-transparent hover:bg-ritual-surface'
                }`}
              >
                <strong className="font-body text-[15px] font-bold text-ritual-bone">{e.artist_name}</strong>
                <span className="font-body text-[13px] text-ritual-gray-light">
                  {shortDate(e.starts_at)} · {venueLabel(e.venue_name, e.city) || t.noVenue}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </aside>
  )
}

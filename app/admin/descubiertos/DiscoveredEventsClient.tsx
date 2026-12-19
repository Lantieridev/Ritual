'use client'

import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useDictionary, useLocale } from '@/src/core/i18n/client'
import { routes } from '@/src/core/lib/routes'
import { BottomSheet } from '@/src/core/components/ui/BottomSheet'
import type { bulkApproveDiscoveredAction, reviewDiscoveredEventAction } from './actions'
import {
  TIME_ZONE,
  argentinaDay,
  bulkCandidates,
  discoveryKey,
  draftFor,
  editsFor,
  safeUrl,
  searchUrl,
  sourceCount,
  spotifyUrl,
  venueLabel,
  type DiscoveredEventRow,
  type MatchConfidence,
  type ReviewDraft,
} from './review-data'

export type { DiscoveredEventRow }

type QuickFilter = 'all' | 'cordoba' | 'month' | 'newArtist' | 'existingArtist'
type SortOrder = 'date' | 'sources'
type StatusFilter = 'pending' | 'matched'

const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ritual-red-hover focus-visible:ring-offset-2 focus-visible:ring-offset-ritual-panel'
const MONO = 'font-label text-ritual-micro tracking-[0.18em] uppercase text-ritual-gray-light'
const FIELD = `h-10 w-full min-w-0 px-3 bg-ritual-surface-high border border-ritual-gray-muted font-body text-sm normal-case tracking-normal text-ritual-bone placeholder:text-ritual-gray-text [color-scheme:dark] ${FOCUS}`
const LINK = `inline-flex min-h-6 items-center font-body underline underline-offset-2 text-ritual-bone hover:text-ritual-white ${FOCUS}`

const isCordoba = (row: DiscoveredEventRow) => discoveryKey(row.city) === 'cordoba'

function matchesQuick(row: DiscoveredEventRow, quick: QuickFilter, month: string) {
  if (quick === 'cordoba') return isCordoba(row)
  if (quick === 'month') return row.event_day.startsWith(month)
  if (quick === 'newArtist') return row.is_new_artist
  if (quick === 'existingArtist') return !row.is_new_artist
  return true
}

const CONFIDENCE_TONE: Record<MatchConfidence, string> = {
  exact: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  high: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
  medium: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
}

function ExternalLink({ href, children }: { href: string; children: React.ReactNode }) {
  const newTab = useDictionary().adminDiscovered.check.newTab
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={LINK}>
      {children}
      <span className="sr-only"> ({newTab})</span>
    </a>
  )
}

export function DiscoveredEventsClient({
  initialEvents,
  reviewAction,
  bulkAction,
}: {
  initialEvents: DiscoveredEventRow[]
  reviewAction: typeof reviewDiscoveredEventAction
  bulkAction: typeof bulkApproveDiscoveredAction
}) {
  const t = useDictionary().adminDiscovered
  const intlLocale = useLocale() === 'en' ? 'en-US' : 'es-AR'
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const [events, setEvents] = useState(initialEvents)
  const [search, setSearch] = useState('')
  const [quick, setQuick] = useState<QuickFilter>('all')
  const [status, setStatus] = useState<StatusFilter>('pending')
  const [source, setSource] = useState('all')
  const [city, setCity] = useState('all')
  const [showFilters, setShowFilters] = useState(false)
  const [sort, setSort] = useState<SortOrder>('date')
  const [confirmingBulk, setConfirmingBulk] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [drafts, setDrafts] = useState<Record<string, ReviewDraft>>({})
  const [editingId, setEditingId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const headingRef = useRef<HTMLHeadingElement>(null)
  const emptyRef = useRef<HTMLParagraphElement>(null)
  const focusDetail = useRef(false)

  const now = new Date().toISOString()
  const month = argentinaDay(now).slice(0, 7)
  const pending = events.filter((e) => e.status === 'pending')
  const sources = useMemo(() => Array.from(new Set(events.map((e) => e.source))).sort(), [events])
  const cities = useMemo(
    () => Array.from(new Set(events.map((e) => e.city).filter((c): c is string => Boolean(c)))).sort(),
    [events]
  )

  const query = discoveryKey(search)
  const byDate = (a: DiscoveredEventRow, b: DiscoveredEventRow) => Date.parse(a.starts_at) - Date.parse(b.starts_at)
  const visible = events
    .filter(
      (e) =>
        e.status === status &&
        matchesQuick(e, quick, month) &&
        (source === 'all' || e.source === source) &&
        (city === 'all' || e.city === city) &&
        (!query || discoveryKey(`${e.artist_name} ${e.venue_name ?? ''} ${e.city ?? ''}`).includes(query))
    )
    .sort((a, b) => (sort === 'sources' ? sourceCount(b) - sourceCount(a) : 0) || byDate(a, b))
  const bulk = bulkCandidates(events, new Date(now))
  const index = Math.max(0, visible.findIndex((e) => e.id === selectedId))
  const current: DiscoveredEventRow | undefined = visible[index]
  const draft = current ? drafts[current.id] ?? draftFor(current) : null
  const editing = current !== undefined && editingId === current.id

  // After an action or "next", move focus to the newly shown item so it is announced.
  useEffect(() => {
    if (!focusDetail.current) return
    focusDetail.current = false
    ;(headingRef.current ?? emptyRef.current)?.focus()
  }, [current?.id])

  const goNext = () => {
    if (visible.length < 2) return
    focusDetail.current = true
    setSelectedId(visible[(index + 1) % visible.length].id)
  }

  const review = (approve: boolean) => {
    if (!current || !draft || current.status !== 'pending' || isPending) return
    if (approve && !draft.artist.trim()) return
    const row = current
    const nextId = (visible[index + 1] ?? visible[index - 1])?.id ?? null
    const edits = approve ? editsFor(row, draft) : undefined
    setFeedback(null)
    startTransition(async () => {
      const res = await reviewAction(row.id, approve, edits)
      if (!res.ok) {
        setFeedback(res.editUnavailable ? t.feedback.editUnavailable : `${t.feedback.errorPrefix} ${res.error ?? ''}`)
        return
      }
      focusDetail.current = true
      setSelectedId(nextId)
      setEditingId(null)
      setEvents((prev) => prev.filter((e) => e.id !== row.id))
      setFeedback(approve ? t.feedback.approvedOne : t.feedback.rejectedOne)
      router.refresh()
    })
  }

  const approveConfirmed = () => {
    setConfirmingBulk(false)
    setFeedback(null)
    startTransition(async () => {
      const res = await bulkAction(bulk.ids)
      const approved = new Set(res.approved)
      setEvents((prev) => prev.filter((e) => !approved.has(e.id)))
      setFeedback(
        res.ok
          ? t.bulk.done.replace('{count}', String(approved.size))
          : `${t.feedback.errorPrefix} ${res.error ?? ''}`
      )
      router.refresh()
    })
  }

  // Re-subscribed on every render so the handler always sees the current item.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (confirmingBulk || e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      const target = e.target as HTMLElement | null
      if (target?.closest?.('input, textarea, select, [contenteditable="true"]')) return
      const key = e.key.toLowerCase()
      if (key === 'a') review(true)
      else if (key === 'r') review(false)
      else if (key === 'j') goNext()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const setDraft = (patch: Partial<ReviewDraft>) => {
    if (current && draft) setDrafts((prev) => ({ ...prev, [current.id]: { ...draft, ...patch } }))
  }

  const formatDate = (iso: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(intlLocale, { timeZone: TIME_ZONE, ...options }).format(new Date(iso))

  const clean = (text: string) => text.replace(/[.,]/g, '').replace(/ de /g, ' ')
  const time = (iso: string) => formatDate(iso, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  const shortDate = (iso: string) => clean(formatDate(iso, { day: 'numeric', month: 'short' }))
  const longDate = (iso: string) => {
    const day = clean(formatDate(iso, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))
    return `${day.charAt(0).toUpperCase()}${day.slice(1)} · ${time(iso)}`
  }
  const detectedLabel = (iso: string) =>
    `${t.detected} ${argentinaDay(iso) === argentinaDay(now) ? t.today : shortDate(iso)} ${time(iso)}`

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
      onClick={() => setQuick(value !== 'all' && quick === value ? 'all' : value)}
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
        onChange={(e) => setSearch(e.target.value)}
        placeholder={t.filters.searchPlaceholder}
        className={FIELD}
      />
    </label>
  )

  const sourceUrl = safeUrl(current?.source_url)
  const ticketUrl = safeUrl(current?.ticket_url)
  const venueUrl = safeUrl(current?.venue_website)

  return (
    <div className="flex flex-1 flex-col md:grid md:grid-cols-[minmax(0,440px)_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)] md:flex-none md:h-[calc(100dvh-4.5rem-1px)] md:min-h-[36rem]">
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
              onClick={() => setShowFilters((v) => !v)}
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
                <select value={source} onChange={(e) => setSource(e.target.value)} className={FIELD}>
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
                <select value={city} onChange={(e) => setCity(e.target.value)} className={FIELD}>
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
                <select value={status} onChange={(e) => setStatus(e.target.value as StatusFilter)} className={FIELD}>
                  <option value="pending">{t.filters.statusPending}</option>
                  <option value="matched">{t.filters.statusMatched}</option>
                </select>
              </label>
            </div>
          )}
          <div className="flex flex-col gap-2.5 px-[18px] pb-2.5 md:p-0">
            <label className={`flex flex-col gap-1.5 ${MONO}`}>
              {t.sort.label}
              <select value={sort} onChange={(e) => setSort(e.target.value as SortOrder)} className={FIELD}>
                <option value="date">{t.sort.date}</option>
                <option value="sources">{t.sort.sources}</option>
              </select>
            </label>
            <button
              type="button"
              disabled={isPending || bulk.shows === 0}
              onClick={() => setConfirmingBulk(true)}
              className={`min-h-10 border border-ritual-bone px-3 py-2 font-body text-[13px] font-bold text-ritual-bone hover:bg-ritual-surface-high disabled:opacity-50 ${FOCUS}`}
            >
              {t.bulk.action}
            </button>
          </div>
        </div>

        <ul aria-label={t.queueLabel} className="hidden md:block md:flex-1 md:overflow-y-auto">
          {visible.map((e) => {
            const selected = e.id === current?.id
            return (
              <li key={e.id} className="border-b border-ritual-border">
                <button
                  type="button"
                  aria-current={selected ? 'true' : undefined}
                  onClick={() => setSelectedId(e.id)}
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

      <div className="flex flex-1 flex-col md:min-h-0">
        <div className="flex flex-1 flex-col gap-3 px-[18px] py-2.5 md:min-h-0 md:gap-6 md:overflow-y-auto md:px-12 md:py-8">
          <p
            role="status"
            aria-live="polite"
            className={
              feedback
                ? 'border border-ritual-gray-muted bg-ritual-surface-high px-4 py-3 font-body text-sm text-ritual-bone'
                : 'sr-only'
            }
          >
            {feedback}
          </p>

          {!current || !draft ? (
            <p
              ref={emptyRef}
              tabIndex={-1}
              className={`border border-dashed border-ritual-gray-muted p-10 text-center font-body text-ritual-gray-light ${FOCUS}`}
            >
              {t.empty}
            </p>
          ) : (
            <>
              <article
                aria-labelledby="discovered-title"
                className="flex flex-col gap-3 border border-ritual-gray-muted bg-ritual-surface-high p-[18px] md:gap-6 md:border-0 md:bg-transparent md:p-0"
              >
                <div className="flex items-center justify-between gap-3 md:justify-start">
                  <span className={MONO}>
                    <span className="md:hidden">
                      {index + 1} {t.of} {visible.length} · {current.source}
                    </span>
                    <span className="hidden md:inline">
                      {current.source} · {detectedLabel(current.first_seen_at)}
                    </span>
                  </span>
                  {current.is_new_artist && (
                    <span className="whitespace-nowrap border border-[#e5a52f] px-2 py-[3px] font-label text-ritual-micro uppercase text-[#e5a52f]">
                      {t.newArtist}
                    </span>
                  )}
                </div>

                <h2
                  id="discovered-title"
                  ref={headingRef}
                  tabIndex={-1}
                  className={`font-display text-[30px] leading-[1.05] uppercase text-ritual-bone break-words md:text-[64px] md:leading-none ${FOCUS}`}
                >
                  {draft.artist || current.artist_name}
                </h2>

                {(current.matched_artist || current.matched_venue) && (
                  <div className="flex flex-wrap gap-2" aria-label={t.matchConfidence.artistLinked}>
                    {current.matched_artist && (
                      <span
                        className={`inline-flex items-center gap-1.5 border px-2.5 py-1 font-body text-xs ${CONFIDENCE_TONE[current.matched_artist.confidence]}`}
                      >
                        <span className="font-semibold">{t.matchConfidence.artistLinked}:</span>
                        <span>{current.matched_artist.name}</span>
                        <span aria-hidden>·</span>
                        <span>{t.matchConfidence[current.matched_artist.confidence]}</span>
                      </span>
                    )}
                    {current.matched_venue && (
                      <span
                        className={`inline-flex items-center gap-1.5 border px-2.5 py-1 font-body text-xs ${CONFIDENCE_TONE[current.matched_venue.confidence]}`}
                      >
                        <span className="font-semibold">{t.matchConfidence.venueLinked}:</span>
                        <span>{current.matched_venue.name}</span>
                        <span aria-hidden>·</span>
                        <span>{t.matchConfidence[current.matched_venue.confidence]}</span>
                      </span>
                    )}
                  </div>
                )}

                {!editing && (
                  <dl className="grid grid-cols-[84px_minmax(0,1fr)] gap-y-1.5 font-body text-sm md:hidden">
                    <dt className="text-ritual-gray-light">{t.fields.date}</dt>
                    <dd className="text-ritual-bone">{longDate(`${draft.startsAt}:00-03:00`)}</dd>
                    <dt className="text-ritual-gray-light">{t.fields.venue}</dt>
                    <dd className="text-ritual-bone">{draft.venue || t.noVenue}</dd>
                    <dt className="text-ritual-gray-light">{t.fields.title}</dt>
                    <dd className="text-ritual-gray-light break-words">«{current.raw_title ?? current.artist_name}»</dd>
                  </dl>
                )}

                <fieldset
                  disabled={current.status !== 'pending' || isPending}
                  className={`${editing ? 'grid' : 'hidden'} gap-4 md:grid md:grid-cols-3`}
                >
                  <legend className="sr-only">{t.fields.legend}</legend>
                  <label className={`flex flex-col gap-1.5 ${MONO}`}>
                    {t.fields.artist}
                    <input
                      value={draft.artist}
                      maxLength={120}
                      onChange={(e) => setDraft({ artist: e.target.value })}
                      className={FIELD}
                    />
                  </label>
                  <label className={`flex flex-col gap-1.5 ${MONO}`}>
                    {t.fields.venue}
                    <input
                      value={draft.venue}
                      maxLength={200}
                      onChange={(e) => setDraft({ venue: e.target.value })}
                      className={FIELD}
                    />
                  </label>
                  <label className={`flex flex-col gap-1.5 ${MONO}`}>
                    {t.fields.date}
                    <input
                      type="datetime-local"
                      value={draft.startsAt}
                      onChange={(e) => e.target.value && setDraft({ startsAt: e.target.value })}
                      className={FIELD}
                    />
                  </label>
                </fieldset>

                <div className="flex flex-wrap items-center gap-x-2 text-[13px] md:hidden">
                  {sourceUrl && <ExternalLink href={sourceUrl}>{t.sourceLink}</ExternalLink>}
                  {ticketUrl && (
                    <>
                      <span aria-hidden className="text-ritual-gray-muted">·</span>
                      <ExternalLink href={ticketUrl}>{t.ticketLink}</ExternalLink>
                    </>
                  )}
                  {current.status === 'pending' && (
                    <>
                      <span aria-hidden className="text-ritual-gray-muted">·</span>
                      <button
                        type="button"
                        aria-expanded={editing}
                        onClick={() => setEditingId(editing ? null : current.id)}
                        className={LINK}
                      >
                        {editing ? t.doneEditing : t.edit}
                      </button>
                    </>
                  )}
                </div>

                <div className="hidden md:flex flex-col gap-2 border border-ritual-mobile-ghost px-5 py-4 text-sm">
                  <span className={MONO}>{t.originalTitle}</span>
                  <span className="font-body text-ritual-bone break-words">«{current.raw_title ?? current.artist_name}»</span>
                  <div className="flex flex-wrap gap-4">
                    {sourceUrl && <ExternalLink href={sourceUrl}>{t.sourceLink}</ExternalLink>}
                    {ticketUrl && (
                      <ExternalLink href={ticketUrl}>
                        {t.ticketsOn} {current.source.charAt(0).toUpperCase() + current.source.slice(1)}
                      </ExternalLink>
                    )}
                  </div>
                </div>
              </article>

              <section
                aria-labelledby="discovered-check"
                className="flex flex-col gap-2 border border-ritual-mobile-ghost px-[18px] py-3.5 text-[13px] md:px-5 md:py-4 md:text-sm"
              >
                <h3 id="discovered-check" className={MONO}>
                  {t.check.title}
                </h3>
                <ul className="flex flex-wrap gap-x-4 gap-y-1">
                  {sourceUrl && (
                    <li>
                      <ExternalLink href={sourceUrl}>{t.check.originalPage}</ExternalLink>
                    </li>
                  )}
                  {ticketUrl && (
                    <li>
                      <ExternalLink href={ticketUrl}>{t.check.ticketing}</ExternalLink>
                    </li>
                  )}
                  <li>
                    <ExternalLink href={searchUrl(draft)}>{t.check.google}</ExternalLink>
                  </li>
                  {current.spotify_id && (
                    <li>
                      <ExternalLink href={spotifyUrl(current.spotify_id)}>{t.check.spotify}</ExternalLink>
                    </li>
                  )}
                  {venueUrl && (
                    <li>
                      <ExternalLink href={venueUrl}>{t.check.venueAgenda}</ExternalLink>
                    </li>
                  )}
                </ul>
                {current.other_sources.length > 0 && (
                  <p className="font-body font-bold text-emerald-400">
                    ✓ {t.check.confirmedBy.replace('{count}', String(current.other_sources.length + 1))}:{' '}
                    {(current.sources && current.sources.length > 0
                      ? current.sources
                      : [
                          { source: current.source, source_url: current.source_url },
                          ...current.other_sources.map((s) => ({ source: s, source_url: '' })),
                        ]
                    ).map((s, idx) => {
                      const url = safeUrl(s.source_url)
                      return (
                        <span key={`${s.source}-${idx}`}>
                          {idx > 0 && ', '}
                          {url ? <ExternalLink href={url}>{s.source}</ExternalLink> : s.source}
                        </span>
                      )
                    })}
                  </p>
                )}
              </section>

              <p className="font-body text-xs text-ritual-gray-light md:text-sm">
                {current.catalogue_event_id ? (
                  <>
                    {t.check.inCatalogue}{' '}
                    <Link href={routes.events.detail(current.catalogue_event_id)} className={LINK}>
                      {t.check.viewEvent}
                    </Link>
                  </>
                ) : (
                  t.check.noMatch
                )}
              </p>
            </>
          )}
        </div>

        {current?.status === 'pending' && (
          <div className="sticky bottom-0 grid grid-cols-2 gap-2.5 border-t border-ritual-mobile-ghost bg-ritual-panel px-[18px] pt-3.5 pb-[calc(env(safe-area-inset-bottom)+22px)] md:static md:flex md:gap-3 md:border-0 md:px-12 md:pt-3 md:pb-8">
            <button
              type="button"
              disabled={isPending}
              onClick={() => review(false)}
              aria-keyshortcuts="R"
              className={`min-h-[52px] md:order-2 md:min-h-12 md:px-7 border border-ritual-bone font-body text-[15px] font-bold text-ritual-bone motion-safe:transition-colors hover:bg-ritual-surface-high disabled:opacity-50 ${FOCUS}`}
            >
              {t.actions.reject}
              <kbd aria-hidden className="ml-1.5 hidden font-label opacity-80 md:inline">R</kbd>
            </button>
            <button
              type="button"
              disabled={isPending || !draft?.artist.trim()}
              onClick={() => review(true)}
              aria-keyshortcuts="A"
              className={`min-h-[52px] md:order-1 md:min-h-12 md:px-7 bg-ritual-red font-body text-[15px] font-bold text-ritual-white motion-safe:transition-[filter] hover:brightness-110 disabled:opacity-50 ${FOCUS}`}
            >
              {t.actions.approve}
              <kbd aria-hidden className="ml-1.5 hidden font-label opacity-80 md:inline">A</kbd>
            </button>
            <button
              type="button"
              disabled={visible.length < 2}
              onClick={goNext}
              aria-keyshortcuts="J"
              className={`hidden md:order-3 md:block md:min-h-12 md:px-5 font-body text-sm font-medium text-ritual-gray-light hover:text-ritual-bone disabled:opacity-50 ${FOCUS}`}
            >
              {t.actions.next}
              <kbd aria-hidden className="ml-1.5 font-label">J</kbd>
            </button>
          </div>
        )}
      </div>

      <BottomSheet open={confirmingBulk} onClose={() => setConfirmingBulk(false)} title={t.bulk.title}>
        <p className="mt-3 font-body text-sm text-ritual-bone">{t.bulk.body.replace('{count}', String(bulk.shows))}</p>
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setConfirmingBulk(false)}
            className={`min-h-12 border border-ritual-bone font-body text-[15px] font-bold text-ritual-bone ${FOCUS}`}
          >
            {t.bulk.cancel}
          </button>
          <button
            type="button"
            onClick={approveConfirmed}
            className={`min-h-12 bg-ritual-red font-body text-[15px] font-bold text-ritual-white ${FOCUS}`}
          >
            {t.bulk.confirm.replace('{count}', String(bulk.shows))}
          </button>
        </div>
      </BottomSheet>
    </div>
  )
}

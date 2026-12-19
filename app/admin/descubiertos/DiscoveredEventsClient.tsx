'use client'

import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useDictionary, useLocale } from '@/src/core/i18n/client'
import type { bulkApproveDiscoveredAction, reviewDiscoveredEventAction } from './actions'
import {
  TIME_ZONE,
  argentinaDay,
  bulkCandidates,
  discoveryKey,
  draftFor,
  editsFor,
  sourceCount,
  type DiscoveredEventRow,
  type ReviewDraft,
} from './review-data'
import {
  FOCUS,
  matchesQuick,
  type QuickFilter,
  type SortOrder,
  type StatusFilter,
} from './discovered-styles'
import { DiscoveredFiltersSidebar } from './DiscoveredFiltersSidebar'
import { DiscoveredEventDetail } from './DiscoveredEventDetail'
import { BulkApproveSheet } from './BulkApproveSheet'

export type { DiscoveredEventRow }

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

  return (
    <div className="flex flex-1 flex-col md:grid md:grid-cols-[minmax(0,440px)_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)] md:flex-none md:h-[calc(100dvh-4.5rem-1px)] md:min-h-[36rem]">
      <DiscoveredFiltersSidebar
        pending={pending}
        visible={visible}
        currentId={current?.id}
        month={month}
        search={search}
        onSearchChange={setSearch}
        quick={quick}
        onQuickChange={setQuick}
        status={status}
        onStatusChange={setStatus}
        source={source}
        onSourceChange={setSource}
        sources={sources}
        city={city}
        onCityChange={setCity}
        cities={cities}
        showFilters={showFilters}
        onToggleFilters={() => setShowFilters((v) => !v)}
        sort={sort}
        onSortChange={setSort}
        isPending={isPending}
        bulkShowsCount={bulk.shows}
        onOpenBulk={() => setConfirmingBulk(true)}
        onSelect={setSelectedId}
        shortDate={shortDate}
      />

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
            <DiscoveredEventDetail
              current={current}
              draft={draft}
              index={index}
              visibleCount={visible.length}
              editing={editing}
              isPending={isPending}
              headingRef={headingRef}
              detectedLabel={detectedLabel}
              longDate={longDate}
              onDraftChange={setDraft}
              onToggleEdit={() => setEditingId(editing ? null : current.id)}
            />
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

      <BulkApproveSheet
        open={confirmingBulk}
        showsCount={bulk.shows}
        onClose={() => setConfirmingBulk(false)}
        onConfirm={approveConfirmed}
      />
    </div>
  )
}

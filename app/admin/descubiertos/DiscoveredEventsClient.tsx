'use client'

import { useEffect, useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useDictionary, useLocale } from '@/src/core/i18n/client'
import { routes } from '@/src/core/lib/routes'
import {
  bulkReviewDiscoveredEventsAction,
  reviewDiscoveredEventAction,
} from './actions'

export interface DiscoveredEventRow {
  id: string
  artist_name: string
  venue_name: string | null
  city: string | null
  starts_at: string
  event_day: string
  ticket_url: string | null
  source: string
  source_url: string
  status: 'pending' | 'matched' | 'approved' | 'rejected'
  matched_event_id: string | null
}

type StatusFilter = 'pending' | 'matched' | 'all'
type BulkActionType = 'approve' | 'reject'

export function DiscoveredEventsClient({
  initialEvents,
}: {
  initialEvents: DiscoveredEventRow[]
}) {
  const dict = useDictionary()
  const locale = useLocale()
  const t = dict.adminDiscovered
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const [events, setEvents] = useState<DiscoveredEventRow[]>(initialEvents)
  const [search, setSearch] = useState('')
  const [sourceFilter, setSourceFilter] = useState('all')
  const [cityFilter, setCityFilter] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('pending')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [confirmBulk, setConfirmBulk] = useState<BulkActionType | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  useEffect(() => {
    if (!confirmBulk) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setConfirmBulk(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [confirmBulk])

  const sources = useMemo(
    () => Array.from(new Set(events.map((e) => e.source))).sort(),
    [events]
  )

  const cities = useMemo(
    () =>
      Array.from(
        new Set(events.map((e) => e.city).filter((c): c is string => Boolean(c)))
      ).sort(),
    [events]
  )

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase()
    return events.filter((ev) => {
      if (statusFilter !== 'all' && ev.status !== statusFilter) return false
      if (sourceFilter !== 'all' && ev.source !== sourceFilter) return false
      if (cityFilter !== 'all' && ev.city !== cityFilter) return false
      if (dateFrom && ev.event_day < dateFrom) return false
      if (dateTo && ev.event_day > dateTo) return false
      if (q) {
        const haystack = [ev.artist_name, ev.venue_name ?? '', ev.city ?? '', ev.source]
          .join(' ')
          .toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })
  }, [events, statusFilter, sourceFilter, cityFilter, dateFrom, dateTo, search])

  const visiblePendingIds = useMemo(
    () => filteredEvents.filter((e) => e.status === 'pending').map((e) => e.id),
    [filteredEvents]
  )

  const allVisiblePendingSelected =
    visiblePendingIds.length > 0 &&
    visiblePendingIds.every((id) => selectedIds.includes(id))

  const toggleSelectAll = () => {
    if (allVisiblePendingSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visiblePendingIds.includes(id)))
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visiblePendingIds])))
    }
  }

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  const clearFilters = () => {
    setSearch('')
    setSourceFilter('all')
    setCityFilter('all')
    setDateFrom('')
    setDateTo('')
    setStatusFilter('pending')
  }

  const handleSingleReview = (id: string, approve: boolean) => {
    setFeedback(null)
    startTransition(async () => {
      const res = await reviewDiscoveredEventAction(id, approve)
      if (!res.ok) {
        setFeedback(`${t.feedback.errorPrefix} ${res.error ?? 'Unknown error'}`)
        return
      }
      setEvents((prev) =>
        prev.map((ev) =>
          ev.id === id
            ? {
                ...ev,
                status: approve ? 'approved' : 'rejected',
                matched_event_id: res.eventId ?? ev.matched_event_id,
              }
            : ev
        )
      )
      setSelectedIds((prev) => prev.filter((x) => x !== id))
      setFeedback(approve ? t.feedback.approvedOne : t.feedback.rejectedOne)
      router.refresh()
    })
  }

  const handleConfirmBulk = () => {
    if (!confirmBulk || selectedIds.length === 0) return
    const approve = confirmBulk === 'approve'
    const idsToProcess = [...selectedIds]
    setConfirmBulk(null)
    setFeedback(null)

    startTransition(async () => {
      const res = await bulkReviewDiscoveredEventsAction(idsToProcess, approve)
      const failedSet = new Set(res.failed.map((f) => f.id))
      setEvents((prev) =>
        prev.map((ev) =>
          idsToProcess.includes(ev.id) && !failedSet.has(ev.id)
            ? { ...ev, status: approve ? 'approved' : 'rejected' }
            : ev
        )
      )
      setSelectedIds((prev) => prev.filter((id) => failedSet.has(id)))
      if (res.failed.length > 0) {
        setFeedback(`${t.feedback.errorPrefix} ${res.failed[0].error}`)
      } else {
        setFeedback(t.feedback.bulkDone)
      }
      router.refresh()
    })
  }

  const formatDay = (isoDay: string) => {
    const [y, m, d] = isoDay.split('-').map(Number)
    if (!y || !m || !d) return isoDay
    return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'es-AR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(Date.UTC(y, m - 1, d, 12, 0, 0)))
  }

  const selectedEvents = events.filter((ev) => selectedIds.includes(ev.id))

  return (
    <div className="space-y-6">
      {/* Filters */}
      <section
        aria-label={t.filters.searchLabel}
        className="bg-ritual-panel border border-ritual-border-subtle p-4 md:p-6 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="lg:col-span-2">
            <label
              htmlFor="discovered-search"
              className="block font-label text-ritual-micro tracking-[0.14em] text-ritual-gray-text uppercase mb-2"
            >
              {t.filters.searchLabel}
            </label>
            <input
              id="discovered-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.filters.searchPlaceholder}
              className="w-full bg-ritual-bg border border-ritual-border-subtle px-3 py-2 font-body text-sm text-ritual-bone placeholder:text-ritual-gray-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ritual-red-hover"
            />
          </div>

          <div>
            <label
              htmlFor="discovered-source"
              className="block font-label text-ritual-micro tracking-[0.14em] text-ritual-gray-text uppercase mb-2"
            >
              {t.filters.sourceLabel}
            </label>
            <select
              id="discovered-source"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="w-full bg-ritual-bg border border-ritual-border-subtle px-3 py-2 font-body text-sm text-ritual-bone focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ritual-red-hover"
            >
              <option value="all">{t.filters.allSources}</option>
              {sources.map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="discovered-city"
              className="block font-label text-ritual-micro tracking-[0.14em] text-ritual-gray-text uppercase mb-2"
            >
              {t.filters.cityLabel}
            </label>
            <select
              id="discovered-city"
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              className="w-full bg-ritual-bg border border-ritual-border-subtle px-3 py-2 font-body text-sm text-ritual-bone focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ritual-red-hover"
            >
              <option value="all">{t.filters.allCities}</option>
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="discovered-status"
              className="block font-label text-ritual-micro tracking-[0.14em] text-ritual-gray-text uppercase mb-2"
            >
              {t.filters.statusLabel}
            </label>
            <select
              id="discovered-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="w-full bg-ritual-bg border border-ritual-border-subtle px-3 py-2 font-body text-sm text-ritual-bone focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ritual-red-hover"
            >
              <option value="pending">{t.filters.statusPending}</option>
              <option value="matched">{t.filters.statusMatched}</option>
              <option value="all">{t.filters.statusAll}</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label
              htmlFor="discovered-date-from"
              className="block font-label text-ritual-micro tracking-[0.14em] text-ritual-gray-text uppercase mb-1"
            >
              {t.filters.dateFromLabel}
            </label>
            <input
              id="discovered-date-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="bg-ritual-bg border border-ritual-border-subtle px-3 py-1.5 font-body text-sm text-ritual-bone focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ritual-red-hover"
            />
          </div>

          <div>
            <label
              htmlFor="discovered-date-to"
              className="block font-label text-ritual-micro tracking-[0.14em] text-ritual-gray-text uppercase mb-1"
            >
              {t.filters.dateToLabel}
            </label>
            <input
              id="discovered-date-to"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="bg-ritual-bg border border-ritual-border-subtle px-3 py-1.5 font-body text-sm text-ritual-bone focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ritual-red-hover"
            />
          </div>

          <button
            type="button"
            onClick={clearFilters}
            className="font-label text-ritual-micro tracking-[0.14em] uppercase px-3 py-2 border border-ritual-border-subtle text-ritual-gray-light-2 hover:text-ritual-bone hover:border-ritual-bone transition-colors"
          >
            {t.filters.clearFilters}
          </button>
        </div>
      </section>

      {/* Bulk action bar */}
      {selectedIds.length > 0 && (
        <div className="bg-ritual-panel border border-ritual-red-hover/50 px-4 py-3 flex flex-wrap items-center justify-between gap-4">
          <p className="font-dense text-sm uppercase text-ritual-bone">
            {selectedIds.length} {t.actions.selectedCount}
          </p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={isPending}
              onClick={() => setConfirmBulk('approve')}
              className="font-dense text-xs uppercase px-4 py-2 bg-emerald-700 hover:bg-emerald-600 text-white disabled:opacity-50 transition-colors"
            >
              {t.actions.bulkApprove}
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => setConfirmBulk('reject')}
              className="font-dense text-xs uppercase px-4 py-2 bg-ritual-red hover:bg-ritual-red-hover text-white disabled:opacity-50 transition-colors"
            >
              {t.actions.bulkReject}
            </button>
          </div>
        </div>
      )}

      {/* Status feedback */}
      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className="border border-ritual-border-subtle bg-ritual-panel px-4 py-3 font-body text-sm text-ritual-bone"
        >
          {feedback}
        </div>
      )}

      {/* Table */}
      {filteredEvents.length === 0 ? (
        <div className="border border-dashed border-ritual-border-subtle p-12 text-center">
          <p className="font-dense text-ritual-gray-light-2 uppercase">{t.empty}</p>
        </div>
      ) : (
        <div className="bg-ritual-surface border border-ritual-border overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-ritual-panel border-b border-ritual-border-subtle">
              <tr>
                <th className="px-4 py-4 w-10">
                  <input
                    type="checkbox"
                    aria-label={t.table.selectAll}
                    checked={allVisiblePendingSelected}
                    disabled={visiblePendingIds.length === 0 || isPending}
                    onChange={toggleSelectAll}
                    className="h-4 w-4 accent-ritual-red-hover"
                  />
                </th>
                <th className="px-4 py-4 font-label text-ritual-micro tracking-[0.14em] text-ritual-gray-text uppercase">
                  {t.table.artist}
                </th>
                <th className="px-4 py-4 font-label text-ritual-micro tracking-[0.14em] text-ritual-gray-text uppercase">
                  {t.table.venueCity}
                </th>
                <th className="px-4 py-4 font-label text-ritual-micro tracking-[0.14em] text-ritual-gray-text uppercase">
                  {t.table.date}
                </th>
                <th className="px-4 py-4 font-label text-ritual-micro tracking-[0.14em] text-ritual-gray-text uppercase">
                  {t.table.links}
                </th>
                <th className="px-4 py-4 font-label text-ritual-micro tracking-[0.14em] text-ritual-gray-text uppercase text-right">
                  {t.table.actions}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ritual-border-subtle">
              {filteredEvents.map((ev) => {
                const isRowPending = ev.status === 'pending'
                const isSelected = selectedIds.includes(ev.id)
                return (
                  <tr key={ev.id} className="hover:bg-ritual-bg transition-colors">
                    <td className="px-4 py-4">
                      {isRowPending ? (
                        <input
                          type="checkbox"
                          aria-label={`${t.table.selectRow} ${ev.artist_name}`}
                          checked={isSelected}
                          disabled={isPending}
                          onChange={() => toggleSelectRow(ev.id)}
                          className="h-4 w-4 accent-ritual-red-hover"
                        />
                      ) : null}
                    </td>
                    <td className="px-4 py-4">
                      <p className="font-dense font-extrabold text-ritual-bone uppercase">
                        {ev.artist_name}
                      </p>
                      <p className="font-label text-ritual-micro text-ritual-gray-text uppercase mt-1">
                        {ev.source}
                      </p>
                    </td>
                    <td className="px-4 py-4">
                      <p className="font-body text-sm text-ritual-bone">
                        {ev.venue_name ?? t.table.noVenue}
                      </p>
                      <p className="font-label text-ritual-micro text-ritual-gray-light-2">
                        {ev.city ?? t.table.noCity}
                      </p>
                    </td>
                    <td className="px-4 py-4 font-body text-sm text-ritual-bone whitespace-nowrap">
                      {formatDay(ev.event_day)}
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-wrap items-center gap-3">
                        <a
                          href={ev.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-label text-ritual-micro uppercase tracking-[0.08em] text-ritual-red-hover hover:underline"
                        >
                          {t.table.sourceLink}
                        </a>
                        {ev.ticket_url && (
                          <a
                            href={ev.ticket_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-label text-ritual-micro uppercase tracking-[0.08em] text-ritual-bone hover:underline"
                          >
                            {t.table.ticketLink}
                          </a>
                        )}
                        {ev.matched_event_id && (
                          <Link
                            href={routes.events.detail(ev.matched_event_id)}
                            className="font-label text-ritual-micro uppercase tracking-[0.08em] text-emerald-400 hover:underline"
                          >
                            {t.table.matchedLink}
                          </Link>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-4 text-right whitespace-nowrap">
                      {isRowPending ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleSingleReview(ev.id, true)}
                            className="font-dense text-xs uppercase px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white disabled:opacity-50 transition-colors"
                          >
                            {t.actions.approve}
                          </button>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleSingleReview(ev.id, false)}
                            className="font-dense text-xs uppercase px-3 py-1.5 bg-ritual-red hover:bg-ritual-red-hover text-white disabled:opacity-50 transition-colors"
                          >
                            {t.actions.reject}
                          </button>
                        </div>
                      ) : (
                        <span className="font-label text-ritual-micro uppercase text-ritual-gray-text">
                          {ev.status}
                        </span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Bulk confirmation modal */}
      {confirmBulk && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="bg-ritual-panel border border-ritual-border max-w-md w-full p-6 space-y-4">
            <h2
              id="bulk-confirm-title"
              className="font-display text-2xl uppercase text-ritual-bone"
            >
              {confirmBulk === 'approve'
                ? t.actions.confirmApproveTitle
                : t.actions.confirmRejectTitle}
            </h2>
            <p className="font-body text-sm text-ritual-gray-light-2">
              {confirmBulk === 'approve'
                ? t.actions.confirmApproveBody
                : t.actions.confirmRejectBody}
            </p>
            <ul className="max-h-40 overflow-y-auto space-y-1 border border-ritual-border-subtle bg-ritual-bg p-3">
              {selectedEvents.map((ev) => (
                <li key={ev.id} className="font-dense text-xs uppercase text-ritual-bone">
                  {ev.artist_name} — {ev.event_day}
                </li>
              ))}
            </ul>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmBulk(null)}
                className="font-dense text-xs uppercase px-4 py-2 border border-ritual-border-subtle text-ritual-bone hover:border-ritual-bone"
              >
                {t.actions.cancelButton}
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleConfirmBulk}
                className="font-dense text-xs uppercase px-4 py-2 bg-ritual-red hover:bg-ritual-red-hover text-white disabled:opacity-50"
              >
                {isPending ? t.actions.processing : t.actions.confirmButton}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

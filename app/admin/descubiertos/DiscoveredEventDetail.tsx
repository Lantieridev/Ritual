'use client'

import Link from 'next/link'
import { useDictionary } from '@/src/core/i18n/client'
import { routes } from '@/src/core/lib/routes'
import { safeUrl, searchUrl, spotifyUrl, type DiscoveredEventRow, type ReviewDraft } from './review-data'
import { ExternalLink, FIELD, FOCUS, LINK, MONO } from './discovered-styles'

interface DiscoveredEventDetailProps {
  current: DiscoveredEventRow
  draft: ReviewDraft
  index: number
  visibleCount: number
  editing: boolean
  isPending: boolean
  headingRef: React.RefObject<HTMLHeadingElement | null>
  detectedLabel: (iso: string) => string
  longDate: (iso: string) => string
  onDraftChange: (patch: Partial<ReviewDraft>) => void
  onToggleEdit: () => void
}

export function DiscoveredEventDetail({
  current,
  draft,
  index,
  visibleCount,
  editing,
  isPending,
  headingRef,
  detectedLabel,
  longDate,
  onDraftChange,
  onToggleEdit,
}: DiscoveredEventDetailProps) {
  const t = useDictionary().adminDiscovered
  const sourceUrl = safeUrl(current.source_url)
  const ticketUrl = safeUrl(current.ticket_url)
  const venueUrl = safeUrl(current.venue_website)

  return (
    <>
      <article
        aria-labelledby="discovered-title"
        className="flex flex-col gap-3 border border-ritual-gray-muted bg-ritual-surface-high p-[18px] md:gap-6 md:border-0 md:bg-transparent md:p-0"
      >
        <div className="flex items-center justify-between gap-3 md:justify-start">
          <span className={MONO}>
            <span className="md:hidden">
              {index + 1} {t.of} {visibleCount} · {current.source}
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
              onChange={(e) => onDraftChange({ artist: e.target.value })}
              className={FIELD}
            />
          </label>
          <label className={`flex flex-col gap-1.5 ${MONO}`}>
            {t.fields.venue}
            <input
              value={draft.venue}
              maxLength={200}
              onChange={(e) => onDraftChange({ venue: e.target.value })}
              className={FIELD}
            />
          </label>
          <label className={`flex flex-col gap-1.5 ${MONO}`}>
            {t.fields.date}
            <input
              type="datetime-local"
              value={draft.startsAt}
              onChange={(e) => e.target.value && onDraftChange({ startsAt: e.target.value })}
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
              <button type="button" aria-expanded={editing} onClick={onToggleEdit} className={LINK}>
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
  )
}

'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { setTicketStatus, type TicketStatus } from '@/src/domains/events/attendance-actions'
import type { TicketNudgeItem } from '@/src/domains/events/ticket-nudges'
import { useDictionary } from '@/src/core/i18n'
import { safeHref } from '@/src/core/lib/validation'

interface TicketNudgeBannerProps {
  items: TicketNudgeItem[]
}

const DISMISS_PREFIX = 'ritual:ticket-nudge-dismissed:'

export function TicketNudgeBanner({ items }: TicketNudgeBannerProps) {
  const t = useDictionary()
  const [dismissedIds, setDismissedIds] = useState<Record<string, boolean>>(() => {
    if (typeof window === 'undefined') return {}
    const initial: Record<string, boolean> = {}
    for (const item of items) {
      if (window.sessionStorage.getItem(`${DISMISS_PREFIX}${item.id}`) === '1') {
        initial[item.id] = true
      }
    }
    return initial
  })
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [, startTransition] = useTransition()

  const activeItem = items.find((item) => !dismissedIds[item.id])
  if (!activeItem) return null

  function dismissForSession(id: string) {
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(`${DISMISS_PREFIX}${id}`, '1')
    }
    setDismissedIds((prev) => ({ ...prev, [id]: true }))
  }

  function handleStatus(id: string, status: TicketStatus) {
    if (pendingId) return
    setPendingId(id)
    setError(null)
    startTransition(async () => {
      const result = await setTicketStatus(id, status)
      if (result.error) {
        setError(result.error)
      } else {
        dismissForSession(id)
      }
      setPendingId(null)
    })
  }

  const isPending = pendingId === activeItem.id
  const safeTicketUrl = safeHref(activeItem.ticketUrl)

  return (
    <section
      aria-label={activeItem.isSaleOpen ? t.tickets.saleOpenTitle : t.tickets.nudgeTitle}
      className={`border px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
        activeItem.isSaleOpen
          ? 'border-ritual-red bg-ritual-red/10'
          : 'border-ritual-border bg-ritual-surface/60'
      }`}
    >
      <div className="min-w-0">
        <p className="font-label text-ritual-micro tracking-[0.14em] uppercase text-ritual-red">
          {activeItem.isSaleOpen ? t.tickets.saleOpenTitle : t.tickets.nudgeTitle}
        </p>
        <p className="font-body text-sm text-ritual-bone truncate">
          <Link href={`/events/${activeItem.id}`} className="hover:underline">
            {activeItem.name}
          </Link>
        </p>
        {error && (
          <p role="alert" className="mt-1 font-label text-xs text-ritual-red-hover">
            {error}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {safeTicketUrl && (
          <a
            href={safeTicketUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 bg-ritual-red text-ritual-bone font-label text-ritual-micro tracking-[0.14em] uppercase hover:bg-ritual-red-hover transition-colors"
          >
            {t.tickets.buyNowCta}
          </a>
        )}
        <button
          type="button"
          disabled={isPending}
          onClick={() => handleStatus(activeItem.id, 'bought')}
          className="px-3 py-1.5 border border-ritual-border text-ritual-bone font-label text-ritual-micro tracking-[0.14em] uppercase hover:border-ritual-red transition-colors disabled:opacity-50"
        >
          {t.tickets.markBought}
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => handleStatus(activeItem.id, 'sold_out')}
          className="px-3 py-1.5 border border-ritual-border text-ritual-gray-text font-label text-ritual-micro tracking-[0.14em] uppercase hover:text-ritual-bone transition-colors disabled:opacity-50"
        >
          {t.tickets.markSoldOut}
        </button>
        <button
          type="button"
          aria-label={t.tickets.dismiss}
          onClick={() => dismissForSession(activeItem.id)}
          className="px-2 py-1.5 text-ritual-gray-text hover:text-ritual-bone font-label text-xs"
        >
          ×
        </button>
      </div>
    </section>
  )
}

import { isPastEvent } from '@/src/core/lib/dates'
import type { EventWithAttendance } from '@/src/domains/events/service'

export type TicketStatus = 'none' | 'to_buy' | 'bought' | 'sold_out'

export interface TicketNudgeItem {
  id: string
  name: string
  date: string | null
  ticketUrl: string | null
  onSaleAt: string | null
  isSaleOpen: boolean
}

export function buildTicketNudges(
  events: EventWithAttendance[],
  now: Date = new Date()
): TicketNudgeItem[] {
  const nowMs = now.getTime()

  const items: TicketNudgeItem[] = []
  for (const ev of events) {
    if (isPastEvent(ev.date, now)) continue
    const att = ev.attendance?.[0] as
      | { ticket_status?: TicketStatus; on_sale_at?: string | null }
      | undefined
    if (!att || att.ticket_status !== 'to_buy') continue

    const onSaleAt = att.on_sale_at ?? null
    const onSaleMs = onSaleAt ? new Date(onSaleAt).getTime() : Number.NaN
    const isSaleOpen = Number.isFinite(onSaleMs) && onSaleMs <= nowMs

    items.push({
      id: ev.id,
      name: ev.name ?? '',
      date: ev.date,
      ticketUrl: ev.ticket_url ?? null,
      onSaleAt,
      isSaleOpen,
    })
  }

  items.sort((a, b) => {
    if (a.isSaleOpen !== b.isSaleOpen) return a.isSaleOpen ? -1 : 1
    const aMs = a.date ? new Date(a.date).getTime() : Number.MAX_SAFE_INTEGER
    const bMs = b.date ? new Date(b.date).getTime() : Number.MAX_SAFE_INTEGER
    return aMs - bMs
  })

  return items
}

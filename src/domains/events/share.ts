import type { EventWithRelations } from '@/src/core/types'
import { formatDate } from '@/src/core/lib/utils'

/** Prefilled text a user sends to friends ("voy a ver X, venís?"). */
export function buildShowShareMessage(event: EventWithRelations, url: string): string {
  const title = event.name || event.lineups?.[0]?.artists?.name || 'Recital'
  const venue = event.venues ? [event.venues.name, event.venues.city].filter(Boolean).join(', ') : ''
  const lines = [`Voy a ver ${title}. ¿Venís?`, formatDate(event.date)]
  if (venue) lines.push(venue)
  lines.push(url)
  return lines.join('\n')
}

export function buildWhatsAppShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`
}

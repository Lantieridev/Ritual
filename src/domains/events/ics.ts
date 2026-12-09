import type { EventWithRelations } from '@/src/core/types'
import { hasTimeOfDay, isTimeKnown, toDateOnly } from '@/src/core/lib/dates'

const SHOW_DURATION_MS = 3 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

function escapeText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
}

/** Folds a content line at 75 octets, continuing with a single leading space (RFC 5545). */
function foldLine(line: string): string {
  const encoder = new TextEncoder()
  if (encoder.encode(line).length <= 75) return line
  const parts: string[] = []
  let current = ''
  let limit = 75
  for (const char of line) {
    if (encoder.encode(current + char).length > limit) {
      parts.push(current)
      current = char
      limit = 74
    } else {
      current += char
    }
  }
  parts.push(current)
  return parts.join('\r\n ')
}

function utcStamp(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
}

function compactDate(dateOnly: string): string {
  return dateOnly.replace(/-/g, '')
}

function nextDay(dateOnly: string): string {
  const [y, m, d] = dateOnly.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d) + DAY_MS).toISOString().slice(0, 10)
}

function eventTitle(event: EventWithRelations): string {
  return event.name || event.lineups?.[0]?.artists?.name || 'Recital'
}

/** Builds an iCalendar (.ics) document for a single show. */
export function buildEventIcs(event: EventWithRelations, url: string, now: Date = new Date()): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Ritual//Event//ES',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${event.id}@ritual`,
    `DTSTAMP:${utcStamp(now)}`,
  ]

  const allDay = isBareDate(event.date) || !hasTimeOfDay(event.date) || !isTimeKnown(event.time_known)
  if (allDay) {
    const day = toDateOnly(event.date)
    lines.push(`DTSTART;VALUE=DATE:${compactDate(day)}`, `DTEND;VALUE=DATE:${compactDate(nextDay(day))}`)
  } else {
    const start = new Date(event.date)
    lines.push(`DTSTART:${utcStamp(start)}`, `DTEND:${utcStamp(new Date(start.getTime() + SHOW_DURATION_MS))}`)
  }

  lines.push(`SUMMARY:${escapeText(eventTitle(event))}`)

  if (event.venues) {
    const location = [event.venues.name, event.venues.city].filter(Boolean).join(', ')
    if (location) lines.push(`LOCATION:${escapeText(location)}`)
  }

  const lineup = (event.lineups ?? []).map((row) => row.artists.name).filter(Boolean)
  const description = [lineup.length > 0 ? lineup.join(', ') : null, url].filter(Boolean).join('\n')
  lines.push(`DESCRIPTION:${escapeText(description)}`, `URL:${url}`)

  lines.push(
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeText(eventTitle(event))}`,
    'TRIGGER:-P1D',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  )

  return lines.map(foldLine).join('\r\n') + '\r\n'
}

function isBareDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value)
}

export function icsFileName(event: EventWithRelations): string {
  const slug = eventTitle(event)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `${slug || 'ritual-show'}.ics`
}
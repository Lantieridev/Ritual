import { todayDateOnly, toDateOnly } from '@/src/core/lib/dates'
import type { EventWithAttendance } from './service'

export const ON_THIS_DAY_LIMIT = 3

export interface OnThisDayItem {
  event: EventWithAttendance
  yearsAgo: number
}

/**
 * Shows the user attended on today's month/day in an earlier year, using the
 * Argentina calendar day. Most recent first.
 */
export function pickOnThisDay(
  events: EventWithAttendance[],
  now: Date = new Date(),
  limit: number = ON_THIS_DAY_LIMIT
): OnThisDayItem[] {
  const today = todayDateOnly(now)
  const monthDay = today.slice(5)
  const thisYear = Number(today.slice(0, 4))

  return events
    .filter((event) => event.attendance?.[0]?.status === 'went')
    .map((event) => ({ event, day: toDateOnly(event.date) }))
    .filter(({ day }) => day.length === 10 && day.slice(5) === monthDay && Number(day.slice(0, 4)) < thisYear)
    .map(({ event, day }) => ({ event, yearsAgo: thisYear - Number(day.slice(0, 4)) }))
    .sort((a, b) => a.yearsAgo - b.yearsAgo)
    .slice(0, limit)
}

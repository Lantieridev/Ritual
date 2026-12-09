import { daysUntil, toDateOnly } from '@/src/core/lib/dates'
import type { EventWithAttendance } from './service'

export const REMINDER_WINDOW_DAYS = 7

/**
 * Picks upcoming `interested` events within the next 7 days (inclusive),
 * sorted soonest first.
 */
export function pickInterestedReminders(
  events: EventWithAttendance[],
  now: Date = new Date()
): EventWithAttendance[] {
  return events
    .filter((ev) => {
      if (ev.attendance?.[0]?.status !== 'interested') return false
      const days = daysUntil(ev.date, now)
      return days >= 0 && days <= REMINDER_WINDOW_DAYS
    })
    .sort((a, b) => (toDateOnly(a.date) < toDateOnly(b.date) ? -1 : toDateOnly(a.date) > toDateOnly(b.date) ? 1 : 0))
}

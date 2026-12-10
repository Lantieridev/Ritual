import { isPastEvent, toDateOnly, todayDateOnly } from '@/src/core/lib/dates'
import type { AttendanceStatus } from './attendance-actions'

const FUTURE_STATUSES: AttendanceStatus[] = ['interested', 'going']
const PAST_STATUSES: AttendanceStatus[] = ['went', 'missed']
const SHOW_DAY_STATUSES: AttendanceStatus[] = ['interested', 'going', 'went', 'missed']

/**
 * Returns the attendance statuses allowed for an event based on its calendar
 * day in the app timezone (Argentina).
 */
export function allowedStatuses(eventDate: string, now: Date = new Date()): AttendanceStatus[] {
  const eventDay = toDateOnly(eventDate)
  const today = todayDateOnly(now)

  if (eventDay === today) return [...SHOW_DAY_STATUSES]
  if (isPastEvent(eventDate, now)) return [...PAST_STATUSES]
  return [...FUTURE_STATUSES]
}

/**
 * Whether the given attendance status is valid for the event's calendar day.
 */
export function isAllowedStatus(
  status: AttendanceStatus,
  eventDate: string,
  now: Date = new Date(),
): boolean {
  return allowedStatuses(eventDate, now).includes(status)
}

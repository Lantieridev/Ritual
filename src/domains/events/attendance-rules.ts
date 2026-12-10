import { isPastEvent, toDateOnly, todayDateOnly } from '@/src/core/lib/dates'
import type { AttendanceStatus } from './attendance-actions'

// 'missed' on a future show is "No voy": kept, so the show stops being suggested or reminded.
const FUTURE_STATUSES: AttendanceStatus[] = ['interested', 'going', 'missed']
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

const STATUS_LABELS: Record<AttendanceStatus, string> = {
  interested: 'Me interesa',
  going: 'Voy',
  went: 'Fui',
  missed: 'No fui',
}

/**
 * The single user-facing name of a status. `missed` reads "No voy" until the
 * show has passed and "No fui" after it.
 */
export function statusLabel(
  status: AttendanceStatus,
  eventDate: string,
  now: Date = new Date(),
): string {
  if (status === 'missed' && !isPastEvent(eventDate, now)) return 'No voy'
  return STATUS_LABELS[status]
}

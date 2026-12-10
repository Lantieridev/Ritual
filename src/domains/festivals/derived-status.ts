import type { AttendanceStatus } from '@/src/domains/events/attendance-actions'

export interface FestivalDayAttendanceSummary {
    status?: AttendanceStatus | null
    hasTicket?: boolean
}

const FALLBACK_LABELS: Record<string, string> = {
    interested: 'Te interesa',
    going: 'Vas',
    went: 'Fuiste',
    missed: 'No fuiste',
}

/**
 * Derives the user's festival-level status label from their per-day attendance.
 * Falls back to `festival_attendance.status` only when the festival has no days.
 */
export function deriveFestivalStatus(
    days: FestivalDayAttendanceSummary[],
    fallbackStatus?: string | null
): string | null {
    const total = days.length
    if (total === 0) {
        return fallbackStatus ? (FALLBACK_LABELS[fallbackStatus] ?? null) : null
    }

    let goingCount = 0
    let wentCount = 0
    let interestedCount = 0
    let missedCount = 0

    for (const day of days) {
        if (day.status === 'going') goingCount++
        else if (day.status === 'went') wentCount++
        else if (day.status === 'interested') interestedCount++
        else if (day.status === 'missed') missedCount++
    }

    if (goingCount > 0) {
        if (total === 1) return 'Vas'
        return `Vas ${goingCount} de ${total} días`
    }

    if (wentCount > 0) {
        if (wentCount === total) {
            return total === 1 ? 'Fuiste' : `Fuiste a los ${total} días`
        }
        return `Fuiste ${wentCount} de ${total} días`
    }

    if (interestedCount > 0) {
        return 'Te interesa'
    }

    if (missedCount === total) {
        return 'No fuiste'
    }

    return null
}

/**
 * Daily day-before reminder (issue #270). Looks at the shows of the next
 * Argentine calendar day, and for every user who marked `going` ("Voy"),
 * sends an in-app reminder with venue, time if known, and a link to the
 * expected setlist. One notification per (user, show), deduped by
 * `day_before:{event_id}`.
 */
import 'server-only'
import { RUN_BUDGET_MS, type CronSupabaseClient } from '@/src/core/lib/cron'
import { routes } from '@/src/core/lib/routes'
import { notify } from '../notify'

// Buenos Aires is UTC-3 all year (no DST since 2009), so a fixed offset is exact.
const AR_OFFSET_MS = 3 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

export function argentinaTomorrow(now: Date): { date: string; startIso: string; endIso: string } {
    const argentinaNow = new Date(now.getTime() - AR_OFFSET_MS)
    const startOfTodayAr = Date.UTC(argentinaNow.getUTCFullYear(), argentinaNow.getUTCMonth(), argentinaNow.getUTCDate())
    const start = startOfTodayAr + DAY_MS
    return {
        date: new Date(start).toISOString().slice(0, 10),
        startIso: new Date(start + AR_OFFSET_MS).toISOString(),
        endIso: new Date(start + DAY_MS + AR_OFFSET_MS).toISOString(),
    }
}

export function formatArgentinaTime(isoDate: string): string {
    const arDate = new Date(new Date(isoDate).getTime() - AR_OFFSET_MS)
    const hours = String(arDate.getUTCHours()).padStart(2, '0')
    const minutes = String(arDate.getUTCMinutes()).padStart(2, '0')
    return `${hours}:${minutes}`
}

export function formatDayBeforeReminderCopy(
    locale: 'es-AR' | 'en',
    params: { eventName: string; venueName: string | null; time: string | null }
): { title: string; body: string } {
    const venue = params.venueName?.trim()
    if (locale === 'en') {
        const title = `Tomorrow: ${params.eventName}`
        const where = venue ? ` at ${venue}` : ''
        const when = params.time ? ` (${params.time})` : ''
        return {
            title,
            body: `Tomorrow${where}${when} — check the expected setlist.`,
        }
    }
    const title = `Mañana: ${params.eventName}`
    const where = venue ? ` en ${venue}` : ''
    const when = params.time ? ` (${params.time})` : ''
    return {
        title,
        body: `Mañana${where}${when}, repasá el setlist esperado.`,
    }
}

export interface NotifyDayBeforeDetails {
    events: number
    candidates: number
    created: number
    duplicates: number
    suppressed: number
    failed: number
    stopped_reason?: 'deadline'
}

export interface NotifyDayBeforeOptions {
    now?: Date
    runStart?: Date
    budgetMs?: number
    clock?: () => number
}

interface EventRow {
    id: string
    name: string | null
    date: string
    time_known: boolean | null
    venues: { name: string | null } | Array<{ name: string | null }> | null
}

interface AttendanceRow {
    user_id: string
    event_id: string
}

const PAGE_SIZE = 1000
type PageResult = PromiseLike<{ data: unknown[] | null; error: unknown }>

async function readAllPages(page: (from: number, to: number) => PageResult): Promise<{ data: unknown[]; error: unknown }> {
    const rows: unknown[] = []
    for (let from = 0; ; from += PAGE_SIZE) {
        const { data, error } = await page(from, from + PAGE_SIZE - 1)
        if (error) return { data: rows, error }
        rows.push(...(data ?? []))
        if ((data ?? []).length < PAGE_SIZE) return { data: rows, error: null }
    }
}

function resolveVenueName(venues: EventRow['venues']): string | null {
    if (!venues) return null
    if (Array.isArray(venues)) return venues[0]?.name ?? null
    return venues.name ?? null
}

export async function notifyDayBefore(
    supabase: CronSupabaseClient,
    options: NotifyDayBeforeOptions = {}
): Promise<{ ok: boolean; details: NotifyDayBeforeDetails }> {
    const details: NotifyDayBeforeDetails = {
        events: 0, candidates: 0, created: 0, duplicates: 0, suppressed: 0, failed: 0,
    }
    const clock = options.clock ?? Date.now
    const runStart = options.runStart ?? new Date(clock())
    const budgetMs = options.budgetMs ?? RUN_BUDGET_MS
    const window = argentinaTomorrow(options.now ?? new Date())

    const { data: eventRows, error: eventsError } = await supabase
        .from('events')
        .select('id, name, date, time_known, venues(name)')
        .gte('date', window.startIso)
        .lt('date', window.endIso)
    if (eventsError) {
        console.error('notifyDayBefore: could not read events:', eventsError)
        return { ok: false, details }
    }

    const events = (eventRows ?? []) as EventRow[]
    details.events = events.length
    if (events.length === 0) return { ok: true, details }

    const eventMap = new Map(events.map((e) => [e.id, e]))
    const eventIds = events.map((e) => e.id)

    const attendanceResult = await readAllPages((from, to) =>
        supabase
            .from('attendance')
            .select('user_id, event_id')
            .in('event_id', eventIds)
            .eq('status', 'going')
            .order('id')
            .range(from, to)
    )
    if (attendanceResult.error) {
        console.error('notifyDayBefore: could not read attendance:', attendanceResult.error)
        return { ok: false, details }
    }

    const attendances = (attendanceResult.data ?? []) as AttendanceRow[]
    details.candidates = attendances.length

    for (const attendance of attendances) {
        if (clock() - runStart.getTime() >= budgetMs) {
            details.stopped_reason = 'deadline'
            break
        }

        const event = eventMap.get(attendance.event_id)
        if (!event) continue

        const venueName = resolveVenueName(event.venues)
        const time = event.time_known ? formatArgentinaTime(event.date) : null
        const setlistPath = routes.events.detail(event.id)
        const copy = formatDayBeforeReminderCopy('es-AR', {
            eventName: event.name ?? 'tu show',
            venueName,
            time,
        })

        const { outcome } = await notify(supabase, {
            userId: attendance.user_id,
            type: 'day_before_reminder',
            title: copy.title,
            body: copy.body,
            payload: {
                eventId: event.id,
                venueName,
                time,
                setlistPath,
            },
            dedupeKey: `day_before:${event.id}`,
        })
        if (outcome === 'created') details.created++
        else if (outcome === 'duplicate') details.duplicates++
        else if (outcome === 'suppressed') details.suppressed++
        else details.failed++
    }

    return { ok: true, details }
}

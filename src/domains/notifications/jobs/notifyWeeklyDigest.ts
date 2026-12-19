/**
 * Weekly digest of upcoming shows for artists the user follows (wishlist) or has
 * seen (attendance status `going`/`went`). One notification per user per week,
 * deduped by `weekly_digest:{weekKey}`.
 */
import 'server-only'
import { RUN_BUDGET_MS, type CronSupabaseClient } from '@/src/core/lib/cron'
import { notify } from '../notify'

const AR_OFFSET_MS = 3 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

export function argentinaWeekWindow(now: Date): { weekKey: string; startIso: string; endIso: string } {
    const argentinaNow = new Date(now.getTime() - AR_OFFSET_MS)
    const startOfTodayAr = Date.UTC(
        argentinaNow.getUTCFullYear(),
        argentinaNow.getUTCMonth(),
        argentinaNow.getUTCDate()
    )
    const endOfWeekAr = startOfTodayAr + 7 * DAY_MS
    return {
        weekKey: new Date(startOfTodayAr).toISOString().slice(0, 10),
        startIso: new Date(startOfTodayAr + AR_OFFSET_MS).toISOString(),
        endIso: new Date(endOfWeekAr + AR_OFFSET_MS).toISOString(),
    }
}

export interface NotifyWeeklyDigestDetails {
    events: number
    candidates: number
    created: number
    duplicates: number
    suppressed: number
    failed: number
    stopped_reason?: 'deadline'
}

export interface NotifyWeeklyDigestOptions {
    now?: Date
    runStart?: Date
    budgetMs?: number
    clock?: () => number
}

interface EventRow {
    id: string
    name: string | null
    date: string
}

interface LineupRow {
    event_id: string
    artist_id: string
    artists: { id: string; name: string | null } | null
}

interface WishlistRow {
    user_id: string
    artist_id: string
}

interface AttendanceRow {
    user_id: string
    event_id: string
    status: string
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

function formatDigestMessage(
    events: Array<{ eventId: string; name: string; date: string; artistNames: string[] }>
): { title: string; body: string } {
    const count = events.length
    const title = count === 1
        ? '1 próximo show esta semana'
        : `${count} próximos shows esta semana`

    const preview = events.slice(0, 5).map((ev) => {
        const artists = ev.artistNames.length > 0 ? ` (${ev.artistNames.join(', ')})` : ''
        return `• ${ev.name}${artists}`
    })
    if (count > 5) {
        preview.push(`…y ${count - 5} más.`)
    }

    return { title, body: preview.join('\n') }
}

export async function notifyWeeklyDigest(
    supabase: CronSupabaseClient,
    options: NotifyWeeklyDigestOptions = {}
): Promise<{ ok: boolean; details: NotifyWeeklyDigestDetails }> {
    const details: NotifyWeeklyDigestDetails = {
        events: 0,
        candidates: 0,
        created: 0,
        duplicates: 0,
        suppressed: 0,
        failed: 0,
    }
    const clock = options.clock ?? Date.now
    const runStart = options.runStart ?? new Date(clock())
    const budgetMs = options.budgetMs ?? RUN_BUDGET_MS
    const window = argentinaWeekWindow(options.now ?? new Date())

    const { data: eventRows, error: eventsError } = await supabase
        .from('events')
        .select('id, name, date')
        .eq('status', 'verified')
        .gte('date', window.startIso)
        .lt('date', window.endIso)
        .order('date', { ascending: true })

    if (eventsError) {
        console.error('notifyWeeklyDigest: could not read upcoming events:', eventsError)
        return { ok: false, details }
    }

    const events = (eventRows ?? []) as EventRow[]
    details.events = events.length
    if (events.length === 0) return { ok: true, details }

    const upcomingEventIds = events.map((e) => e.id)
    const { data: upcomingLineupRows, error: lineupError } = await readAllPages((from, to) =>
        supabase
            .from('lineups')
            .select('event_id, artist_id, artists(id, name)')
            .in('event_id', upcomingEventIds)
            .range(from, to)
    )
    if (lineupError) {
        console.error('notifyWeeklyDigest: could not read lineups:', lineupError)
        return { ok: false, details }
    }

    const upcomingLineups = (upcomingLineupRows ?? []) as LineupRow[]
    if (upcomingLineups.length === 0) return { ok: true, details }

    const artistIds = Array.from(new Set(upcomingLineups.map((l) => l.artist_id)))

    const [wishlistResult, seenLineupResult] = await Promise.all([
        readAllPages((from, to) =>
            supabase
                .from('wishlist')
                .select('user_id, artist_id')
                .in('artist_id', artistIds)
                .range(from, to)
        ),
        readAllPages((from, to) =>
            supabase
                .from('lineups')
                .select('event_id, artist_id')
                .in('artist_id', artistIds)
                .range(from, to)
        ),
    ])

    if (wishlistResult.error || seenLineupResult.error) {
        console.error('notifyWeeklyDigest: could not read wishlist/seen lineups:', wishlistResult.error ?? seenLineupResult.error)
        return { ok: false, details }
    }

    const userArtists = new Map<string, Set<string>>()
    const addArtistForUser = (userId: string, artistId: string) => {
        let set = userArtists.get(userId)
        if (!set) {
            set = new Set()
            userArtists.set(userId, set)
        }
        set.add(artistId)
    }

    for (const row of wishlistResult.data as WishlistRow[]) {
        addArtistForUser(row.user_id, row.artist_id)
    }

    const seenLineups = seenLineupResult.data as Array<{ event_id: string; artist_id: string }>
    const eventToArtists = new Map<string, string[]>()
    for (const row of seenLineups) {
        const list = eventToArtists.get(row.event_id) ?? []
        list.push(row.artist_id)
        eventToArtists.set(row.event_id, list)
    }

    const seenEventIds = Array.from(eventToArtists.keys())
    if (seenEventIds.length > 0) {
        const attendanceResult = await readAllPages((from, to) =>
            supabase
                .from('attendance')
                .select('user_id, event_id, status')
                .in('event_id', seenEventIds)
                .in('status', ['going', 'went'])
                .range(from, to)
        )
        if (attendanceResult.error) {
            console.error('notifyWeeklyDigest: could not read attendance:', attendanceResult.error)
            return { ok: false, details }
        }
        for (const row of attendanceResult.data as AttendanceRow[]) {
            if (row.status !== 'going' && row.status !== 'went') continue
            for (const artistId of eventToArtists.get(row.event_id) ?? []) {
                addArtistForUser(row.user_id, artistId)
            }
        }
    }

    const eventById = new Map(events.map((e) => [e.id, e]))
    const eventArtistsMap = new Map<string, Map<string, string>>()
    for (const l of upcomingLineups) {
        let map = eventArtistsMap.get(l.event_id)
        if (!map) {
            map = new Map()
            eventArtistsMap.set(l.event_id, map)
        }
        if (l.artists?.name) {
            map.set(l.artist_id, l.artists.name)
        } else {
            map.set(l.artist_id, '')
        }
    }

    const dedupeKey = `weekly_digest:${window.weekKey}`
    details.candidates = userArtists.size

    for (const [userId, followedOrSeenArtists] of userArtists) {
        if (clock() - runStart.getTime() >= budgetMs) {
            details.stopped_reason = 'deadline'
            break
        }

        const matchedEvents: Array<{ eventId: string; name: string; date: string; artistNames: string[] }> = []
        for (const ev of events) {
            const artistsInEvent = eventArtistsMap.get(ev.id)
            if (!artistsInEvent) continue
            const matchedNames: string[] = []
            for (const artistId of followedOrSeenArtists) {
                if (artistsInEvent.has(artistId)) {
                    const name = artistsInEvent.get(artistId)
                    if (name) matchedNames.push(name)
                }
            }
            if (matchedNames.length > 0 || Array.from(followedOrSeenArtists).some((id) => artistsInEvent.has(id))) {
                matchedEvents.push({
                    eventId: ev.id,
                    name: ev.name ?? 'Show',
                    date: eventById.get(ev.id)?.date ?? ev.date,
                    artistNames: matchedNames,
                })
            }
        }

        if (matchedEvents.length === 0) continue

        const { title, body } = formatDigestMessage(matchedEvents)
        const result = await notify(supabase, {
            userId,
            type: 'weekly_upcoming_digest',
            title,
            body,
            payload: { weekStart: window.weekKey, events: matchedEvents },
            dedupeKey,
        })

        if (result.outcome === 'created') details.created++
        else if (result.outcome === 'duplicate') details.duplicates++
        else if (result.outcome === 'suppressed') details.suppressed++
        else details.failed++
    }

    return { ok: true, details }
}

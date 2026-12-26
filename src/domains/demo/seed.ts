import 'server-only'
import { createHash } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { isDemoAccount, type DemoCredentials } from '@/src/core/auth/demo-account'
import { buildDemoData, getDemoWishlistIds, DEMO_USERNAME } from '@/src/domains/demo/data'

const NAMESPACE = 'ritual-demo-seed-v1'

/** Stable UUID for a fixture id, so the seed can re-run and always address the same rows. */
export function demoUuid(fixtureId: string): string {
    const hex = createHash('sha1').update(`${NAMESPACE}:${fixtureId}`).digest('hex')
    const variant = ((parseInt(hex.slice(16, 18), 16) & 0x3f) | 0x80).toString(16).padStart(2, '0')
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${variant}${hex.slice(18, 20)}-${hex.slice(20, 32)}`
}

type Row = Record<string, unknown>

export interface DemoSeedPlan {
    venues: Row[]
    artists: Row[]
    events: Row[]
    lineups: Row[]
    festivals: Row[]
    festivalEvents: Row[]
    attendance: Row[]
    expenses: Row[]
    festivalAttendance: Row[]
    wishlist: Row[]
}

/** The fixtures of guest demo mode, shaped as database rows for one user. Pure: no I/O. */
export function buildDemoSeedPlan(userId: string, now: Date = new Date()): DemoSeedPlan {
    const data = buildDemoData(now)
    const allEvents = [...data.events, ...data.catalogEvents]

    return {
        venues: data.venues.map((v) => ({
            id: demoUuid(v.id), name: v.name, address: v.address, city: v.city, country: v.country, lat: v.lat, lng: v.lng,
            status: 'verified', is_demo: true,
        })),
        artists: data.artists.map((a) => ({
            id: demoUuid(a.id), name: a.name, genre: a.genre, image_url: a.image_url, status: 'verified', is_demo: true,
        })),
        events: allEvents.map((e) => ({
            id: demoUuid(e.id), name: e.name, date: e.date, venue_id: e.venue_id ? demoUuid(e.venue_id) : null,
            time_known: true, status: 'verified', is_demo: true,
        })),
        lineups: allEvents.flatMap((e) =>
            (e.lineups ?? []).map((l) => ({
                event_id: demoUuid(e.id), artist_id: demoUuid(l.artists.id), stage: l.stage, start_time: l.start_time ?? null, is_headliner: l.is_headliner ?? false,
            }))
        ),
        festivals: data.festivals.map((f) => ({
            id: demoUuid(f.id), name: f.name, edition: f.edition, start_date: f.start_date, end_date: f.end_date,
            venue_id: f.venue_id ? demoUuid(f.venue_id) : null, city: f.city, country: f.country, website: f.website,
            poster_url: f.poster_url, notes: f.notes, is_demo: true,
        })),
        festivalEvents: data.festivals.flatMap((f) =>
            (f.festival_events ?? []).map((fe) => ({ festival_id: demoUuid(f.id), event_id: demoUuid(fe.events.id), day_label: fe.day_label }))
        ),
        attendance: data.events.map((e) => {
            const a = data.attendance.get(e.id)!
            return {
                user_id: userId, event_id: demoUuid(e.id), status: a.status, rating: a.rating, review: a.review, notes: a.notes,
                zone: a.zone, used_ear_protection: a.used_ear_protection, has_ticket: a.has_ticket ?? false,
            }
        }),
        expenses: data.expenses.map((x) => ({
            user_id: userId, amount: x.amount, category: x.category, note: x.note, event_id: x.event_id ? demoUuid(x.event_id) : null,
            date: x.date.slice(0, 10),
        })),
        festivalAttendance: data.festivals.flatMap((f) =>
            (f.festival_attendance ?? []).map((a) => ({ user_id: userId, festival_id: demoUuid(f.id), status: a.status, rating: a.rating, review: a.review }))
        ),
        wishlist: getDemoWishlistIds().map((id) => ({ user_id: userId, artist_id: demoUuid(id) })),
    }
}

export interface DemoSeedResult {
    userId: string
    counts: Record<string, number>
}

async function must(label: string, result: PromiseLike<{ error: { message: string } | null }>): Promise<void> {
    const { error } = await result
    if (error) throw new Error(`demo seed: ${label}: ${error.message}`)
}

/** Walks every page of the admin user list; there is no lookup by email. */
async function findUserByEmail(admin: SupabaseClient, email: string) {
    const perPage = 1000
    for (let page = 1; ; page++) {
        const { data, error } = await admin.auth.admin.listUsers({ page, perPage })
        if (error) throw new Error(`demo seed: listUsers: ${error.message}`)
        const found = data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase())
        if (found) return found
        if (data.users.length < perPage) return null
    }
}

/** Creates the demo auth user if missing, otherwise resets its credentials, and returns its id. */
async function ensureDemoUser(admin: SupabaseClient, { email, password }: DemoCredentials): Promise<string> {
    const attrs = { password, email_confirm: true, app_metadata: { is_demo: true }, user_metadata: { username: DEMO_USERNAME } }
    const created = await admin.auth.admin.createUser({ email, ...attrs })
    if (created.data.user) return created.data.user.id

    const existing = await findUserByEmail(admin, email)
    if (!existing) throw new Error(`demo seed: createUser: ${created.error?.message ?? 'unknown error'}`)
    // Never take over a real account because DEMO_USER_EMAIL was misconfigured.
    if (!isDemoAccount(existing)) {
        throw new Error('demo seed: DEMO_USER_EMAIL belongs to an account that is not the demo account; refusing to touch it')
    }
    // Restores email and password too, undoing anything a visitor managed to change.
    await must('updateUser', admin.auth.admin.updateUserById(existing.id, { email, ...attrs }))
    // The demo account never has a second factor; remove any a visitor planted through the raw Auth API.
    const factors = await admin.auth.admin.mfa.listFactors({ userId: existing.id })
    for (const factor of factors.data?.factors ?? []) {
        await must('deleteFactor', admin.auth.admin.mfa.deleteFactor({ id: factor.id, userId: existing.id }))
    }
    return existing.id
}

/**
 * Wipes and re-creates everything that belongs to the demo account, and nothing
 * else: the user's own rows plus the catalog rows flagged `is_demo`. Idempotent.
 * Needs a service-role client (RLS bypass); run by the nightly cron and by hand.
 */
export async function seedDemoUser(admin: SupabaseClient, creds: DemoCredentials, now: Date = new Date()): Promise<DemoSeedResult> {
    const userId = await ensureDemoUser(admin, creds)

    // Children first: expenses and attendance reference demo events.
    await must('wipe expenses', admin.from('expenses').delete().eq('user_id', userId))
    await must('wipe attendance', admin.from('attendance').delete().eq('user_id', userId))
    await must('wipe festival_attendance', admin.from('festival_attendance').delete().eq('user_id', userId))
    await must('wipe wishlist', admin.from('wishlist').delete().eq('user_id', userId))
    await must('wipe google_calendar_events', admin.from('google_calendar_events').delete().eq('user_id', userId))
    await must('wipe google_calendar_links', admin.from('google_calendar_links').delete().eq('user_id', userId))
    await must('wipe festivals', admin.from('festivals').delete().eq('is_demo', true))
    // lineups -> events has no ON DELETE CASCADE, so clear the demo events' lineups first.
    const demoEvents = await admin.from('events').select('id').eq('is_demo', true)
    if (demoEvents.error) throw new Error(`demo seed: list demo events: ${demoEvents.error.message}`)
    const demoEventIds = (demoEvents.data ?? []).map((e: { id: string }) => e.id)
    if (demoEventIds.length > 0) {
        await must('wipe lineups', admin.from('lineups').delete().in('event_id', demoEventIds))
    }
    await must('wipe events', admin.from('events').delete().eq('is_demo', true))
    await must('wipe artists', admin.from('artists').delete().eq('is_demo', true))
    await must('wipe venues', admin.from('venues').delete().eq('is_demo', true))

    const plan = buildDemoSeedPlan(userId, now)
    await must('venues', admin.from('venues').insert(plan.venues))
    await must('artists', admin.from('artists').insert(plan.artists))
    await must('events', admin.from('events').insert(plan.events))
    await must('lineups', admin.from('lineups').insert(plan.lineups))
    await must('festivals', admin.from('festivals').insert(plan.festivals))
    await must('festival_events', admin.from('festival_events').insert(plan.festivalEvents))
    await must('attendance', admin.from('attendance').insert(plan.attendance))
    await must('expenses', admin.from('expenses').insert(plan.expenses))
    await must('festival_attendance', admin.from('festival_attendance').insert(plan.festivalAttendance))
    await must('wishlist', admin.from('wishlist').insert(plan.wishlist))
    await must('profile', admin.from('profiles').update({ username: DEMO_USERNAME }).eq('id', userId))

    return { userId, counts: Object.fromEntries(Object.entries(plan).map(([k, rows]) => [k, rows.length])) }
}

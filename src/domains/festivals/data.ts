import 'server-only'
import { createClient } from '@/src/core/lib/supabase/server'
import { getCurrentUserId } from '@/src/core/auth/session'
import { readError } from '@/src/core/lib/read-error'
import { afterCursorFilter, clampLimit, decodeCursor, toPage, type Page } from '@/src/core/pagination/cursor'

export interface Festival {
    id: string
    name: string
    edition: string | null
    start_date: string
    end_date: string | null
    venue_id: string | null
    city: string | null
    country: string | null
    website: string | null
    poster_url: string | null
    notes: string | null
    ticket_mode?: 'pass' | 'day' | 'both'
    created_at: string
    venues: { name: string; city: string | null } | null
    festival_events: Array<{
        id: string
        day_label: string | null
        events: {
            id: string
            name: string | null
            date: string
            lineups: Array<{ artists: { id: string; name: string }; stage: string | null; start_time: string | null }>
            attendance?: Array<{ status: string; has_ticket: boolean; zone: string | null }>
        }
    }>
    festival_attendance: Array<{
        status: string | null
        has_pass?: boolean
        rating: number | null
        review: string | null
    }>
    /** Lineup artists the current user marked as seen (#13). */
    festival_attendance_artists?: Array<{ artist_id: string }>
}

export async function getFestivals(): Promise<Festival[]> {
    const userId = await getCurrentUserId()
    if (!userId) return []

    const supabase = await createClient()
    const { data, error } = await supabase
        .from('festivals')
        .select(`
            id, name, edition, start_date, end_date, city, country, website, poster_url, notes, ticket_mode, created_at, venue_id,
            venues ( name, city ),
            festival_events (
                id, day_label,
                events (
                    id, name, date,
                    lineups ( artists ( id, name ), stage, start_time ),
                    attendance ( status, has_ticket, zone )
                )
            ),
            festival_attendance ( status, has_pass, rating, review ),
            festival_attendance_artists ( artist_id )
        `)
        .eq('festival_attendance.user_id', userId)
        .eq('festival_attendance_artists.user_id', userId)
        .eq('festival_events.events.attendance.user_id', userId)
        .order('start_date', { ascending: false })

    if (error) {
        throw readError('los festivales', error)
    }

    return (data ?? []) as unknown as Festival[]
}

export async function getFestivalById(id: string): Promise<Festival | null> {
    const userId = await getCurrentUserId()
    if (!userId) return null
    const supabase = await createClient()
    const { data, error } = await supabase
        .from('festivals')
        .select(`
            id, name, edition, start_date, end_date, city, country, website, poster_url, notes, ticket_mode, created_at, venue_id,
            venues ( name, city ),
            festival_events (
                id, day_label,
                events (
                    id, name, date,
                    lineups ( artists ( id, name ), stage, start_time ),
                    attendance ( status, has_ticket, zone )
                )
            ),
            festival_attendance ( status, has_pass, rating, review ),
            festival_attendance_artists ( artist_id )
        `)
        .eq('id', id)
        .eq('festival_attendance.user_id', userId)
        .eq('festival_attendance_artists.user_id', userId)
        .eq('festival_events.events.attendance.user_id', userId)
        .single()

    if (error) {
        if (error.code === 'PGRST116') return null
        throw readError('el festival', error)
    }

    return data as unknown as Festival
}

export interface FestivalListItem {
    id: string
    name: string
    edition: string | null
    start_date: string
    city: string | null
    country: string | null
    festival_attendance: Array<{ status: string }>
}

/** One keyset page of the user's festivals, newest first (start date, then id), list columns only. */
export async function getFestivalsPage(options: { cursor?: string | null; limit?: number } = {}): Promise<Page<FestivalListItem>> {
    const userId = await getCurrentUserId()
    if (!userId) return { items: [], nextCursor: null }
    const limit = clampLimit(options.limit)
    const cursor = decodeCursor(options.cursor)
    const supabase = await createClient()
    let query = supabase
        .from('festivals')
        .select('id, name, edition, start_date, city, country, festival_attendance ( status )')
        .eq('festival_attendance.user_id', userId)
    if (cursor) query = query.or(afterCursorFilter('start_date', cursor, 'desc'))
    const { data, error } = await query
        .order('start_date', { ascending: false })
        .order('id', { ascending: false })
        .limit(limit + 1)
    if (error) throw readError('los festivales', error)
    return toPage((data ?? []) as unknown as FestivalListItem[], limit, (f) => ({ k: f.start_date, id: f.id }))
}

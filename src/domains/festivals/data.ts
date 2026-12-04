import 'server-only'
import { createClient } from '@/src/core/lib/supabase/server'
import { getCurrentUserId } from '@/src/core/auth/session'
import { readError } from '@/src/core/lib/read-error'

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
        }
    }>
    festival_attendance: Array<{
        status: string
        rating: number | null
        review: string | null
    }>
}

export async function getFestivals(): Promise<Festival[]> {
    const userId = await getCurrentUserId()
    if (!userId) return []

    const supabase = await createClient()
    const { data, error } = await supabase
        .from('festivals')
        .select(`
            id, name, edition, start_date, end_date, city, country, website, poster_url, notes, created_at, venue_id,
            venues ( name, city ),
            festival_events (
                id, day_label,
                events (
                    id, name, date,
                    lineups ( artists ( id, name ), stage, start_time )
                )
            ),
            festival_attendance ( status, rating, review )
        `)
        .eq('festival_attendance.user_id', userId)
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
            id, name, edition, start_date, end_date, city, country, website, poster_url, notes, created_at, venue_id,
            venues ( name, city ),
            festival_events (
                id, day_label,
                events (
                    id, name, date,
                    lineups ( artists ( id, name ), stage, start_time )
                )
            ),
            festival_attendance ( status, rating, review )
        `)
        .eq('id', id)
        .eq('festival_attendance.user_id', userId)
        .single()

    if (error) {
        if (error.code === 'PGRST116') return null
        throw readError('el festival', error)
    }

    return data as unknown as Festival
}

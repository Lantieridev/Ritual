'use server'

import { createClient } from '@/src/core/lib/supabase/server'
import { searchCatalog } from '@/src/domains/search/service'
import { routes } from '@/src/core/lib/routes'
import { formatDate } from '@/src/core/lib/utils'
import { todayDateOnly } from '@/src/core/lib/dates'

export type OverlayGroup = 'shows' | 'artists' | 'venues'

export interface OverlayItem {
    id: string
    label: string
    meta: string | null
    href: string
}

export interface OverlayResults {
    shows: OverlayItem[]
    artists: OverlayItem[]
    venues: OverlayItem[]
}

export interface OverlaySuggestions {
    artists: OverlayItem[]
    upcoming: OverlayItem[]
}

const MAX_QUERY_LENGTH = 80
const MAX_PER_GROUP = 4

/** Grouped quick results (Shows, Artists, Venues) for the global search panel. */
export async function searchOverlay(query: string): Promise<OverlayResults> {
    const term = typeof query === 'string' ? query.trim().slice(0, MAX_QUERY_LENGTH) : ''
    if (term.length < 2) return { shows: [], artists: [], venues: [] }
    const r = await searchCatalog(term)
    return {
        shows: r.events.slice(0, MAX_PER_GROUP).map((e) => ({
            id: e.id,
            label: e.name || 'Recital',
            meta: formatDate(e.date, { day: 'numeric', month: 'short', year: 'numeric' }),
            href: routes.events.detail(e.id),
        })),
        artists: r.artists.slice(0, MAX_PER_GROUP).map((a) => ({
            id: a.id,
            label: a.name,
            meta: a.genre ?? null,
            href: routes.artists.detail(a.id),
        })),
        venues: r.venues.slice(0, MAX_PER_GROUP).map((v) => ({
            id: v.id,
            label: v.name,
            meta: [v.city, v.country].filter(Boolean).join(', ') || null,
            href: routes.venues.detail(v.id),
        })),
    }
}

/** Suggested artists and upcoming shows, shown before the user types. */
export async function loadSearchSuggestions(): Promise<OverlaySuggestions> {
    const supabase = await createClient()
    const today = todayDateOnly()
    const [artistsRes, eventsRes] = await Promise.all([
        supabase.from('artists').select('id, name, genre').order('name').limit(MAX_PER_GROUP),
        supabase
            .from('events')
            .select('id, name, date')
            .gte('date', today)
            .order('date', { ascending: true })
            .limit(MAX_PER_GROUP),
    ])
    return {
        artists: (artistsRes.data ?? []).map((a) => ({
            id: a.id,
            label: a.name,
            meta: a.genre ?? null,
            href: routes.artists.detail(a.id),
        })),
        upcoming: (eventsRes.data ?? []).map((e) => ({
            id: e.id,
            label: e.name || 'Recital',
            meta: formatDate(e.date, { day: 'numeric', month: 'short' }),
            href: routes.events.detail(e.id),
        })),
    }
}

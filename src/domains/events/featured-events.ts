import 'server-only'
import { createClient } from '@/src/core/lib/supabase/server'
import type { EventWithRelations } from '@/src/core/types'

export interface FeaturedEventRow {
  id: string
  event_id: string
  display_order: number
  starts_at: string | null
  ends_at: string | null
  is_active: boolean
  created_at: string
  events: EventWithRelations | null
}

const EVENT_SELECT = `
  id,
  name,
  date,
  time_known,
  ticket_url,
  venues ( id, name, city, country ),
  lineups ( is_headliner, artists ( id, name, genre, image_url, image_credit, image_license, image_source_url ) )
`

/**
 * Public: returns active, in-window featured events ordered by `display_order`.
 * Returns `[]` on error or when none are configured so callers can fall back
 * to upcoming catalog events.
 */
export async function listActiveFeaturedEvents(): Promise<EventWithRelations[]> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('featured_events')
      .select(`display_order, events (${EVENT_SELECT})`)
      .eq('is_active', true)
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: true })

    if (error || !data) {
      // Without this log a bad embed silently hands the hero back to sample data.
      if (error) console.error('listActiveFeaturedEvents failed:', error.message)
      return []
    }

    return (data as unknown as Array<{ events: EventWithRelations | null }>)
      .map((row) => row.events)
      .filter((ev): ev is EventWithRelations => ev !== null)
  } catch {
    return []
  }
}

/**
 * Admin: returns all featured_events rows (including inactive/scheduled).
 */
export async function listAllFeaturedEvents(): Promise<FeaturedEventRow[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('featured_events')
    .select(`id, event_id, display_order, starts_at, ends_at, is_active, created_at, events (${EVENT_SELECT})`)
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: true })

  if (error) return []
  return (data ?? []) as unknown as FeaturedEventRow[]
}

/**
 * Admin: returns upcoming events to pick from when adding a featured event.
 */
export async function listCandidateEventsForFeatured(): Promise<Array<{ id: string; name: string; date: string }>> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('events')
    .select('id, name, date')
    .gte('date', new Date().toISOString())
    .order('date', { ascending: true })
    .limit(50)

  if (error) return []
  return (data ?? []) as Array<{ id: string; name: string; date: string }>
}

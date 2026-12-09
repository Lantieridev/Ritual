import { requireModeratorPage } from '@/src/core/auth/moderator-guard'
import { createClient } from '@/src/core/lib/supabase/server'
import { DiscoveredEventsClient } from './DiscoveredEventsClient'
import { reviewDiscoveredEventAction } from './actions'
import { buildReviewRows, type RawDiscovered } from './review-data'

export default async function AdminDiscoveredPage() {
  await requireModeratorPage()

  const supabase = await createClient()
  // Approved rows are only context for "confirmed by two sources"; they are not listed.
  const { data, error } = await supabase
    .from('discovered_events')
    .select(
      'id, artist_name, raw_title, artist_id, artist_key, venue_name, city, starts_at, event_day, ticket_url, source, source_url, status, matched_event_id, first_seen_at'
    )
    .in('status', ['pending', 'matched', 'approved'])
    .order('event_day', { ascending: true })
    .order('first_seen_at', { ascending: false })

  if (error) {
    throw new Error(error.message)
  }

  const raw = (data ?? []) as RawDiscovered[]
  const artistIds = Array.from(new Set(raw.map((r) => r.artist_id).filter((id): id is string => Boolean(id))))
  const discoveredIds = raw.map((r) => r.id)

  // Fact-check context is best effort: a failed lookup only hides a hint, never the queue.
  const [artists, venues, events, eventSources] = await Promise.all([
    artistIds.length
      ? supabase.from('artists').select('id, status, spotify_id').in('id', artistIds)
      : Promise.resolve({ data: [] }),
    // `*` because venues.website only exists once its migration is applied.
    supabase.from('venues').select('*'),
    artistIds.length
      ? supabase.from('events').select('id, date, lineups!inner(artist_id)').in('lineups.artist_id', artistIds)
      : Promise.resolve({ data: [] }),
    discoveredIds.length
      ? supabase
          .from('discovered_event_sources')
          .select('discovered_event_id, source, source_url')
          .in('discovered_event_id', discoveredIds)
      : Promise.resolve({ data: [] }),
  ])

  const catalogue = ((events.data ?? []) as Array<{ id: string; date: string; lineups: Array<{ artist_id: string }> }>).map(
    (e) => ({ id: e.id, date: e.date, artistIds: e.lineups.map((l) => l.artist_id) })
  )

  const rows = buildReviewRows(
    raw,
    artists.data ?? [],
    venues.data ?? [],
    catalogue,
    (eventSources.data ?? []) as Array<{ discovered_event_id: string; source: string; source_url: string }>
  ).filter((r) => r.status !== 'approved')

  return <DiscoveredEventsClient initialEvents={rows} reviewAction={reviewDiscoveredEventAction} />
}

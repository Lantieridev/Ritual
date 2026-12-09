import { requireModeratorPage } from '@/src/core/auth/moderator-guard'
import { createClient } from '@/src/core/lib/supabase/server'
import { getServerDictionary } from '@/src/core/i18n/server'
import {
  DiscoveredEventsClient,
  type DiscoveredEventRow,
} from './DiscoveredEventsClient'

export default async function AdminDiscoveredPage() {
  await requireModeratorPage()
  const { dict } = await getServerDictionary()
  const t = dict.adminDiscovered

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('discovered_events')
    .select(
      'id, artist_name, venue_name, city, starts_at, event_day, ticket_url, source, source_url, status, matched_event_id'
    )
    .in('status', ['pending', 'matched'])
    .order('event_day', { ascending: true })
    .order('first_seen_at', { ascending: false })

  if (error) {
    throw new Error(error.message)
  }

  const events = (data ?? []) as DiscoveredEventRow[]

  return (
    <div className="p-6 md:p-10 max-w-6xl">
      <div className="mb-10">
        <p className="font-label text-ritual-micro tracking-[0.32em] text-ritual-red-hover uppercase">
          {t.eyebrow}
        </p>
        <h1 className="font-display text-5xl uppercase text-ritual-bone mt-2">
          {t.title}
        </h1>
        <p className="font-body italic text-ritual-gray-text mt-2">
          {t.subtitle}
        </p>
      </div>

      <DiscoveredEventsClient initialEvents={events} />
    </div>
  )
}

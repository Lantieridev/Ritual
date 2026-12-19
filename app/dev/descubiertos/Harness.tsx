'use client'

import { DiscoveredEventsClient, type DiscoveredEventRow } from '@/app/admin/descubiertos/DiscoveredEventsClient'

const SHOWS: Array<[string, string, string, string]> = [
  ['Él mató a un policía motorizado', 'Estadio Obras', 'Buenos Aires', '2026-12-18'],
  ['Babasónicos', 'Sala Norte', 'Córdoba', '2026-12-20'],
  ['Dillom', 'Estadio Atenas', 'La Plata', '2026-12-22'],
  ['Conociendo Rusia', 'Teatro El Círculo', 'Rosario', '2026-12-26'],
  ['Bandalos Chinos', 'C Complejo Art Media', 'Buenos Aires', '2026-12-27'],
  ['Wos', 'Plaza Central', 'Córdoba', '2026-12-29'],
  ['Divididos', 'Estadio Norte', 'Córdoba', '2027-01-09'],
  ['Louta', 'Niceto Club', 'Buenos Aires', '2027-01-16'],
]

const ROWS: DiscoveredEventRow[] = SHOWS.map(([artist, venue, city, day], i) => ({
  id: `mock-${i}`,
  artist_name: artist,
  venue_name: venue,
  city,
  starts_at: `${day}T21:00:00-03:00`,
  event_day: day,
  ticket_url: 'https://example.com/tickets',
  source: 'fuente-a.example',
  source_url: 'https://example.com/source',
  status: 'pending',
  matched_event_id: null,
  first_seen_at: '2026-12-09T10:41:00-03:00',
  is_new_artist: i === 0,
  spotify_id: i < 2 ? 'mock-spotify-id' : null,
  venue_website: i < 2 ? 'https://example.com/agenda' : null,
  other_sources: i === 1 ? ['fuente-c.example'] : [],
  catalogue_event_id: null,
  matched_artist: null,
  matched_venue: null,
}))

export function Harness() {
  return <DiscoveredEventsClient initialEvents={ROWS} reviewAction={async () => ({ ok: true })} bulkAction={async (ids) => ({ ok: true, approved: ids })} />
}

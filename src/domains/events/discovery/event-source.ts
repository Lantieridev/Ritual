import type { SupabaseClient } from '@supabase/supabase-js'

export interface EventDiscoverySource {
  source: string
  sourceUrl: string
  ticketUrl: string | null
}

/**
 * Loads discovery source attribution for an event that was matched or approved
 * from `discovered_events`.
 */
export async function getEventDiscoverySources(
  supabase: SupabaseClient,
  eventId: string
): Promise<EventDiscoverySource[]> {
  const { data, error } = await supabase
    .from('discovered_events')
    .select('source, source_url, ticket_url')
    .eq('matched_event_id', eventId)
    .in('status', ['approved', 'matched'])

  if (error || !data) return []

  return (data as Array<{ source: string; source_url: string; ticket_url: string | null }>).map(
    (row) => ({
      source: row.source,
      sourceUrl: row.source_url,
      ticketUrl: row.ticket_url,
    })
  )
}

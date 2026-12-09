import { createClient } from '@/src/core/lib/supabase/server'
import { readError } from '@/src/core/lib/read-error'
import type { TripWithEvents } from './types'

export async function getUserTrips(): Promise<TripWithEvents[]> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return []

  const { data, error } = await supabase
    .from('trips')
    .select(`
      id,
      user_id,
      name,
      notes,
      created_at,
      trip_events (
        events (
          id,
          name,
          date,
          venues ( name )
        )
      )
    `)
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  if (error) {
    throw readError('los viajes', error)
  }

  return (data ?? []).map((row) => {
    const rawEvents = (row.trip_events ?? []) as unknown as Array<{
      events: { id: string; name: string | null; date: string; venues: { name: string } | null } | null
    }>
    return {
      id: row.id,
      user_id: row.user_id,
      name: row.name,
      notes: row.notes,
      created_at: row.created_at,
      events: rawEvents
        .map((te) => te.events)
        .filter((ev): ev is NonNullable<typeof ev> => ev !== null)
        .map((ev) => ({
          id: ev.id,
          name: ev.name,
          date: ev.date,
          venue_name: ev.venues?.name ?? null,
        })),
    }
  })
}

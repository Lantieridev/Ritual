import { createClient } from '@/src/core/lib/supabase/server'
import type { Venue } from '@/src/core/types'
import { readError } from '@/src/core/lib/read-error'
import { afterCursorFilter, clampLimit, decodeCursor, toPage, type Page } from '@/src/core/pagination/cursor'

export interface VenueWithEvents extends Venue {
  events: Array<{
    id: string
    name: string | null
    date: string
    lineups: Array<{ artists: { name: string } }>
    /** zone: texto libre ("Campo General") — issue #28, "el plano" de la ficha de Sede. */
    attendance: Array<{ status: string; zone: string | null }>
  }>
}

export type VenueEvent = VenueWithEvents['events'][number]

export type VenueTipCategory = 'estacionamiento' | 'cola' | 'que_llevar' | 'otro'

export interface VenueTip {
  id: string
  venue_id: string
  category: VenueTipCategory
  body: string
  created_at: string
}

export async function getVenues(): Promise<Venue[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('venues')
    .select('id, name, city, country, address, lat, lng')
    .order('name', { ascending: true })
  if (error) {
    throw readError('las sedes', error)
  }
  return (data ?? []) as Venue[]
}

export async function getVenueById(id: string): Promise<VenueWithEvents | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('venues')
    .select(`
      id, name, city, country, address, lat, lng,
      events (
        id, name, date,
        lineups ( artists ( name ) ),
        attendance!left ( status, zone )
      )
    `)
    .eq('id', id)
    .single()

  if (error) {
    if (error.code === 'PGRST116') return null
    throw readError('la sede', error)
  }
  if (!data) return null

  // Ordenar eventos por fecha descendente
  const venue = data as unknown as VenueWithEvents
  venue.events = (venue.events ?? []).sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  )
  return venue
}

/**
 * Sólo la dirección y coordenadas de una sede — para el hero de Hoy mobile
 * (issue #82/#8), que necesita ubicación exacta pero no el historial de
 * shows completo de `getVenueById`.
 */
export async function getVenueLocation(
  id: string
): Promise<Pick<Venue, 'address' | 'lat' | 'lng'> | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('venues')
    .select('address, lat, lng')
    .eq('id', id)
    .single()

  if (error || !data) return null
  return data as Pick<Venue, 'address' | 'lat' | 'lng'>
}

/**
 * Historial de shows de sedes, para el DataLoader de `Venue.events`. Pedir
 * `events` sobre `getVenues()` (que no incluye la relación) disparaba un
 * `getVenueById` — detalle anidado completo — por sede en la query de
 * listado, de ahí el batching.
 *
 * Consulta `events` directo por `venue_id` en vez de `venues` con el embed,
 * porque acá el punto de entrada es el lote de sedes y lo que se necesita son
 * sus eventos agrupados.
 */
export async function getVenueEventsBatch(
  venueIds: readonly string[]
): Promise<VenueEvent[][]> {
  if (venueIds.length === 0) return []

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('events')
    .select(`
      id, name, date, venue_id,
      lineups ( artists ( name ) ),
      attendance!left ( status, zone )
    `)
    .in('venue_id', venueIds as string[])
    .order('date', { ascending: false })

  if (error) {
    console.error('Error cargando shows por sede:', error)
    return venueIds.map(() => [])
  }

  const rows = (data ?? []) as unknown as Array<VenueEvent & { venue_id: string }>

  const byVenue = new Map<string, VenueEvent[]>()
  for (const row of rows) {
    const list = byVenue.get(row.venue_id)
    if (list) list.push(row)
    else byVenue.set(row.venue_id, [row])
  }

  return venueIds.map((id) => byVenue.get(id) ?? [])
}

/**
 * Versión por lote, para el DataLoader de `Venue.tips` — misma razón que
 * `getVenueEventsBatch`: sin esto, pedir `tips` sobre una lista de sedes
 * dispararía una consulta por sede.
 */
export async function getVenueTipsBatch(venueIds: readonly string[]): Promise<VenueTip[][]> {
  if (venueIds.length === 0) return []

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('venue_tips')
    .select('id, venue_id, category, body, created_at')
    .in('venue_id', venueIds as string[])
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error cargando tips de sedes:', error)
    return venueIds.map(() => [])
  }

  const rows = (data ?? []) as VenueTip[]
  const byVenue = new Map<string, VenueTip[]>()
  for (const row of rows) {
    const list = byVenue.get(row.venue_id)
    if (list) list.push(row)
    else byVenue.set(row.venue_id, [row])
  }
  return venueIds.map((id) => byVenue.get(id) ?? [])
}

export type VenueListItem = Pick<Venue, 'id' | 'name' | 'city' | 'country' | 'address'>

/** One keyset page of the venue catalog (name, then id), only the columns the list shows. */
export async function getVenuesPage(options: { cursor?: string | null; limit?: number } = {}): Promise<Page<VenueListItem>> {
  const limit = clampLimit(options.limit)
  const cursor = decodeCursor(options.cursor)
  const supabase = await createClient()
  let query = supabase.from('venues').select('id, name, city, country, address')
  if (cursor) query = query.or(afterCursorFilter('name', cursor, 'asc'))
  const { data, error } = await query.order('name', { ascending: true }).order('id', { ascending: true }).limit(limit + 1)
  if (error) throw readError('las sedes', error)
  return toPage((data ?? []) as VenueListItem[], limit, (v) => ({ k: v.name, id: v.id }))
}

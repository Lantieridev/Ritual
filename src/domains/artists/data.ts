import { createClient } from '@/src/core/lib/supabase/server'
import type { Artist } from '@/src/core/types'
import { readError } from '@/src/core/lib/read-error'
import { afterCursorFilter, clampLimit, decodeCursor, toPage, type Page } from '@/src/core/pagination/cursor'

export interface ArtistWithEvents extends Artist {
  events: Array<{
    id: string
    name: string | null
    date: string
    venues: { name: string; city: string | null } | null
    event_photos: Array<{ storage_path: string; caption: string | null }>
    attendance: Array<{ status: string; rating: number | null; review: string | null }>
  }>
}

export type ArtistEvent = ArtistWithEvents['events'][number]

export async function getArtists(): Promise<Artist[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('artists')
    .select('id, name, genre, image_url, image_credit, image_license, image_source_url, spotify_id')
    .order('name', { ascending: true })
  if (error) {
    throw readError('los artistas', error)
  }
  return (data ?? []) as Artist[]
}

export async function getArtistById(id: string): Promise<ArtistWithEvents | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('artists')
    .select(`
      id, name, genre, image_url, image_credit, image_license, image_source_url, spotify_id,
      lineups (
        events (
          id, name, date,
          venues ( name, city ),
          event_photos ( storage_path, caption ),
          attendance!left ( status, rating, review )
        )
      )
    `)
    .eq('id', id)
    .single()

  if (error) {
    if (error.code === 'PGRST116') return null
    throw readError('el artista', error)
  }
  if (!data) return null

  type RawEvent = ArtistWithEvents['events'][number]
  type RawArtist = Artist & { lineups: Array<{ events: RawEvent | null }> }

  const artist = data as unknown as RawArtist

  // Aplanar eventos del lineup
  const events = (artist.lineups ?? [])
    .map((l) => l.events)
    .filter((e): e is RawEvent => e !== null)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

  return {
    id: artist.id,
    name: artist.name,
    genre: artist.genre,
    image_url: artist.image_url,
    spotify_id: artist.spotify_id,
    events,
  } as ArtistWithEvents
}

/**
 * Historial de shows de artistas, para el DataLoader de `Artist.events`.
 * Resolver ese campo con `getArtistById` (un select anidado de cuatro
 * niveles) por artista disparaba uno de esos por fila en la query de
 * listado — de ahí el batching.
 *
 * Devuelve un array alineado con `artistIds`, que es el contrato que espera
 * DataLoader: misma longitud y mismo orden que las claves.
 */
export async function getArtistEventsBatch(
  artistIds: readonly string[]
): Promise<ArtistEvent[][]> {
  if (artistIds.length === 0) return []

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('lineups')
    .select(`
      artist_id,
      events (
        id, name, date,
        venues ( name, city ),
        event_photos ( storage_path, caption ),
        attendance!left ( status, rating, review )
      )
    `)
    .in('artist_id', artistIds as string[])

  if (error) {
    console.error('Error cargando shows por artista:', error)
    return artistIds.map(() => [])
  }

  const rows = (data ?? []) as unknown as Array<{ artist_id: string; events: ArtistEvent | null }>

  const byArtist = new Map<string, ArtistEvent[]>()
  for (const row of rows) {
    if (!row.events) continue
    const list = byArtist.get(row.artist_id)
    if (list) list.push(row.events)
    else byArtist.set(row.artist_id, [row.events])
  }

  return artistIds.map((id) =>
    (byArtist.get(id) ?? []).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
  )
}

export type CatalogArtist = Pick<Artist, 'id' | 'name' | 'genre' | 'image_url' | 'spotify_id'>

const ARTIST_COLUMNS = 'id, name, genre, image_url, spotify_id'

/**
 * The artists the collection shelves are built from: the ones the user saw
 * (matched by name) or wishlisted. Bounded by the user's own history, not the catalog.
 */
export async function getCollectionArtists(names: readonly string[], wishlistIds: readonly string[]): Promise<Artist[]> {
  if (names.length === 0 && wishlistIds.length === 0) return []
  const quote = (value: string) => `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
  const filters = [
    names.length > 0 ? `name.in.(${names.map(quote).join(',')})` : null,
    wishlistIds.length > 0 ? `id.in.(${wishlistIds.map(quote).join(',')})` : null,
  ].filter(Boolean)
  const supabase = await createClient()
  const { data, error } = await supabase.from('artists').select(ARTIST_COLUMNS).or(filters.join(',')).order('name', { ascending: true })
  if (error) throw readError('los artistas', error)
  return (data ?? []) as Artist[]
}

/** One keyset page of the catalog (name, then id), leaving out artists already shown on a shelf. */
export async function getCatalogArtistsPage(
  options: { cursor?: string | null; limit?: number; excludeIds?: readonly string[] } = {},
): Promise<Page<CatalogArtist>> {
  const limit = clampLimit(options.limit)
  const cursor = decodeCursor(options.cursor)
  const supabase = await createClient()
  let query = supabase.from('artists').select(ARTIST_COLUMNS)
  if (cursor) query = query.or(afterCursorFilter('name', cursor, 'asc'))
  const exclude = (options.excludeIds ?? []).filter((id) => /^[0-9a-f-]{36}$/i.test(id))
  if (exclude.length > 0) query = query.not('id', 'in', `(${exclude.join(',')})`)
  const { data, error } = await query.order('name', { ascending: true }).order('id', { ascending: true }).limit(limit + 1)
  if (error) throw readError('los artistas', error)
  return toPage((data ?? []) as CatalogArtist[], limit, (a) => ({ k: a.name, id: a.id }))
}

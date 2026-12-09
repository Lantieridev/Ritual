import { createClient } from '@/src/core/lib/supabase/server'
import { sanitizeText, sanitizeError, escapeLikeWildcards } from '@/src/core/lib/validation'
import { findOrCreateByName } from '@/src/core/lib/find-or-create'
import { geocodeVenue } from '@/src/core/lib/nominatim'
import { getCurrentUserId } from '@/src/core/auth/session'
import type { ActionResult, Venue, VenueCreateInput } from '@/src/core/types'
import { getVenues, getVenuesPage, getVenueById, getVenueLocation as getVenueLocationData, getVenueEventsBatch, getVenueTipsBatch } from './data'
import { buildDemoData, getDemoTips, isDemoId } from '@/src/domains/demo/data'
import type { VenueListItem, VenueWithEvents, VenueEvent, VenueTip, VenueTipCategory } from './data'
import { pageFromSorted, type Page } from '@/src/core/pagination/cursor'

export type { VenueWithEvents, VenueEvent, VenueTip, VenueTipCategory }

const VENUE_TIP_CATEGORIES: VenueTipCategory[] = ['estacionamiento', 'cola', 'que_llevar', 'otro']
const MAX_TIP_BODY = 500

/**
 * Use-case / application-service layer for the venues domain.
 *
 * Server Components (app/venues/**, app/coleccion, app/events/**) and the
 * GraphQL resolver (src/graphql/venues.ts) call through here instead of
 * importing ./data directly — see issue #25. This is the seam: swapping the
 * data source or schema later (moving off Supabase, renaming a column) only
 * requires changes in data.ts and here, never in a page component or the
 * GraphQL layer.
 *
 * The write side lives here too, now that actions.ts is gone (issue #23):
 * GraphQL is the only transport for venue mutations, so the redirect-free
 * core functions that used to back both the Server Action and the resolver
 * only have one caller left, and this is where it belongs.
 */

const MAX_NAME = 200
const MAX_CITY = 100
const MAX_ADDRESS = 300
const MAX_COUNTRY = 100

/** Lists every venue in the shared catalog, alphabetically. */
export async function listVenues(): Promise<Venue[]> {
  const userId = await getCurrentUserId()
  if (userId === null) return buildDemoData().venues
  return getVenues()
}

/** Finds one venue by id, with its show history attached. */
export async function findVenueById(id: string): Promise<VenueWithEvents | null> {
  if (!isDemoId(id)) return getVenueById(id)
  const userId = await getCurrentUserId()
  return userId === null ? buildDemoData().venues.find((venue) => venue.id === id) ?? null : null
}

/** Sólo dirección y coordenadas de una sede — para el hero de Hoy mobile (issue #82/#8). */
export async function getVenueLocation(id: string): Promise<Pick<Venue, 'address' | 'lat' | 'lng'> | null> {
  const userId = await getCurrentUserId()
  if (userId === null && isDemoId(id)) {
    const venue = buildDemoData().venues.find((candidate) => candidate.id === id)
    return venue ? { address: venue.address ?? null, lat: venue.lat ?? null, lng: venue.lng ?? null } : null
  }
  return getVenueLocationData(id)
}

/** Versión por lote de `findVenueById(...).events`, para el DataLoader de `Venue.events`. */
export async function listVenueEventsBatch(venueIds: readonly string[]): Promise<VenueEvent[][]> {
  const userId = await getCurrentUserId()
  if (userId === null && venueIds.every(isDemoId)) {
    const venues = buildDemoData().venues
    return venueIds.map((id) => venues.find((venue) => venue.id === id)?.events ?? [])
  }
  return getVenueEventsBatch(venueIds)
}

/** Versión por lote de los tips de una sede (issue #60), para el DataLoader de `Venue.tips`. */
export async function listVenueTipsBatch(venueIds: readonly string[]): Promise<VenueTip[][]> {
  const userId = await getCurrentUserId()
  if (userId === null && venueIds.every(isDemoId)) return venueIds.map((id) => getDemoTips(id))
  return getVenueTipsBatch(venueIds)
}

/**
 * Publica un tip sobre una sede. La autoría y el rate limit los pone el
 * trigger check_creation_rate_limit (mismo que artists/venues/events), no
 * esta función — acá sólo se valida forma.
 */
export async function addVenueTip(
  venueId: string,
  body: string,
  category: VenueTipCategory
): Promise<ActionResult<{ id?: string }>> {
  const userId = await getCurrentUserId()
  if (!userId) return { error: 'Usuario no autenticado' }

  const cleanBody = sanitizeText(body, MAX_TIP_BODY)
  if (!cleanBody) return { error: 'El tip no puede estar vacío.' }
  if (!VENUE_TIP_CATEGORIES.includes(category)) return { error: 'Categoría inválida.' }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('venue_tips')
    .insert({ venue_id: venueId, body: cleanBody, category })
    .select('id')
    .single()

  if (error) {
    console.error('Error publicando tip de sede:', error)
    if (error.message?.includes('rate_limit_exceeded')) {
      return { error: 'Ya publicaste varios tips esta hora — probá de nuevo más tarde.' }
    }
    return { error: sanitizeError(error) }
  }
  return { id: data.id }
}

/** Borra un tip propio (o cualquiera, si quien llama es moderador — lo decide RLS). */
export async function removeVenueTip(id: string): Promise<ActionResult> {
  const userId = await getCurrentUserId()
  if (!userId) return { error: 'Usuario no autenticado' }

  const supabase = await createClient()
  // .select() de vuelta para distinguir "no había permiso" (RLS bloqueó el
  // delete, 0 filas afectadas, sin error) de un borrado real — mismo patrón
  // que removeEvent/removeFestival.
  const { data, error } = await supabase.from('venue_tips').delete().eq('id', id).select('id')

  if (error) {
    console.error('Error borrando tip de sede:', error)
    return { error: sanitizeError(error) }
  }
  if (!data || data.length === 0) {
    return { error: 'No podés borrar este tip.' }
  }
  return {}
}

/**
 * Inserta la sede y devuelve su id. Nunca redirige — la navegación después
 * de crear la decide el cliente, que es quien dispara la mutation.
 */
export async function insertVenue(
  formData: VenueCreateInput
): Promise<ActionResult<{ id?: string; existingId?: string }>> {
  const userId = await getCurrentUserId()
  if (!userId) return { error: 'Usuario no autenticado' }

  const name = sanitizeText(formData.name, MAX_NAME)
  if (!name) return { error: 'El nombre de la sede es obligatorio.' }

  const city = sanitizeText(formData.city, MAX_CITY)
  const address = sanitizeText(formData.address, MAX_ADDRESS)
  const country = sanitizeText(formData.country, MAX_COUNTRY)

  // Las coordenadas se resuelven acá y no en un job posterior porque son lo
  // que enciende el clima del show: una sede recién creada ya lo muestra.
  // `geocodeVenue` nunca tira y devuelve null ante cualquier problema, así que
  // la sede se crea igual sin coordenadas — no vale bloquear un alta por un
  // servicio de terceros (ADR 0003).
  const { lat, lng } = await geocodeVenue({ name, address, city, country })

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('venues')
    .insert({
      name,
      city,
      address,
      country,
      lat,
      lng,
    })
    .select('id')
    .single()
  if (error) {
    console.error('Error creando sede:', error)
    // La sede ya existe (constraint venues_name_key_unique) — en vez del
    // mensaje genérico de sanitizeError, buscamos la fila existente para
    // que el usuario pueda ir directo a usarla en vez de quedar sin salida.
    if (error.code === '23505') {
      const { data: existing } = await supabase
        .from('venues')
        .select('id')
        .ilike('name', escapeLikeWildcards(name))
        .single()
      return { error: 'Ya existe una sede con ese nombre.', existingId: existing?.id, errorCode: 'CONFLICT' }
    }
    return { error: sanitizeError(error) }
  }
  return { id: data.id }
}

/**
 * Busca una sede por nombre o la crea — para el autocompletado inline del
 * formulario de recital: si la sede no existe todavía, se puede crear sin
 * abandonar el form ni perder lo ya cargado.
 */
export async function findOrCreateVenue(
  name: string,
  city?: string,
  country?: string
): Promise<ActionResult<{ id?: string }>> {
  const userId = await getCurrentUserId()
  if (!userId) return { error: 'Usuario no autenticado' }

  const cleanName = sanitizeText(name, MAX_NAME)
  if (!cleanName) return { error: 'El nombre de la sede es obligatorio.' }

  const cleanCity = sanitizeText(city, MAX_CITY)
  const cleanCountry = sanitizeText(country, MAX_COUNTRY)

  // Se geocodifica antes del upsert y no después porque `findOrCreateByName`
  // es atómico y no distingue "creada" de "ya existía". En la práctica este
  // camino viene del combobox, que sólo ofrece "+ Crear" cuando no hubo match,
  // así que casi siempre es un alta real. `ignoreDuplicates` protege el caso
  // de carrera: si la sede ya existía, sus coordenadas no se pisan.
  const { lat, lng } = await geocodeVenue({
    name: cleanName,
    city: cleanCity,
    country: cleanCountry,
  })

  const supabase = await createClient()
  const result = await findOrCreateByName(supabase, 'venues', cleanName, {
    city: cleanCity,
    country: cleanCountry,
    lat,
    lng,
  })
  if ('error' in result) return { error: result.error }

  return { id: result.id }
}

/** One page of the venue catalog; sample data pages the same way for signed-out visitors. */
export async function listVenuesPage(options: { cursor?: string | null; limit?: number } = {}): Promise<Page<VenueListItem>> {
  const userId = await getCurrentUserId()
  if (userId === null) {
    return pageFromSorted(buildDemoData().venues, (v) => ({ k: v.name, id: v.id }), options)
  }
  return getVenuesPage(options)
}
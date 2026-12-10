import { cache } from 'react'
import { after } from 'next/server'
import { createClient } from '@/src/core/lib/supabase/server'
import { validateUUID, validateDate, sanitizeText, sanitizeError, safeHref } from '@/src/core/lib/validation'
import { findOrCreateByName } from '@/src/core/lib/find-or-create'
import { parseExternalDateTime, hasTimeOfDay, combineDateAndTime } from '@/src/core/lib/dates'
import { getCurrentUserId } from '@/src/core/auth/session'
import type { ActionResult, EventCreateInput, EventUpdateInput, FutureEvent, EventWithRelations } from '@/src/core/types'
import { getEvents, getEventsWithAttendance, getEventById, getEventIdsForSitemap, getMyEvents, getUpcomingEvents, getShowTonight, listSuggestionCandidates as loadSuggestionCandidates } from './data'
import type { EventWithAttendance, SuggestionCandidateRow } from './data'
import type { ShowTonight } from './show-tonight'
import { getAttendanceForEvent as getAttendanceForEventData, getAttendanceForEventsBatch as getAttendanceForEventsBatchData } from './attendance-data'
import type { EventAttendance } from './attendance-data'
import { getOrCreateAttendance, setAttendanceStatus, setTicket, saveMemory } from './attendance-actions'
import type { AttendanceStatus } from './attendance-actions'
import { getEventPhotos as getEventPhotosData, getEventPhotosBatch as getEventPhotosBatchData, uploadEventPhoto, deleteEventPhoto } from './photo-actions'
import type { EventPhoto } from './photo-actions'
import { getEventMessages as getEventMessagesData, addEventMessage } from './messages-data'
import type { EventMessage } from './messages-data'
import { buildDemoData, getDemoAttendance, getDemoAttendanceBatch, getDemoMessages, getDemoPhotos, getDemoSuggestionCandidates, isDemoId } from '@/src/domains/demo/data'
import { buildLineupRows } from './lineup-b2b'
import { enrichEventFromExternal } from './enrichment/enrich-event'

export type { EventWithRelations, EventWithAttendance, EventAttendance, AttendanceStatus, EventPhoto, EventMessage, ShowTonight, SuggestionCandidateRow }

/**
 * Attendance y fotos de un evento puntual: mismos casos de uso, repartidos en
 * attendance-data.ts/attendance-actions.ts/photo-actions.ts porque son un
 * costado bien separado de la escritura del evento en sí (arriba). Se
 * reexportan acá para que sean el único seam del dominio — antes `app/` y
 * `src/graphql/` los importaban directo de esos tres archivos.
 */
export {
  getOrCreateAttendance,
  setAttendanceStatus,
  setTicket,
  saveMemory,
  uploadEventPhoto,
  deleteEventPhoto,
  addEventMessage,
}

export async function getAttendanceForEvent(eventId: string): Promise<EventAttendance | null> {
  const userId = await getCurrentUserId()
  if (userId === null && isDemoId(eventId)) return getDemoAttendance(eventId)
  return getAttendanceForEventData(eventId)
}

export async function getAttendanceForEventsBatch(
  eventIds: readonly string[],
  userId: string
): Promise<(EventAttendance | null)[]> {
  if (userId === null && eventIds.every(isDemoId)) return getDemoAttendanceBatch(eventIds)
  return getAttendanceForEventsBatchData(eventIds, userId)
}

export async function getEventPhotos(eventId: string): Promise<EventPhoto[]> {
  const userId = await getCurrentUserId()
  if (userId === null && isDemoId(eventId)) return getDemoPhotos(eventId)
  return getEventPhotosData(eventId)
}

export async function getEventPhotosBatch(eventIds: readonly string[]): Promise<EventPhoto[][]> {
  const userId = await getCurrentUserId()
  if (userId === null && eventIds.every(isDemoId)) return eventIds.map(() => [])
  return getEventPhotosBatchData(eventIds)
}

export async function getEventMessages(eventId: string): Promise<EventMessage[]> {
  const userId = await getCurrentUserId()
  if (userId === null && isDemoId(eventId)) return getDemoMessages(eventId)
  return getEventMessagesData(eventId)
}

/**
 * Capa de casos de uso del dominio de eventos.
 *
 * El lado de escritura vive acá desde que se borró actions.ts (issue #23):
 * GraphQL es el único transporte de las mutations de eventos, así que las
 * funciones sin redirect que antes respaldaban tanto a la Server Action como
 * al resolver quedaron con un solo caller, y este es su lugar.
 *
 * Los wrappers que redirigían (createEvent/updateEvent/deleteEvent) no se
 * portaron: la navegación después de guardar la decide ahora el client
 * component que dispara la mutation, con router.push().
 */

/** Los shows de muestra del visitante más los del catálogo que todavía no marcó. */
function allDemoEvents(): EventWithRelations[] {
  const data = buildDemoData()
  return [...data.events, ...data.catalogEvents]
}

/** Catálogo de eventos, con venue y lineup embebidos. */
export async function listEvents(options?: { limit?: number; offset?: number }): Promise<EventWithRelations[]> {
  const userId = await getCurrentUserId()
  if (userId === null) return allDemoEvents()
  return getEvents(options)
}

/** Catálogo de eventos con la attendance del usuario actual ya resuelta (batch, sin N+1). */
export async function listEventsWithAttendance(
  options?: { limit?: number; offset?: number }
): Promise<EventWithAttendance[]> {
  const userId = await getCurrentUserId()
  if (userId === null) return buildDemoData().events
  return getEventsWithAttendance(options)
}

/** Un evento puntual por id, con venue y lineup embebidos. */
export async function findEventById(id: string): Promise<EventWithRelations | null> {
  if (!isDemoId(id)) return getEventById(id)
  const userId = await getCurrentUserId()
  return userId === null ? allDemoEvents().find((event) => event.id === id) ?? null : null
}

/** Sólo `id` y `date` de cada evento, para el sitemap. */
export async function listEventIdsForSitemap(): Promise<Array<{ id: string; date: string }>> {
  return getEventIdsForSitemap()
}

/**
 * Eventos del usuario actual (attendance propia), para Home, Wrapped y
 * Colección. Envuelto en `cache()` de React (D-7, coleccion-mobile): dentro
 * de la misma request de `/coleccion`, la vista de escritorio
 * (ArtistsShelvesView) y la vista mobile (CollectionDiaryView) llaman a esta
 * función cada una por su lado — `cache()` dedupea esas dos llamadas en una
 * sola consulta real, sin cruzar sesiones entre requests distintos (mismo
 * criterio que `getCurrentUserId`/`getEventWeatherCached`).
 */
export const listMyEvents = cache(async function listMyEvents(): Promise<EventWithAttendance[]> {
  const userId = await getCurrentUserId()
  if (userId === null) return buildDemoData().events
  return getMyEvents()
})

/** Próximos shows del catálogo entero, del más cercano en adelante — Home sin sesión. */
export async function listUpcomingEvents(limit?: number): Promise<EventWithRelations[]> {
  const userId = await getCurrentUserId()
  if (userId === null) {
    const now = Date.now()
    return allDemoEvents()
      .filter((event) => new Date(event.date).getTime() >= now)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .slice(0, limit ?? 6)
  }
  return getUpcomingEvents(limit)
}

/** El show al que el usuario va esta noche (issue #82), para la banda de "Tu entrada de hoy". */
export async function findShowTonight(userId: string, now?: Date): Promise<ShowTonight | null> {
  return getShowTonight(userId, now)
}

/** Catálogo 0-90 días para la franja de sugerencias del home (issue #81) — la única lista que trae lat/lng de sede. */
export async function listSuggestionCandidates(now?: Date): Promise<SuggestionCandidateRow[]> {
  const userId = await getCurrentUserId()
  if (userId === null) return getDemoSuggestionCandidates(now)
  return loadSuggestionCandidates(now)
}

const MAX_NAME_LENGTH = 200
const MAX_VENUE_NAME_LENGTH = 200
const MAX_ARTIST_NAME_LENGTH = 200
const MAX_LOCATION_LENGTH = 100
const MAX_NOTES_LENGTH = 5000
const TICKET_URL_ERROR = 'El link de entradas tiene que ser una dirección web que empiece con http:// o https://.'
const EDIT_FORBIDDEN_ERROR = 'Solo quien cargó el recital (mientras no esté verificado) o un moderador puede editarlo.'

/** Empty means "no link"; anything else must be a real http(s) URL. */
function validateTicketUrl(value: string | undefined): string | null {
  const url = value?.trim()
  if (!url) return null
  return /^https?:\/\//i.test(url) && safeHref(url) ? null : TICKET_URL_ERROR
}

function validateCreate(data: EventCreateInput): string | null {
  const name = sanitizeText(data.name, MAX_NAME_LENGTH)
  if (!name) return 'El nombre del recital es obligatorio.'
  const dateErr = validateDate(data.date)
  if (dateErr) return dateErr
  if (!data.venue_id) return 'Tenés que elegir una sede.'
  const venueIdErr = validateUUID(data.venue_id, 'Sede')
  if (venueIdErr) return venueIdErr
  return validateTicketUrl(data.ticket_url)
}

/**
 * El form manda la fecha sola ("YYYY-MM-DD") cuando el usuario dejó la hora
 * vacía. `events.date` es timestamptz, así que se guarda la medianoche local
 * (para no perder el día) y `time_known = false` conserva el "no sé la hora".
 */
function resolveEventDate(date: string): { date: string; time_known: boolean } {
  if (hasTimeOfDay(date)) return { date, time_known: true }
  return { date: combineDateAndTime(date, '00:00'), time_known: false }
}

/**
 * Inserta el evento (y su lineup, si se pasan artist_ids) y devuelve su id
 * — sin redirigir, misma razón que en los demás dominios: la mutation de
 * GraphQL nunca debería redirigir.
 */
export async function insertEvent(formData: EventCreateInput): Promise<ActionResult<{ id?: string }>> {
  const userId = await getCurrentUserId()
  if (!userId) return { error: 'Usuario no autenticado' }

  const err = validateCreate(formData)
  if (err) return { error: err }

  if (formData.artist_ids?.length) {
    const invalidId = formData.artist_ids.find((id) => validateUUID(id) !== null)
    if (invalidId) return { error: 'ID de artista inválido.' }
  }

  const name = sanitizeText(formData.name, MAX_NAME_LENGTH)!

  const supabase = await createClient()
  const { data: newEvent, error } = await supabase
    .from('events')
    .insert({
      name,
      ...resolveEventDate(formData.date),
      venue_id: formData.venue_id,
      ticket_url: formData.ticket_url?.trim() || null,
    })
    .select('id')
    .single()

  if (error || !newEvent) {
    console.error('Error creando evento:', error)
    return { error: sanitizeError(error) }
  }

  if (formData.artist_ids?.length) {
    const lineupRows = buildLineupRows(formData.artist_ids, formData.b2b_groups)
    const { error: lineupsError } = await supabase.from('lineups').insert(
      lineupRows.map((row) => ({ event_id: newEvent.id, ...row }))
    )
    if (lineupsError) {
      console.error('Error creando lineups:', lineupsError)
      // El recital ya se guardó — no reportamos éxito silencioso de algo que
      // quedó a medio hacer. El usuario tiene que enterarse y completarlo.
      return {
        error: 'El recital se guardó, pero no se pudieron guardar los artistas del lineup. Editalo para agregarlos.',
        id: newEvent.id,
      }
    }
  }

  // Enriquecimiento silencioso (issue #11): completa hora, póster y género
  // desde Ticketmaster DESPUÉS de responder. after() nunca demora el guardado
  // y enrichEventFromExternal nunca lanza, así que una API caída no puede
  // convertir un show creado en un error (mismo criterio que modifyProfile).
  after(() => enrichEventFromExternal(supabase, newEvent.id))

  return { id: newEvent.id }
}

/**
 * Crea en nuestra base un recital a partir de un evento externo (Ticketmaster, Setlist.fm, Last.fm, etc.).
 * Busca o crea sede y artista para no duplicar.
 *
 * `notes` es opcional y se usa para el setlist real que trae Setlist.fm al
 * importar un show pasado — antes se mostraba y se descartaba, obligando a
 * reescribirlo a mano. Como un setlist solo existe para shows que ya
 * pasaron, la asistencia se crea directamente en 'went' para que las notas
 * queden visibles y editables sin un paso extra.
 */
export async function addExternalEvent(
  event: FutureEvent,
  artistNameForLineup?: string,
  notes?: string
): Promise<ActionResult<{ eventId?: string }>> {
  const userId = await getCurrentUserId()
  if (!userId) return { error: 'Usuario no autenticado' }

  const venueName = sanitizeText(event.venue?.name, MAX_VENUE_NAME_LENGTH)
  if (!venueName) return { error: 'El evento no tiene sede.' }

  // `events.date` es `timestamptz not null`, y varias fuentes externas mandan
  // la fecha en prosa ("Domingo 30 de Agosto, 2026") o abreviada sin año
  // ("13 SEP"). Pasar el crudo hacía que Postgres rechazara el insert y que
  // `sanitizeError` lo devolviera como un error genérico, así que importar
  // sólo funcionaba desde las fuentes que ya mandaban ISO.
  const parsedDate = parseExternalDateTime(event.datetime)
  if (!parsedDate) {
    return { error: 'No se pudo interpretar la fecha del evento. Cargalo a mano.' }
  }
  const dateStr = parsedDate.toISOString()

  const artistName =
    sanitizeText(artistNameForLineup, MAX_ARTIST_NAME_LENGTH) ||
    sanitizeText(event.lineup?.[0], MAX_ARTIST_NAME_LENGTH) ||
    sanitizeText(event.title, MAX_ARTIST_NAME_LENGTH) ||
    'Artista'

  const eventName = sanitizeText(event.title, MAX_NAME_LENGTH) || `${artistName} @ ${venueName}`

  const supabase = await createClient()

  const venue = await findOrCreateByName(supabase, 'venues', venueName, {
    city: sanitizeText(event.venue.city, MAX_LOCATION_LENGTH),
    country: sanitizeText(event.venue.country, MAX_LOCATION_LENGTH),
  })
  if ('error' in venue) return { error: venue.error }

  const artist = await findOrCreateByName(supabase, 'artists', artistName)
  if ('error' in artist) return { error: artist.error }

  const { data: newEvent, error: eventErr } = await supabase
    .from('events')
    .insert({
      name: eventName,
      date: dateStr,
      venue_id: venue.id,
    })
    .select('id')
    .single()

  if (eventErr || !newEvent) {
    console.error('Error creando evento:', eventErr)
    return { error: sanitizeError(eventErr) }
  }

  const { error: lineupErr } = await supabase
    .from('lineups')
    .insert({ event_id: newEvent.id, artist_id: artist.id })

  if (lineupErr) {
    console.error('Error creando lineup:', lineupErr)
    // El recital ya se guardó — no reportamos éxito silencioso de algo que
    // quedó a medio hacer. El usuario tiene que enterarse y completarlo.
    return {
      error: 'El recital se guardó, pero no se pudo guardar el artista del lineup. Editalo para agregarlo.',
      eventId: newEvent.id,
    }
  }

  const sanitizedNotes = sanitizeText(notes, MAX_NOTES_LENGTH)
  if (sanitizedNotes) {
    const { error: attendanceErr } = await supabase.from('attendance').upsert(
      { event_id: newEvent.id, user_id: userId, status: 'went', notes: sanitizedNotes },
      { onConflict: 'event_id,user_id' }
    )
    if (attendanceErr) {
      // No bloqueamos el alta por esto — el setlist es una comodidad, no
      // datos esenciales como el lineup. El usuario puede cargarlo a mano.
      console.error('Error guardando notas iniciales:', attendanceErr)
    }
  }

  // Return the new event ID — the client component handles navigation.
  // DO NOT call redirect() here: it throws NEXT_REDIRECT which useTransition
  // silently swallows, making the button appear to do nothing.
  return { eventId: newEvent.id }
}

/** Whether the signed-in user may edit this event (same rule RLS applies). */
export async function canEditEvent(id: string): Promise<boolean> {
  if (!(await getCurrentUserId()) || validateUUID(id) !== null) return false
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('can_edit_event', { p_event_id: id })
  if (error) console.error('Error checking event edit permission:', error)
  return data === true
}

/** Actualiza el evento (y su lineup) sin redirigir — misma razón que insertEvent. */
export async function modifyEvent(id: string, formData: EventUpdateInput): Promise<ActionResult> {
  const userId = await getCurrentUserId()
  if (!userId) return { error: 'Usuario no autenticado' }

  const idErr = validateUUID(id, 'Evento')
  if (idErr) return { error: idErr }

  // Validar todo antes de tocar la DB — evita instanciar un cliente para
  // una request que ya sabemos que va a fallar.
  if (formData.date !== undefined) {
    const dateErr = validateDate(formData.date)
    if (dateErr) return { error: dateErr }
  }
  if (formData.venue_id) {
    const venueErr = validateUUID(formData.venue_id, 'Sede')
    if (venueErr) return { error: venueErr }
  }
  const ticketErr = validateTicketUrl(formData.ticket_url)
  if (ticketErr) return { error: ticketErr }

  if (formData.artist_ids !== undefined && formData.artist_ids.length > 0) {
    const invalidId = formData.artist_ids.find((aid) => validateUUID(aid) !== null)
    if (invalidId) return { error: 'ID de artista inválido.' }
  }

  const supabase = await createClient()

  // RLS filters a forbidden update silently (0 rows, no error), so ask first.
  const { data: allowed, error: permissionError } = await supabase.rpc('can_edit_event', { p_event_id: id })
  if (permissionError) {
    console.error('Error checking event edit permission:', permissionError)
    return { error: sanitizeError(permissionError) }
  }
  if (!allowed) return { error: EDIT_FORBIDDEN_ERROR }

  const payload: {
    name?: string | null
    date?: string
    time_known?: boolean
    venue_id?: string | null
    ticket_url?: string | null
  } = {}

  if (formData.name !== undefined) {
    payload.name = sanitizeText(formData.name, MAX_NAME_LENGTH)
  }
  if (formData.date !== undefined) {
    Object.assign(payload, resolveEventDate(formData.date))
  }
  if (formData.venue_id !== undefined) {
    payload.venue_id = formData.venue_id || null
  }
  if (formData.ticket_url !== undefined) {
    payload.ticket_url = formData.ticket_url.trim() || null
  }

  if (Object.keys(payload).length > 0) {
    const { data: updated, error } = await supabase.from('events').update(payload).eq('id', id).select('id')
    if (error) {
      console.error('Error actualizando evento:', error)
      return { error: sanitizeError(error) }
    }
    if (!updated?.length) return { error: 'No se pudo guardar: el recital no existe o no tenés permiso para editarlo.' }
  }

  if (formData.artist_ids !== undefined) {
    const lineupRows =
      formData.artist_ids.length > 0
        ? buildLineupRows(formData.artist_ids, formData.b2b_groups).map((row) => ({
            ...row,
            stage: null as string | null,
            start_time: null as string | null,
            is_headliner: false,
          }))
        : []
    const { error: lineupErr } = await supabase.rpc('replace_event_lineup', {
      p_event_id: id,
      p_rows: lineupRows,
    })
    if (lineupErr) {
      const isMissingRpc =
        lineupErr.code === 'PGRST202' ||
        lineupErr.code === '42883' ||
        lineupErr.message?.includes('Could not find the function')
      if (!isMissingRpc) {
        console.error('Error reemplazando lineups:', lineupErr)
        return { error: sanitizeError(lineupErr) }
      }
      // Graceful fallback until 20261219000000_replace_event_lineup_rpc.sql is applied
      const { error: delErr } = await supabase.from('lineups').delete().eq('event_id', id)
      if (delErr) {
        console.error('Error eliminando lineups:', delErr)
        return { error: sanitizeError(delErr) }
      }
      if (lineupRows.length > 0) {
        const { error: insErr } = await supabase.from('lineups').insert(
          lineupRows.map((row) => ({ event_id: id, ...row }))
        )
        if (insErr) {
          console.error('Error insertando lineups:', insErr)
          return { error: sanitizeError(insErr) }
        }
      }
    }
  }

  return {}
}

/** Borra el evento (y su lineup) sin redirigir — misma razón que insertEvent. */
export async function removeEvent(id: string): Promise<ActionResult> {
  const userId = await getCurrentUserId()
  if (!userId) return { error: 'Usuario no autenticado' }

  const idErr = validateUUID(id, 'Evento')
  if (idErr) return { error: idErr }

  const supabase = await createClient()

  // El permiso se chequea antes de tocar nada. `lineups` no tiene ON DELETE
  // CASCADE, así que hay que borrarlo primero para que el DELETE del evento no
  // choque contra la foreign key — y si el borrado del evento después lo
  // frenara RLS, el recital quedaría sin lineup igual. Preguntar primero evita
  // esa pérdida parcial.
  const { data: canDelete, error: roleError } = await supabase.rpc('is_moderator')
  if (roleError) {
    console.error('No se pudo verificar el rol para eliminar el evento:', roleError)
    return { error: sanitizeError(roleError) }
  }
  if (!canDelete) {
    return { error: 'Solo un moderador puede eliminar un recital del catálogo.' }
  }

  const { error: lineupsError } = await supabase.from('lineups').delete().eq('event_id', id)
  if (lineupsError) {
    console.error('Error eliminando lineups:', lineupsError)
    return { error: sanitizeError(lineupsError) }
  }

  // Se pide la fila borrada de vuelta: un DELETE que RLS bloquea no es un
  // error para PostgREST, afecta 0 filas y devuelve `error: null`. Sin este
  // chequeo, un borrado denegado se reportaba como éxito.
  const { data: deleted, error: eventError } = await supabase
    .from('events')
    .delete()
    .eq('id', id)
    .select('id')

  if (eventError) {
    console.error('Error eliminando evento:', eventError)
    return { error: sanitizeError(eventError) }
  }
  if (!deleted || deleted.length === 0) {
    return { error: 'No se pudo eliminar el recital.' }
  }

  return {}
}

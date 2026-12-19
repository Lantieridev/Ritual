import { isTicketmasterConfigured, searchTicketmasterEvents } from '@/src/core/lib/ticketmaster'
import { getSetlistsByArtist, isSetlistFmConfigured, normalizeSetlist } from '@/src/core/lib/setlistfm'
import type { createClient } from '@/src/core/lib/supabase/server'
import { findConfidentMatch, findConfidentSetlistMatch, hasRealTime } from './match'
import { parseTicketOcrText } from './ticket-ocr'
import { applyEstimatedTime, getTypicalVenueDatetime } from './venue-typical-time'

type SupabaseClient = Awaited<ReturnType<typeof createClient>>

export interface EnrichEventOptions {
  ticketOcrText?: string
}

interface EventRow {
  id: string
  name: string | null
  date: string
  time_known: boolean
  poster_url: string | null
  setlist: string[] | null
  venue_id: string | null
  venues: { name: string; city: string | null } | null
  lineups: Array<{
    is_headliner?: boolean | null
    artists: { id: string; name: string; genre: string | null } | null
  }> | null
}

const EVENT_SELECT = `
  id, name, date, time_known, poster_url, setlist, venue_id,
  venues ( name, city ),
  lineups ( is_headliner, artists ( id, name, genre ) )
`

/**
 * Completa en silencio la hora real, el póster y el género de un show recién
 * cargado a mano, a partir de Ticketmaster (issue #11). Corre desde `after()`,
 * cuando la respuesta al usuario ya salió, así que jamás debe lanzar: sin API
 * key, con la API caída o sin match no hace nada (ADR 0003).
 *
 * Sólo escribe campos vacíos, y cada escritura lleva su propia guarda en el
 * `where`: si el usuario edita el show entre el guardado y este job, gana el
 * usuario.
 */
export async function enrichEventFromExternal(
  supabase: SupabaseClient,
  eventId: string,
  options?: EnrichEventOptions
): Promise<void> {
  try {
    await enrich(supabase, eventId, options)
  } catch (error) {
    console.warn('Enriquecimiento del evento falló:', error)
  }
}

async function enrich(
  supabase: SupabaseClient,
  eventId: string,
  options?: EnrichEventOptions
): Promise<void> {
  const { data, error } = await supabase.from('events').select(EVENT_SELECT).eq('id', eventId).single()
  const event = data as unknown as EventRow | null
  if (error || !event) {
    console.warn('Enriquecimiento: no se pudo leer el evento', eventId, error)
    return
  }

  const lineup = event.lineups ?? []
  const headliner = (lineup.find((row) => row.is_headliner) ?? lineup[0])?.artists ?? null
  const ocrHints = options?.ticketOcrText ? parseTicketOcrText(options.ticketOcrText) : null
  const keyword = headliner?.name ?? event.name ?? ocrHints?.lines[0] ?? undefined
  const city = event.venues?.city ?? undefined
  const showToMatch = {
    date: ocrHints?.date ?? event.date,
    venueName: event.venues?.name ?? null,
    venueCity: event.venues?.city ?? null,
  }

  let timeResolved = event.time_known

  if (isTicketmasterConfigured()) {
    const { events: candidates, error: searchError } = await searchTicketmasterEvents({ keyword, city })
    if (searchError) {
      console.warn('Enriquecimiento: la búsqueda en Ticketmaster falló:', searchError)
    } else {
      const match = findConfidentMatch(showToMatch, candidates)
      if (match) {
        if (!event.time_known && hasRealTime(match)) {
          const { error: writeError } = await supabase
            .from('events')
            .update({ date: match.datetime, time_known: true })
            .eq('id', eventId)
            .eq('time_known', false)
          if (writeError) console.warn('Enriquecimiento: no se pudo guardar la hora:', writeError)
          else timeResolved = true
        }

        if (!event.poster_url && match.image) {
          const { error: writeError } = await supabase
            .from('events')
            .update({ poster_url: match.image })
            .eq('id', eventId)
            .is('poster_url', null)
          if (writeError) console.warn('Enriquecimiento: no se pudo guardar el póster:', writeError)
        }

        if (headliner && !headliner.genre && match.genre) {
          // RPC acotada: un UPDATE directo sobre artists exigiría una policy que abre todas las columnas.
          const { error: writeError } = await supabase.rpc('fill_artist_genre', {
            p_artist_id: headliner.id,
            p_genre: match.genre,
          })
          if (writeError) console.warn('Enriquecimiento: no se pudo guardar el género:', writeError)
        }
      }
    }
  }

  if (!timeResolved && ocrHints?.time) {
    const { error: writeError } = await supabase
      .from('events')
      .update({ date: applyEstimatedTime(event.date, ocrHints.time), time_known: true })
      .eq('id', eventId)
      .eq('time_known', false)
    if (writeError) console.warn('Enriquecimiento: no se pudo guardar la hora del ticket:', writeError)
    else timeResolved = true
  }

  if (isSetlistFmConfigured() && keyword && (!event.setlist || event.setlist.length === 0)) {
    const { setlists, error: setlistError } = await getSetlistsByArtist(keyword)
    if (setlistError) {
      console.warn('Enriquecimiento: la búsqueda en Setlist.fm falló:', setlistError)
    } else {
      const setlistMatch = findConfidentSetlistMatch(showToMatch, setlists)
      if (setlistMatch) {
        const normalized = normalizeSetlist(setlistMatch)
        if (normalized.setlist.length > 0) {
          const { error: writeError } = await supabase
            .from('events')
            .update({ setlist: normalized.setlist })
            .eq('id', eventId)
            .is('setlist', null)
          if (writeError) console.warn('Enriquecimiento: no se pudo guardar el setlist:', writeError)
        }
      }
    }
  }

  if (!timeResolved && event.venue_id) {
    const typicalDatetime = await getTypicalVenueDatetime(supabase, event.venue_id, eventId, event.date)
    if (typicalDatetime) {
      const { error: writeError } = await supabase
        .from('events')
        .update({ date: typicalDatetime })
        .eq('id', eventId)
        .eq('time_known', false)
      if (writeError) console.warn('Enriquecimiento: no se pudo guardar el horario típico de sede:', writeError)
    }
  }
}

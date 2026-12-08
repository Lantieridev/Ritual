import { revalidatePath } from 'next/cache'
import { createClient } from '@/src/core/lib/supabase/server'
import { getCurrentUserId } from '@/src/core/auth/session'
import { validateUUID, validateRating, sanitizeText, sanitizeError } from '@/src/core/lib/validation'
import { routes } from '@/src/core/lib/routes'
import type { ActionResult } from '@/src/core/types'
import { getFestivals, getFestivalById } from './data'
import type { Festival } from './data'
import { buildDemoData, isDemoId } from '@/src/domains/demo/data'

export type { Festival }

const MAX_NAME = 200
const MAX_EDITION = 100
const MAX_CITY = 100
const MAX_COUNTRY = 100
const MAX_NOTES = 5000

export interface FestivalCreateInput {
    name: string
    edition?: string
    start_date: string
    end_date?: string
    city?: string
    country?: string
    website?: string
    notes?: string
}

/**
 * Use-case / application-service layer for the festivals domain.
 *
 * Server Components (app/page, app/coleccion, app/festivals/[id]) and the
 * GraphQL resolver (src/graphql/festivals.ts) call through here instead of
 * importing ./data directly — see issue #25. This is the seam: swapping the
 * data source or schema later (moving off Supabase, renaming a column) only
 * requires changes in data.ts and here, never in a page component or the
 * GraphQL layer.
 *
 * Unlike expenses, there is no cross-domain "picker" read to expose here:
 * app/festivals/nuevo doesn't need to read from another domain to render its
 * form.
 *
 * The write side lives here too, now that actions.ts is gone (issue #23):
 * GraphQL is the only transport for festival mutations, so the redirect-free
 * core functions that used to back both the Server Action and the resolver
 * only have one caller left.
 */

/** Lists the current user's festivals, most recent first. */
export async function listFestivals(): Promise<Festival[]> {
  const userId = await getCurrentUserId()
  if (userId === null) return buildDemoData().festivals
  return getFestivals()
}

/** Finds one festival by id, scoped to its owner via RLS. */
export async function findFestivalById(id: string): Promise<Festival | null> {
  if (!isDemoId(id)) return getFestivalById(id)
  const userId = await getCurrentUserId()
  return userId === null ? buildDemoData().festivals.find((festival) => festival.id === id) ?? null : null
}

/**
 * Inserta el festival y devuelve su id. Nunca redirige — la navegación
 * después de crear la decide el cliente, que es quien dispara la mutation.
 *
 * A diferencia de eventos/artistas/sedes, los festivales quedan fuera de la
 * cola de moderación: el spec de la fase 2 (`01-spec.md` §4) los excluye del
 * scope comunitario por su complejidad (multi-día, multi-escenario) y los
 * reserva a alta top-down. El permiso se chequea acá, antes de tocar nada,
 * porque `createFestival` no tenía ninguna guarda — cualquier autenticado
 * podía crear uno directo en el catálogo compartido sin pasar por revisión.
 */
export async function insertFestival(
    data: FestivalCreateInput
): Promise<ActionResult<{ id?: string }>> {
    const userId = await getCurrentUserId()
    if (!userId) return { error: 'Usuario no autenticado' }

    const name = sanitizeText(data.name, MAX_NAME)
    if (!name) return { error: 'El nombre del festival es obligatorio.' }
    if (!data.start_date) return { error: 'La fecha de inicio es obligatoria.' }

    const supabase = await createClient()

    const { data: canCreate, error: roleError } = await supabase.rpc('is_moderator')
    if (roleError) {
        console.error('No se pudo verificar el rol para crear el festival:', roleError)
        return { error: sanitizeError(roleError) }
    }
    if (!canCreate) {
        return { error: 'Solo un moderador puede crear un festival.' }
    }

    const { data: newFestival, error } = await supabase
        .from('festivals')
        .insert({
            name,
            edition: sanitizeText(data.edition, MAX_EDITION),
            start_date: data.start_date,
            end_date: data.end_date || null,
            city: sanitizeText(data.city, MAX_CITY),
            country: sanitizeText(data.country, MAX_COUNTRY),
            website: data.website?.trim() || null,
            notes: sanitizeText(data.notes, MAX_NOTES),
        })
        .select('id')
        .single()

    if (error || !newFestival) {
        console.error('Error creando festival:', error)
        return { error: sanitizeError(error) }
    }

    revalidatePath(routes.festivals.list)
    return { id: newFestival.id }
}

/**
 * Borra el festival. Nunca redirige — misma razón que insertFestival.
 *
 * El permiso se chequea antes del delete, no sólo vía RLS: sin `.select()`
 * de vuelta, un delete bloqueado por RLS no da `error` (devuelve cero filas
 * afectadas en silencio), así que sin este chequeo un no-moderador recibía
 * `{}` de éxito aunque el festival siguiera ahí. Mismo patrón que
 * `removeEvent`.
 */
export async function removeFestival(id: string): Promise<ActionResult> {
    const userId = await getCurrentUserId()
    if (!userId) return { error: 'Usuario no autenticado' }

    const idErr = validateUUID(id, 'Festival')
    if (idErr) return { error: idErr }

    const supabase = await createClient()

    const { data: canDelete, error: roleError } = await supabase.rpc('is_moderator')
    if (roleError) {
        console.error('No se pudo verificar el rol para eliminar el festival:', roleError)
        return { error: sanitizeError(roleError) }
    }
    if (!canDelete) {
        return { error: 'Solo un moderador puede eliminar un festival.' }
    }

    const { data: deleted, error } = await supabase.from('festivals').delete().eq('id', id).select('id')
    if (error) {
        console.error('Error eliminando festival:', error)
        return { error: sanitizeError(error) }
    }
    if (!deleted || deleted.length === 0) {
        return { error: 'No se pudo eliminar el festival.' }
    }

    revalidatePath(routes.festivals.list)
    return {}
}

export async function saveFestivalAttendance(
    festivalId: string,
    status: 'interested' | 'going' | 'went',
    rating?: number,
    review?: string
): Promise<ActionResult> {
    const idErr = validateUUID(festivalId, 'Festival')
    if (idErr) return { error: idErr }

    const ratingErr = validateRating(rating)
    if (ratingErr) return { error: ratingErr }

    const userId = await getCurrentUserId()
    if (!userId) return { error: 'Usuario no autenticado' }

    const supabase = await createClient()
    const { error } = await supabase
        .from('festival_attendance')
        .upsert(
            {
                festival_id: festivalId,
                user_id: userId,
                status,
                rating: rating ?? null,
                review: sanitizeText(review, 2000),
            },
            { onConflict: 'user_id,festival_id' }
        )

    if (error) {
        console.error('Error guardando asistencia al festival:', error)
        return { error: sanitizeError(error) }
    }

    revalidatePath(routes.festivals.detail(festivalId))
    return {}
}

/**
 * Vincula un evento a un día del festival. Sigue la misma regla de
 * `insertFestival`: sólo quien puede crear el festival tiene sentido que le
 * arme el line-up de días/eventos.
 */
export async function linkEventToFestival(
    festivalId: string,
    eventId: string,
    dayLabel?: string
): Promise<ActionResult> {
    const userId = await getCurrentUserId()
    if (!userId) return { error: 'Usuario no autenticado' }

    const festErr = validateUUID(festivalId, 'Festival')
    if (festErr) return { error: festErr }
    const evErr = validateUUID(eventId, 'Evento')
    if (evErr) return { error: evErr }

    const supabase = await createClient()

    const { data: canLink, error: roleError } = await supabase.rpc('is_moderator')
    if (roleError) {
        console.error('No se pudo verificar el rol para vincular el evento al festival:', roleError)
        return { error: sanitizeError(roleError) }
    }
    if (!canLink) {
        return { error: 'Solo un moderador puede vincular un evento a un festival.' }
    }

    const { error } = await supabase
        .from('festival_events')
        .insert({
            festival_id: festivalId,
            event_id: eventId,
            day_label: sanitizeText(dayLabel, 50),
        })

    if (error) {
        console.error('Error vinculando evento al festival:', error)
        return { error: sanitizeError(error) }
    }

    revalidatePath(routes.festivals.detail(festivalId))
    return {}
}

export interface FestivalSeenArtistEntry {
    id: string
    name: string
}

export interface FestivalArtistSeenDay {
    dayLabel: string | null
    date: string
    artists: FestivalSeenArtistEntry[]
}

type FestivalEventLinkRow = {
    event_id?: string | null
    events?: {
        id?: string | null
        date?: string | null
        lineups?: Array<{ artist_id?: string | null }> | null
    } | null
}

type FestivalSeenRow = {
    event_id?: string | null
    artist_id?: string | null
    artists?: { id?: string | null; name?: string | null } | null
    events?: { id?: string | null; date?: string | null } | null
}

type FestivalDayRow = {
    event_id?: string | null
    day_label?: string | null
}

export async function markFestivalArtistSeen(
    festivalId: string,
    artistId: string
): Promise<ActionResult> {
    const festErr = validateUUID(festivalId, 'Festival')
    if (festErr) return { error: festErr }
    const artistErr = validateUUID(artistId, 'Artista')
    if (artistErr) return { error: artistErr }

    const userId = await getCurrentUserId()
    if (!userId) return { error: 'Usuario no autenticado' }

    const supabase = await createClient()

    const { data: festivalDays, error: dayError } = await supabase
        .from('festival_events')
        .select('event_id, day_label, events ( id, date, lineups ( artist_id ) )')
        .eq('festival_id', festivalId)

    if (dayError) {
        console.error('Error leyendo días del festival para marcar artista visto:', dayError)
        return { error: sanitizeError(dayError) }
    }

    const rows = (festivalDays ?? []).flatMap((link) => {
        const typedLink = link as FestivalEventLinkRow
        const eventId = typedLink.event_id ?? typedLink.events?.id
        if (!eventId) return []

        const lineups = Array.isArray(typedLink.events?.lineups) ? typedLink.events.lineups : []
        const isMatch = lineups.some((lineup) => lineup.artist_id === artistId)
        if (!isMatch) return []

        return [{
            festival_id: festivalId,
            user_id: userId,
            artist_id: artistId,
            event_id: eventId,
        }]
    })

    if (rows.length === 0) {
        return { error: 'Ese artista no pertenece al cartel del festival.' }
    }

    const { error } = await supabase
        .from('festival_artist_seen')
        .upsert(rows, { onConflict: 'user_id,festival_id,artist_id,event_id', ignoreDuplicates: true })

    if (error) {
        console.error('Error marcando artista visto en festival:', error)
        return { error: sanitizeError(error) }
    }

    revalidatePath(routes.festivals.detail(festivalId))
    return {}
}

export async function unmarkFestivalArtistSeen(
    festivalId: string,
    artistId: string
): Promise<ActionResult> {
    const festErr = validateUUID(festivalId, 'Festival')
    if (festErr) return { error: festErr }
    const artistErr = validateUUID(artistId, 'Artista')
    if (artistErr) return { error: artistErr }

    const userId = await getCurrentUserId()
    if (!userId) return { error: 'Usuario no autenticado' }

    const supabase = await createClient()
    const { error } = await supabase
        .from('festival_artist_seen')
        .delete()
        .eq('festival_id', festivalId)
        .eq('user_id', userId)
        .eq('artist_id', artistId)

    if (error) {
        console.error('Error desmarcando artista visto en festival:', error)
        return { error: sanitizeError(error) }
    }

    revalidatePath(routes.festivals.detail(festivalId))
    return {}
}

export async function listFestivalSeenArtistsByDay(
    festivalId: string
): Promise<FestivalArtistSeenDay[]> {
    const festErr = validateUUID(festivalId, 'Festival')
    if (festErr) return []

    const userId = await getCurrentUserId()
    if (!userId) return []

    const supabase = await createClient()
    const { data: seenRows, error: seenError } = await supabase
        .from('festival_artist_seen')
        .select('event_id, artist_id, artists ( id, name ), events ( id, date )')
        .eq('festival_id', festivalId)
        .eq('user_id', userId)

    if (seenError) {
        console.error('Error leyendo artistas vistos del festival:', seenError)
        return []
    }

    const { data: dayRows, error: dayError } = await supabase
        .from('festival_events')
        .select('event_id, day_label')
        .eq('festival_id', festivalId)

    if (dayError) {
        console.error('Error leyendo días del festival:', dayError)
        return []
    }

    const dayMap = new Map<string, { dayLabel: string | null; date: string; artists: FestivalSeenArtistEntry[] }>()
    const dayLabelByEvent = new Map<string, string | null>((dayRows ?? []).map((row: FestivalDayRow) => [row.event_id ?? '', row.day_label ?? null]))

    for (const row of (seenRows ?? []) as FestivalSeenRow[]) {
        const eventId = row.event_id
        const artist = row.artists
        if (!eventId || !artist?.id || !artist?.name) continue

        const date = row.events?.date ?? ''
        const existing = dayMap.get(eventId) ?? {
            dayLabel: dayLabelByEvent.get(eventId) ?? null,
            date,
            artists: [],
        }

        existing.artists.push({ id: artist.id, name: artist.name })
        dayMap.set(eventId, existing)
    }

    return Array.from(dayMap.values())
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((day) => ({
            dayLabel: day.dayLabel,
            date: day.date,
            artists: day.artists
                .filter((artist, index, array) => array.findIndex((item) => item.id === artist.id) === index)
                .sort((a, b) => a.name.localeCompare(b.name)),
        }))
}

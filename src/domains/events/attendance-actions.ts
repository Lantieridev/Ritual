'use server'

import { createClient } from '@/src/core/lib/supabase/server'
import { validateUUID, validateRating, sanitizeText, sanitizeError } from '@/src/core/lib/validation'
import { getCurrentUserId } from '@/src/core/auth/session'
import type { ActionResult } from '@/src/core/types'

import { isPastEvent, toDateOnly, todayDateOnly } from '@/src/core/lib/dates'
import { isAllowedStatus } from './attendance-rules'

export type AttendanceStatus = 'interested' | 'going' | 'went' | 'missed'

const VALID_STATUSES: AttendanceStatus[] = ['interested', 'going', 'went', 'missed']
const MAX_REVIEW_LENGTH = 2000
const MAX_NOTES_LENGTH = 5000
const MAX_ZONE_LENGTH = 100

function normalizeZone(zone: string | null): string | null {
    if (zone === null) return null
    return sanitizeText(zone, MAX_ZONE_LENGTH)
}

function isValidStatus(s: unknown): s is AttendanceStatus {
    return typeof s === 'string' && VALID_STATUSES.includes(s as AttendanceStatus)
}

/**
 * Obtiene o crea el registro de attendance para un evento.
 */
export async function getOrCreateAttendance(
    eventId: string,
    defaultStatus: AttendanceStatus = 'interested'
): Promise<{ id: string; status: AttendanceStatus } | null> {
    const idErr = validateUUID(eventId, 'Evento')
    if (idErr) return null

    const userId = await getCurrentUserId()
    if (!userId) return null

    const supabase = await createClient()

    const { data: existing } = await supabase
        .from('attendance')
        .select('id, status')
        .eq('event_id', eventId)
        .eq('user_id', userId)
        .single()

    if (existing) return existing as { id: string; status: AttendanceStatus }

    const { data: created, error } = await supabase
        .from('attendance')
        .upsert(
            { event_id: eventId, user_id: userId, status: defaultStatus },
            { onConflict: 'event_id,user_id', ignoreDuplicates: false }
        )
        .select('id, status')
        .single()

    if (error || !created) {
        console.error('Error creando attendance:', error)
        return null
    }
    return created as { id: string; status: AttendanceStatus }
}

/**
 * Actualiza el status de asistencia de un evento.
 */
export async function setAttendanceStatus(
    eventId: string,
    status: AttendanceStatus
): Promise<ActionResult> {
    const idErr = validateUUID(eventId, 'Evento')
    if (idErr) return { error: idErr }

    if (!isValidStatus(status)) return { error: 'Estado de asistencia inválido.' }

    const userId = await getCurrentUserId()
    if (!userId) return { error: 'Usuario no autenticado' }

    const supabase = await createClient()

    const { data: event, error: eventError } = await supabase
        .from('events')
        .select('date')
        .eq('id', eventId)
        .single()
    if (eventError || !event) return { error: 'Evento no encontrado.' }

    if (!isAllowedStatus(status, event.date)) {
        return { error: 'Ese estado no corresponde a la fecha del show.' }
    }

    const { error } = await supabase
        .from('attendance')
        .upsert(
            { event_id: eventId, user_id: userId, status },
            { onConflict: 'event_id,user_id' }
        )
    if (error) return { error: sanitizeError(error) }

    if (status === 'going' || status === 'went') {
        await markTicketFromFestivalPass(supabase, userId, eventId)
    }

    return {}
}

/**
 * A festival pass covers every day: going to a day of a festival the user holds
 * a pass for means they already have the ticket for it. Best effort: a failure
 * here leaves the status saved and the ticket unmarked.
 */
async function markTicketFromFestivalPass(
    supabase: Awaited<ReturnType<typeof createClient>>,
    userId: string,
    eventId: string
): Promise<void> {
    const { data: days } = await supabase
        .from('festival_events')
        .select('festival_id')
        .eq('event_id', eventId)
    const festivalIds = (days ?? []).map((day: { festival_id: string }) => day.festival_id)
    if (festivalIds.length === 0) return

    const { data: passes } = await supabase
        .from('festival_attendance')
        .select('festival_id')
        .eq('user_id', userId)
        .eq('has_pass', true)
        .in('festival_id', festivalIds)
    if (!passes || passes.length === 0) return

    await supabase
        .from('attendance')
        .update({ has_ticket: true })
        .eq('event_id', eventId)
        .eq('user_id', userId)
}

export type TicketStatus = 'none' | 'to_buy' | 'bought' | 'sold_out'

const VALID_TICKET_STATUSES: TicketStatus[] = ['none', 'to_buy', 'bought', 'sold_out']

function isValidTicketStatus(s: unknown): s is TicketStatus {
    return typeof s === 'string' && VALID_TICKET_STATUSES.includes(s as TicketStatus)
}

function normalizeOnSaleAt(onSaleAt: string | null | undefined): string | null | undefined {
    if (onSaleAt === undefined) return undefined
    if (onSaleAt === null || onSaleAt.trim() === '') return null
    const parsed = new Date(onSaleAt)
    if (Number.isNaN(parsed.getTime())) return undefined
    return parsed.toISOString()
}

/**
 * Updates the user's ticket status (to_buy / bought / sold_out / none) and
 * optional on-sale date for an attended or interested event.
 */
export async function setTicketStatus(
    eventId: string,
    ticketStatus: TicketStatus,
    onSaleAt?: string | null,
    zone?: string | null
): Promise<ActionResult> {
    const idErr = validateUUID(eventId, 'Evento')
    if (idErr) return { error: idErr }

    if (!isValidTicketStatus(ticketStatus)) {
        return { error: 'Estado de entrada inválido.' }
    }

    const userId = await getCurrentUserId()
    if (!userId) return { error: 'Usuario no autenticado' }

    const supabase = await createClient()

    const { data: existing } = await supabase
        .from('attendance')
        .select('id, status')
        .eq('event_id', eventId)
        .eq('user_id', userId)
        .single()

    if (!existing || existing.status === 'missed') {
        return { error: 'Marcá "Me interesa" o "Voy" antes de cargar el estado de tu entrada.' }
    }

    if (ticketStatus === 'bought' && existing.status !== 'going' && existing.status !== 'went') {
        return { error: 'Marcá "Voy" antes de cargar tu entrada.' }
    }

    const payload: {
        ticket_status: TicketStatus
        has_ticket: boolean
        on_sale_at?: string | null
        zone?: string | null
    } = {
        ticket_status: ticketStatus,
        has_ticket: ticketStatus === 'bought',
    }

    const normalizedOnSale = normalizeOnSaleAt(onSaleAt)
    if (onSaleAt !== undefined) {
        if (normalizedOnSale === undefined) {
            return { error: 'Fecha de venta inválida.' }
        }
        payload.on_sale_at = normalizedOnSale
    } else if (ticketStatus !== 'to_buy') {
        payload.on_sale_at = null
    }

    if (zone !== undefined) {
        payload.zone = normalizeZone(zone)
    }

    const { error } = await supabase
        .from('attendance')
        .update(payload)
        .eq('id', existing.id)
    if (error) return { error: sanitizeError(error) }

    return {}
}

/**
 * Marca o desmarca si el usuario tiene entrada para un show (solo si está en Voy o Fui).
 */
export async function setTicket(
    eventId: string,
    hasTicket: boolean,
    zone?: string | null
): Promise<ActionResult> {
    const idErr = validateUUID(eventId, 'Evento')
    if (idErr) return { error: idErr }

    const userId = await getCurrentUserId()
    if (!userId) return { error: 'Usuario no autenticado' }

    const supabase = await createClient()

    const { data: existing } = await supabase
        .from('attendance')
        .select('id, status')
        .eq('event_id', eventId)
        .eq('user_id', userId)
        .single()

    if (!existing || (existing.status !== 'going' && existing.status !== 'went')) {
        return { error: 'Marcá "Voy" antes de cargar tu entrada.' }
    }

    const payload: { has_ticket: boolean; zone?: string | null } = {
        has_ticket: hasTicket,
    }
    if (zone !== undefined) {
        payload.zone = normalizeZone(zone)
    }

    const { error } = await supabase
        .from('attendance')
        .update(payload)
        .eq('id', existing.id)
    if (error) return { error: sanitizeError(error) }

    return {}
}

/**
 * Elimina el registro de asistencia del usuario actual para un evento.
 */
export async function removeAttendance(eventId: string): Promise<ActionResult> {
    const idErr = validateUUID(eventId, 'Evento')
    if (idErr) return { error: idErr }

    const userId = await getCurrentUserId()
    if (!userId) return { error: 'Usuario no autenticado' }

    const supabase = await createClient()

    const { error } = await supabase
        .from('attendance')
        .delete()
        .eq('event_id', eventId)
        .eq('user_id', userId)
    if (error) return { error: sanitizeError(error) }

    return {}
}

/**
 * Guarda o actualiza la memoria (rating + reseña + notas + protectores
 * auditivos, issue #62 + zona/sector, issue #28) de un evento. Todos los
 * campos son opcionales e independientes — omitir uno no lo toca.
 * No redirige — devuelve {} en éxito para que el cliente muestre "Guardado".
 */
export async function saveMemory(
    eventId: string,
    data: { rating?: number; review?: string; notes?: string; usedEarProtection?: boolean; zone?: string }
): Promise<ActionResult> {
    const idErr = validateUUID(eventId, 'Evento')
    if (idErr) return { error: idErr }

    if (data.rating !== undefined) {
        const ratingErr = validateRating(data.rating)
        if (ratingErr) return { error: ratingErr }
    }

    const review = data.review !== undefined
        ? sanitizeText(data.review, MAX_REVIEW_LENGTH)
        : undefined

    const notes = data.notes !== undefined
        ? sanitizeText(data.notes, MAX_NOTES_LENGTH)
        : undefined

    // '' es cómo se borra la zona (mismo criterio que ticket_url en
    // modifyEvent) -sanitizeText('') da null, que es exactamente lo que hay
    // que guardar para "borrado", no dejar la fila sin tocar.
    const zone = data.zone !== undefined
        ? normalizeZone(data.zone)
        : undefined

    const supabase = await createClient()
    const { data: event } = await supabase
        .from('events')
        .select('date')
        .eq('id', eventId)
        .single()

    const isFutureShow = event?.date
        ? !isPastEvent(event.date) && toDateOnly(event.date) !== todayDateOnly()
        : false

    const attendance = await getOrCreateAttendance(eventId, isFutureShow ? 'interested' : 'went')
    if (!attendance) return { error: 'No se pudo obtener el registro de asistencia.' }

    const payload: {
        status?: AttendanceStatus
        rating?: number
        review?: string | null
        notes?: string | null
        used_ear_protection?: boolean
        zone?: string | null
    } = {}
    if (!isFutureShow && attendance.status !== 'went') {
        payload.status = 'went'
    }
    if (data.rating !== undefined) payload.rating = data.rating
    if (review !== undefined) payload.review = review
    if (notes !== undefined) payload.notes = notes
    if (data.usedEarProtection !== undefined) payload.used_ear_protection = data.usedEarProtection
    if (zone !== undefined) payload.zone = zone

    const { error } = await supabase
        .from('attendance')
        .update(payload)
        .eq('id', attendance.id)
    if (error) return { error: sanitizeError(error) }

    return {}
}

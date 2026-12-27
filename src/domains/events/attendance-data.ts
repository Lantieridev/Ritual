import { createClient } from '@/src/core/lib/supabase/server'
import { getCurrentUserId } from '@/src/core/auth/session'
import type { AttendanceStatus, TicketStatus } from './attendance-actions'

export interface EventAttendance {
    id: string
    status: AttendanceStatus
    rating: number | null
    review: string | null
    notes: string | null
    /** null = todavía no contestó — issue #62, distinto de "no usó". */
    used_ear_protection: boolean | null
    /** Texto libre ("Campo General", "Platea Alta") — issue #28. */
    zone: string | null
    has_ticket?: boolean
    ticket_status?: TicketStatus
    on_sale_at?: string | null
}

/**
 * Obtiene el registro de asistencia (incluye rating/reseña/notas, plana
 * sobre la misma fila — ver migración
 * 20260722010000_fold_memories_into_attendance.sql) para un evento.
 * Devuelve null si el usuario no tiene attendance para ese evento.
 */
export async function getAttendanceForEvent(
    eventId: string
): Promise<EventAttendance | null> {
    const userId = await getCurrentUserId()
    if (!userId) return null

    const supabase = await createClient()
    const { data, error } = await supabase
        .from('attendance')
        .select('id, status, rating, review, notes, used_ear_protection, zone, has_ticket, ticket_status, on_sale_at')
        .eq('event_id', eventId)
        .eq('user_id', userId)
        .single()

    if (error || !data) return null

    const hasTicket = Boolean(data.has_ticket)
    return {
        id: data.id,
        status: data.status as AttendanceStatus,
        rating: data.rating,
        review: data.review,
        notes: data.notes,
        used_ear_protection: data.used_ear_protection,
        zone: data.zone,
        has_ticket: hasTicket,
        ticket_status: (data.ticket_status as TicketStatus | undefined) ?? (hasTicket ? 'bought' : 'none'),
        on_sale_at: data.on_sale_at ?? null,
    }
}

export async function getAttendanceForEventsBatch(
    eventIds: readonly string[],
    userId: string
): Promise<(EventAttendance | null)[]> {
    if (!userId || eventIds.length === 0) return eventIds.map(() => null)

    const supabase = await createClient()
    const { data, error } = await supabase
        .from('attendance')
        .select('id, event_id, status, rating, review, notes, used_ear_protection, zone, has_ticket, ticket_status, on_sale_at')
        .in('event_id', eventIds)
        .eq('user_id', userId)

    if (error || !data) return eventIds.map(() => null)

    const attendanceByEventId = new Map(
        data.map((row) => {
            const hasTicket = Boolean(row.has_ticket)
            return [
                row.event_id,
                {
                    id: row.id,
                    status: row.status as AttendanceStatus,
                    rating: row.rating,
                    review: row.review,
                    notes: row.notes,
                    used_ear_protection: row.used_ear_protection,
                    zone: row.zone,
                    has_ticket: hasTicket,
                    ticket_status: (row.ticket_status as TicketStatus | undefined) ?? (hasTicket ? 'bought' : 'none'),
                    on_sale_at: row.on_sale_at ?? null,
                },
            ]
        })
    )

    return eventIds.map((id) => attendanceByEventId.get(id) ?? null)
}

export async function hasUserAttendedShow(userId: string): Promise<boolean> {
    const supabase = await createClient()
    const { data, error } = await supabase
        .from('attendance')
        .select('id')
        .eq('user_id', userId)
        .eq('status', 'went')
        .limit(1)

    if (error || !data) return false
    return data.length > 0
}

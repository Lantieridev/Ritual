'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/src/core/lib/supabase/server'
import { routes } from '@/src/core/lib/routes'
import { validateUUID, sanitizeText, sanitizeError } from '@/src/core/lib/validation'
import { getCurrentUserId } from '@/src/core/auth/session'
import { validateImageMagicBytes } from '@/src/core/lib/image-validation'
import type { ActionResult } from '@/src/core/types'

const BUCKET = 'tickets'
const SIGNED_URL_TTL_SECONDS = 300
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024 // 10MB
const MAX_DETAILS_LENGTH = 200
const MAX_QR_PAYLOAD_LENGTH = 2000

const EXTENSION_BY_TYPE: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
}

export interface TicketPass {
  id: string
  eventId: string
  storagePath: string | null
  mimeType: string | null
  signedUrl: string | null
  qrPayload: string | null
  seatDetails: string | null
  ticketingProvider: string | null
  updatedAt: string
}

function validateTicketMagicBytes(bytes: Uint8Array, mimeType: string): boolean {
  if (mimeType === 'application/pdf') {
    return (
      bytes.length >= 5 &&
      bytes[0] === 0x25 && // %
      bytes[1] === 0x50 && // P
      bytes[2] === 0x44 && // D
      bytes[3] === 0x46 && // F
      bytes[4] === 0x2d // -
    )
  }
  return validateImageMagicBytes(bytes, mimeType)
}

/**
 * Fetches the current user's private ticket pass for an event with a short-lived signed URL.
 */
export async function getTicketPass(eventId: string): Promise<TicketPass | null> {
  if (validateUUID(eventId, 'Evento')) return null

  const userId = await getCurrentUserId()
  if (!userId) return null

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('attendance_tickets')
    .select('id, event_id, storage_path, mime_type, qr_payload, seat_details, ticketing_provider, updated_at')
    .eq('event_id', eventId)
    .eq('user_id', userId)
    .maybeSingle()

  if (error || !data) return null

  let signedUrl: string | null = null
  if (data.storage_path) {
    const { data: signed } = await supabase.storage
      .from(BUCKET)
      .createSignedUrl(data.storage_path, SIGNED_URL_TTL_SECONDS)
    signedUrl = signed?.signedUrl ?? null
  }

  return {
    id: data.id,
    eventId: data.event_id,
    storagePath: data.storage_path ?? null,
    mimeType: data.mime_type ?? null,
    signedUrl,
    qrPayload: data.qr_payload ?? null,
    seatDetails: data.seat_details ?? null,
    ticketingProvider: data.ticketing_provider ?? null,
    updatedAt: data.updated_at,
  }
}

/**
 * Uploads a private ticket QR/barcode image or PDF for an attendance with `has_ticket = true`.
 */
export async function uploadTicketPass(
  eventId: string,
  formData: FormData
): Promise<ActionResult & { ticket?: TicketPass }> {
  const idErr = validateUUID(eventId, 'Evento')
  if (idErr) return { error: idErr }

  const userId = await getCurrentUserId()
  if (!userId) return { error: 'Usuario no autenticado' }

  const file = formData.get('file')
  if (!(file instanceof File) || file.size === 0) {
    return { error: 'Seleccioná un archivo válido.' }
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return { error: 'El archivo no puede superar los 10 MB.' }
  }

  const ext = EXTENSION_BY_TYPE[file.type]
  if (!ext) {
    return { error: 'Formato no soportado. Usá PNG, JPG, WEBP o PDF.' }
  }

  const bytes = new Uint8Array(await file.arrayBuffer())
  if (!validateTicketMagicBytes(bytes, file.type)) {
    return { error: 'El archivo no coincide con su formato.' }
  }

  const supabase = await createClient()
  const { data: attendance } = await supabase
    .from('attendance')
    .select('id, status, has_ticket')
    .eq('event_id', eventId)
    .eq('user_id', userId)
    .single()

  if (!attendance || !attendance.has_ticket) {
    return { error: 'Marcá "Tengo entrada" antes de subir tu entrada.' }
  }

  const { data: existing } = await supabase
    .from('attendance_tickets')
    .select('storage_path')
    .eq('event_id', eventId)
    .eq('user_id', userId)
    .maybeSingle()

  const storagePath = `${userId}/${eventId}/${crypto.randomUUID()}.${ext}`
  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(storagePath, bytes, { contentType: file.type, upsert: false })

  if (uploadError) {
    return { error: sanitizeError(uploadError) }
  }

  const rawDetails = formData.get('seatDetails')
  const seatDetails = typeof rawDetails === 'string'
    ? sanitizeText(rawDetails, MAX_DETAILS_LENGTH) || null
    : undefined

  const rawQr = formData.get('qrPayload')
  const qrPayload = typeof rawQr === 'string'
    ? sanitizeText(rawQr, MAX_QR_PAYLOAD_LENGTH) || null
    : undefined

  const upsertPayload: Record<string, unknown> = {
    attendance_id: attendance.id,
    user_id: userId,
    event_id: eventId,
    storage_path: storagePath,
    mime_type: file.type,
    updated_at: new Date().toISOString(),
  }
  if (seatDetails !== undefined) upsertPayload.seat_details = seatDetails
  if (qrPayload !== undefined) upsertPayload.qr_payload = qrPayload

  const { error: dbError } = await supabase
    .from('attendance_tickets')
    .upsert(upsertPayload, { onConflict: 'attendance_id' })

  if (dbError) {
    await supabase.storage.from(BUCKET).remove([storagePath])
    return { error: sanitizeError(dbError) }
  }

  if (existing?.storage_path && existing.storage_path !== storagePath) {
    await supabase.storage.from(BUCKET).remove([existing.storage_path])
  }

  const { data: signed } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(storagePath, SIGNED_URL_TTL_SECONDS)

  revalidatePath(routes.events.detail(eventId))

  return {
    ticket: {
      id: attendance.id,
      eventId,
      storagePath,
      mimeType: file.type,
      signedUrl: signed?.signedUrl ?? null,
      qrPayload: qrPayload ?? null,
      seatDetails: seatDetails ?? null,
      ticketingProvider: null,
      updatedAt: upsertPayload.updated_at as string,
    },
  }
}

/**
 * Saves decoded QR/barcode payload or seat/gate details for an attendance with `has_ticket = true`.
 */
export async function saveTicketDetails(
  eventId: string,
  details: { qrPayload?: string | null; seatDetails?: string | null; ticketingProvider?: string | null }
): Promise<ActionResult> {
  const idErr = validateUUID(eventId, 'Evento')
  if (idErr) return { error: idErr }

  const userId = await getCurrentUserId()
  if (!userId) return { error: 'Usuario no autenticado' }

  const supabase = await createClient()
  const { data: attendance } = await supabase
    .from('attendance')
    .select('id, has_ticket')
    .eq('event_id', eventId)
    .eq('user_id', userId)
    .single()

  if (!attendance || !attendance.has_ticket) {
    return { error: 'Marcá "Tengo entrada" antes de guardar detalles.' }
  }

  const payload: Record<string, unknown> = {
    attendance_id: attendance.id,
    user_id: userId,
    event_id: eventId,
    updated_at: new Date().toISOString(),
  }
  if (details.qrPayload !== undefined) {
    payload.qr_payload = details.qrPayload ? sanitizeText(details.qrPayload, MAX_QR_PAYLOAD_LENGTH) || null : null
  }
  if (details.seatDetails !== undefined) {
    payload.seat_details = details.seatDetails ? sanitizeText(details.seatDetails, MAX_DETAILS_LENGTH) || null : null
  }
  if (details.ticketingProvider !== undefined) {
    payload.ticketing_provider = details.ticketingProvider
      ? sanitizeText(details.ticketingProvider, MAX_DETAILS_LENGTH) || null
      : null
  }

  const { error } = await supabase
    .from('attendance_tickets')
    .upsert(payload, { onConflict: 'attendance_id' })

  if (error) return { error: sanitizeError(error) }

  revalidatePath(routes.events.detail(eventId))
  return {}
}

/**
 * Removes the stored ticket file and metadata for the current user's event attendance.
 */
export async function removeTicketPass(eventId: string): Promise<ActionResult> {
  const idErr = validateUUID(eventId, 'Evento')
  if (idErr) return { error: idErr }

  const userId = await getCurrentUserId()
  if (!userId) return { error: 'Usuario no autenticado' }

  const supabase = await createClient()
  const { data: existing } = await supabase
    .from('attendance_tickets')
    .select('id, storage_path')
    .eq('event_id', eventId)
    .eq('user_id', userId)
    .maybeSingle()

  if (existing?.storage_path) {
    await supabase.storage.from(BUCKET).remove([existing.storage_path])
  }

  const { error } = await supabase
    .from('attendance_tickets')
    .delete()
    .eq('event_id', eventId)
    .eq('user_id', userId)

  if (error) return { error: sanitizeError(error) }

  revalidatePath(routes.events.detail(eventId))
  return {}
}

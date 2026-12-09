import { revalidatePath } from 'next/cache'
import { createClient } from '@/src/core/lib/supabase/server'
import { sanitizeError } from '@/src/core/lib/validation'
import type { ActionResult } from '@/src/core/types'

export async function createTrip(input: {
  name: string
  notes?: string
  eventIds?: string[]
}): Promise<ActionResult<{ tripId?: string }>> {
  const trimmedName = input.name.trim()
  if (!trimmedName) {
    return { error: 'El nombre del viaje es obligatorio.', errorCode: 'VALIDATION' }
  }
  if (trimmedName.length > 120) {
    return { error: 'El nombre del viaje no puede superar los 120 caracteres.', errorCode: 'VALIDATION' }
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { error: 'Tenés que iniciar sesión para crear un viaje.', errorCode: 'UNAUTHENTICATED' }
  }

  const { data: trip, error: insertError } = await supabase
    .from('trips')
    .insert({
      user_id: user.id,
      name: trimmedName,
      notes: input.notes?.trim() || null,
    })
    .select('id')
    .single()

  if (insertError || !trip) {
    return { error: sanitizeError(insertError), errorCode: 'SERVER_ERROR' }
  }

  const uniqueEventIds = Array.from(new Set((input.eventIds ?? []).filter(Boolean)))
  if (uniqueEventIds.length > 0) {
    const { error: linkError } = await supabase
      .from('trip_events')
      .insert(uniqueEventIds.map((eventId) => ({ trip_id: trip.id, event_id: eventId })))

    if (linkError) {
      return { error: sanitizeError(linkError), errorCode: 'SERVER_ERROR' }
    }
  }

  revalidatePath('/coleccion')
  return { tripId: trip.id }
}

export async function addEventToTrip(tripId: string, eventId: string): Promise<ActionResult> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { error: 'Tenés que iniciar sesión para editar un viaje.', errorCode: 'UNAUTHENTICATED' }
  }

  const { error } = await supabase
    .from('trip_events')
    .upsert({ trip_id: tripId, event_id: eventId }, { onConflict: 'trip_id,event_id' })

  if (error) {
    return { error: sanitizeError(error), errorCode: 'SERVER_ERROR' }
  }

  revalidatePath('/coleccion')
  return {}
}

export async function removeEventFromTrip(tripId: string, eventId: string): Promise<ActionResult> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { error: 'Tenés que iniciar sesión para editar un viaje.', errorCode: 'UNAUTHENTICATED' }
  }

  const { error } = await supabase
    .from('trip_events')
    .delete()
    .eq('trip_id', tripId)
    .eq('event_id', eventId)

  if (error) {
    return { error: sanitizeError(error), errorCode: 'SERVER_ERROR' }
  }

  revalidatePath('/coleccion')
  return {}
}

export async function deleteTrip(tripId: string): Promise<ActionResult> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { error: 'Tenés que iniciar sesión para eliminar un viaje.', errorCode: 'UNAUTHENTICATED' }
  }

  const { error } = await supabase
    .from('trips')
    .delete()
    .eq('id', tripId)

  if (error) {
    return { error: sanitizeError(error), errorCode: 'SERVER_ERROR' }
  }

  revalidatePath('/coleccion')
  return {}
}

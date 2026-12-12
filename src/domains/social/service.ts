import { revalidatePath } from 'next/cache'
import { createClient } from '@/src/core/lib/supabase/server'
import { validateUUID } from '@/src/core/lib/validation'
import { sanitizeError } from '@/src/core/lib/validation'
import { createRateLimiter } from '@/src/core/lib/rate-limit'
import type { ActionResult } from '@/src/core/types'

export async function togglePublicProfile(
  isPublic: boolean
): Promise<ActionResult<{ isPublic?: boolean }>> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { error: 'Tenés que iniciar sesión para cambiar la privacidad.', errorCode: 'UNAUTHENTICATED' }
  }

  const { error } = await supabase
    .from('profiles')
    .update({ is_public: isPublic })
    .eq('id', user.id)

  if (error) {
    return { error: sanitizeError(error), errorCode: 'SERVER_ERROR' }
  }

  revalidatePath('/perfil')
  return { isPublic }
}

export async function followUser(targetUserId: string): Promise<ActionResult> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { error: 'Tenés que iniciar sesión para seguir usuarios.', errorCode: 'UNAUTHENTICATED' }
  }
  if (user.id === targetUserId) {
    return { error: 'No podés seguirte a vos mismo.', errorCode: 'VALIDATION' }
  }

  const { error } = await supabase
    .from('user_follows')
    .upsert({ follower_id: user.id, following_id: targetUserId }, { onConflict: 'follower_id,following_id' })

  if (error) {
    return { error: sanitizeError(error), errorCode: 'SERVER_ERROR' }
  }

  revalidatePath('/perfil')
  return {}
}

export async function unfollowUser(targetUserId: string): Promise<ActionResult> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { error: 'Tenés que iniciar sesión para dejar de seguir usuarios.', errorCode: 'UNAUTHENTICATED' }
  }

  const { error } = await supabase
    .from('user_follows')
    .delete()
    .eq('follower_id', user.id)
    .eq('following_id', targetUserId)

  if (error) {
    return { error: sanitizeError(error), errorCode: 'SERVER_ERROR' }
  }

  revalidatePath('/perfil')
  return {}
}

const MAX_REPORT_REASON_LENGTH = 500
const profileReportLimiter = createRateLimiter({ windowMs: 10 * 60 * 1000, maxRequests: 5 })

export async function reportUserProfile(
  targetUserId: string,
  reason: string
): Promise<ActionResult<{ reported?: boolean }>> {
  const idErr = validateUUID(targetUserId, 'Usuario')
  if (idErr) {
    return { error: idErr, errorCode: 'VALIDATION' }
  }

  const trimmed = reason.trim()
  if (!trimmed) {
    return { error: 'Indicá un motivo para el reporte.', errorCode: 'VALIDATION' }
  }
  if (trimmed.length > MAX_REPORT_REASON_LENGTH) {
    return { error: `El motivo no puede superar ${MAX_REPORT_REASON_LENGTH} caracteres.`, errorCode: 'VALIDATION' }
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { error: 'Tenés que iniciar sesión para reportar un perfil.', errorCode: 'UNAUTHENTICATED' }
  }
  if (user.id === targetUserId) {
    return { error: 'No podés reportarte a vos mismo.', errorCode: 'VALIDATION' }
  }

  if (!profileReportLimiter.check(user.id).allowed) {
    return { error: 'Enviaste demasiados reportes. Esperá unos minutos e intentá de nuevo.', errorCode: 'RATE_LIMITED' }
  }

  const { error } = await supabase.from('profile_reports').insert({
    reporter_id: user.id,
    target_user_id: targetUserId,
    reason: trimmed,
  })
  if (error) {
    return { error: 'No se pudo enviar el reporte. Intentá de nuevo.', errorCode: 'SERVER_ERROR' }
  }

  return { reported: true }
}

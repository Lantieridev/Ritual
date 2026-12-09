'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/src/core/lib/supabase/server'
import { requireModeratorPage } from '@/src/core/auth/moderator-guard'
import { getCurrentUserId } from '@/src/core/auth/session'

async function logAdminAction(
  actorId: string,
  action: string,
  targetId: string,
  metadata: Record<string, unknown> = {}
) {
  const supabase = await createClient()
  await supabase.from('admin_audit_log').insert({
    actor_id: actorId,
    action,
    target_type: 'featured_events',
    target_id: targetId,
    metadata,
  })
}

export async function addFeaturedEventAction(formData: FormData) {
  await requireModeratorPage()
  const actorId = await getCurrentUserId()
  if (!actorId) throw new Error('No session')

  const eventId = String(formData.get('eventId') ?? '').trim()
  const displayOrder = Number(formData.get('displayOrder') ?? 0) || 0
  if (!eventId) throw new Error('eventId is required')

  const supabase = await createClient()
  const { error } = await supabase.from('featured_events').upsert(
    {
      event_id: eventId,
      display_order: displayOrder,
      is_active: true,
      created_by: actorId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'event_id' }
  )

  if (error) throw new Error(error.message)
  await logAdminAction(actorId, 'feature_event', eventId, { displayOrder })
  revalidatePath('/admin/destacados')
  revalidatePath('/')
}

export async function toggleFeaturedEventAction(id: string, nextActive: boolean) {
  await requireModeratorPage()
  const actorId = await getCurrentUserId()
  if (!actorId) throw new Error('No session')

  const supabase = await createClient()
  const { error } = await supabase
    .from('featured_events')
    .update({ is_active: nextActive, updated_at: new Date().toISOString() })
    .eq('id', id)

  if (error) throw new Error(error.message)
  await logAdminAction(actorId, nextActive ? 'activate_featured_event' : 'deactivate_featured_event', id)
  revalidatePath('/admin/destacados')
  revalidatePath('/')
}

export async function updateFeaturedOrderAction(id: string, displayOrder: number) {
  await requireModeratorPage()
  const actorId = await getCurrentUserId()
  if (!actorId) throw new Error('No session')

  const supabase = await createClient()
  const { error } = await supabase
    .from('featured_events')
    .update({ display_order: displayOrder, updated_at: new Date().toISOString() })
    .eq('id', id)

  if (error) throw new Error(error.message)
  await logAdminAction(actorId, 'reorder_featured_event', id, { displayOrder })
  revalidatePath('/admin/destacados')
  revalidatePath('/')
}

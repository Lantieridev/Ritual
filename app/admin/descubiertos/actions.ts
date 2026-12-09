'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/src/core/lib/supabase/server'
import { requireModeratorPage } from '@/src/core/auth/moderator-guard'
import { getCurrentUserId } from '@/src/core/auth/session'

async function logDiscoveredAudit(
  actorId: string,
  action: 'approve_discovered_event' | 'reject_discovered_event',
  targetId: string,
  metadata: Record<string, unknown> = {}
) {
  const supabase = await createClient()
  await supabase.from('admin_audit_log').insert({
    actor_id: actorId,
    action,
    target_type: 'discovered_events',
    target_id: targetId,
    metadata,
  })
}

export async function reviewDiscoveredEventAction(
  id: string,
  approve: boolean
): Promise<{ ok: boolean; eventId?: string | null; error?: string }> {
  await requireModeratorPage()
  const actorId = await getCurrentUserId()
  if (!actorId) return { ok: false, error: 'No session' }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('review_discovered_event', {
    p_id: id,
    p_approve: approve,
  })

  if (error) {
    return { ok: false, error: error.message }
  }

  await logDiscoveredAudit(
    actorId,
    approve ? 'approve_discovered_event' : 'reject_discovered_event',
    id,
    { approved_event_id: data ?? null }
  )

  revalidatePath('/admin/descubiertos')
  revalidatePath('/admin')
  if (approve) revalidatePath('/')

  return { ok: true, eventId: data ?? null }
}

export async function bulkReviewDiscoveredEventsAction(
  ids: string[],
  approve: boolean
): Promise<{
  processed: number
  failed: Array<{ id: string; error: string }>
}> {
  await requireModeratorPage()
  const actorId = await getCurrentUserId()
  if (!actorId) {
    return {
      processed: 0,
      failed: ids.map((id) => ({ id, error: 'No session' })),
    }
  }

  const supabase = await createClient()
  let processed = 0
  const failed: Array<{ id: string; error: string }> = []

  for (const id of ids) {
    const { data, error } = await supabase.rpc('review_discovered_event', {
      p_id: id,
      p_approve: approve,
    })

    if (error) {
      failed.push({ id, error: error.message })
      continue
    }

    await logDiscoveredAudit(
      actorId,
      approve ? 'approve_discovered_event' : 'reject_discovered_event',
      id,
      { approved_event_id: data ?? null, bulk: true }
    )
    processed += 1
  }

  revalidatePath('/admin/descubiertos')
  revalidatePath('/admin')
  if (approve && processed > 0) revalidatePath('/')

  return { processed, failed }
}

'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/src/core/lib/supabase/server'
import { requireModeratorPage } from '@/src/core/auth/moderator-guard'
import { getCurrentUserId } from '@/src/core/auth/session'
import type { ReviewEdits } from './review-data'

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
  approve: boolean,
  edits?: ReviewEdits
): Promise<{ ok: boolean; eventId?: string | null; error?: string; editUnavailable?: boolean }> {
  await requireModeratorPage()
  const actorId = await getCurrentUserId()
  if (!actorId) return { ok: false, error: 'No session' }

  const supabase = await createClient()
  const applied = approve ? edits : undefined
  const { data, error } = applied
    ? await supabase.rpc('review_discovered_event_edited', {
        p_id: id,
        p_artist_name: applied.artistName ?? null,
        p_venue_name: applied.venueName ?? null,
        p_city: applied.city ?? null,
        p_starts_at: applied.startsAt ?? null,
      })
    : await supabase.rpc('review_discovered_event', { p_id: id, p_approve: approve })

  if (error) {
    // PGRST202: the edit function is not in the database yet (migration pending).
    return { ok: false, error: error.message, editUnavailable: Boolean(applied) && error.code === 'PGRST202' }
  }

  await logDiscoveredAudit(
    actorId,
    approve ? 'approve_discovered_event' : 'reject_discovered_event',
    id,
    { approved_event_id: data ?? null, ...(applied ? { edits: applied } : {}) }
  )

  revalidatePath('/admin/descubiertos')
  revalidatePath('/admin')
  if (approve) revalidatePath('/')

  return { ok: true, eventId: data ?? null }
}

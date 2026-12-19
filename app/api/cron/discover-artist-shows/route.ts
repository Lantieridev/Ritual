import { NextResponse } from 'next/server'
import { authorizeCron, createCronSupabase, recordCronRun } from '@/src/core/lib/cron'
import { syncFollowedArtistSources } from '@/src/domains/events/discovery/sync'

export const maxDuration = 300

export async function GET(request: Request) {
  const auth = authorizeCron(request)
  if (!auth.ok) return auth.response

  const supabase = createCronSupabase()
  if (!supabase) return NextResponse.json({ error: 'Cron not configured' }, { status: 503 })

  const startedAt = new Date()
  const result = await syncFollowedArtistSources(supabase, { now: startedAt })

  await recordCronRun(supabase, {
    job: 'discover-artist-shows',
    startedAt,
    ok: result.ok,
    details: result.details,
  })

  return NextResponse.json({ success: result.ok, ...result.details })
}

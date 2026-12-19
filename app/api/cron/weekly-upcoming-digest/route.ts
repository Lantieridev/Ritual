import { NextResponse } from 'next/server'
import { authorizeCron, createCronSupabase, recordCronRun } from '@/src/core/lib/cron'
import { notifyWeeklyDigest } from '@/src/domains/notifications/jobs/notifyWeeklyDigest'

export const maxDuration = 300

export async function GET(request: Request) {
    const auth = authorizeCron(request)
    if (!auth.ok) return auth.response

    const supabase = createCronSupabase()
    if (!supabase) return NextResponse.json({ error: 'Cron not configured' }, { status: 503 })

    const startedAt = new Date()
    const result = await notifyWeeklyDigest(supabase, { runStart: startedAt })

    await recordCronRun(supabase, {
        job: 'weekly-upcoming-digest',
        startedAt,
        ok: result.ok,
        details: result.details,
    })

    return NextResponse.json({ success: result.ok, ...result.details })
}

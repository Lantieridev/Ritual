import { NextResponse } from 'next/server'
import { authorizeCron, createCronSupabase, recordCronRun } from '@/src/core/lib/cron'
import { getDemoCredentials } from '@/src/core/auth/demo-account'
import { seedDemoUser } from '@/src/domains/demo/seed'

export const maxDuration = 300

const LOCK_NAME = 'reset-demo-user'

// Schedule in `vercel.json`. Re-seeds the demo account every night so whatever
// a visitor did to it (including its password) is undone.
export async function GET(request: Request) {
    const auth = authorizeCron(request)
    if (!auth.ok) return auth.response

    const creds = getDemoCredentials()
    if (!creds) return NextResponse.json({ success: true, skipped: 'demo account not configured' })

    const supabase = createCronSupabase()
    if (!supabase) return NextResponse.json({ error: 'Cron not configured' }, { status: 503 })

    // Single-flight: two overlapping runs would interleave wipes and inserts.
    // A lease row (not a session advisory lock: PostgREST pools connections).
    const lock = await supabase.rpc('try_cron_lock', { p_name: LOCK_NAME, p_ttl_seconds: maxDuration * 2 })
    if (lock.error) {
        console.error('reset-demo-user: try_cron_lock failed:', lock.error.message)
        return NextResponse.json({ error: 'lock unavailable' }, { status: 503 })
    }
    if (lock.data !== true) return NextResponse.json({ success: true, skipped: 'another reset is running' }, { status: 409 })

    const startedAt = new Date()
    try {
        const result = await seedDemoUser(supabase, creds)
        await recordCronRun(supabase, { job: 'reset-demo-user', startedAt, ok: true, details: result.counts })
        return NextResponse.json({ success: true, counts: result.counts })
    } catch (error) {
        console.error('reset-demo-user failed:', error)
        await recordCronRun(supabase, { job: 'reset-demo-user', startedAt, ok: false, details: { error: 'seed failed' } })
        return NextResponse.json({ success: false, error: 'seed failed' }, { status: 500 })
    } finally {
        const released = await supabase.rpc('release_cron_lock', { p_name: LOCK_NAME })
        if (released.error) console.error('reset-demo-user: release_cron_lock failed:', released.error.message)
    }
}

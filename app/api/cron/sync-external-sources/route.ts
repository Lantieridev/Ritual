import { NextResponse } from 'next/server'
import { externalAdapters } from '@/src/core/lib/external-sources/adapters'
import { RUN_BUDGET_MS, authorizeCron, createCronSupabase, recordCronRun } from '@/src/core/lib/cron'

function slugify(text: string) {
  return text.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '')
}

export const maxDuration = 300 // 5 minutes max duration for vercel cron

/**
 * El schedule vive en `vercel.json` (`0 7 * * *`, diario). Se documenta acá
 * porque el esquema de Vercel rechaza claves extra dentro de `crons` y JSON no
 * admite comentarios.
 *
 * Diario y no más seguido por dos razones: el plan Hobby dispara los crons una
 * vez por día, y el TTL del cache es de 7 días, así que una corrida diaria lo
 * mantiene fresco con margen. En Pro se puede pasar a cada seis horas.
 */

export async function GET(request: Request) {
  const auth = authorizeCron(request)
  if (!auth.ok) return auth.response

  const supabase = createCronSupabase()
  if (!supabase) return NextResponse.json({ error: 'Cron not configured' }, { status: 503 })

  const startedAt = new Date()

  const results = await Promise.allSettled(
    externalAdapters.map(adapter => adapter.search({})) // Empty query fetches next upcoming events
  )

  let insertedCount = 0
  let failedCount = 0
  let upsertFailures = 0
  let stoppedByDeadline = false
  const failedAdapterIds: string[] = []
  const runStartMs = Date.now()

  for (let i = 0; i < externalAdapters.length; i++) {
    const adapter = externalAdapters[i]
    const result = results[i]

    if (result.status === 'fulfilled' && !result.value.error) {
      if (Date.now() - runStartMs >= RUN_BUDGET_MS) {
        stoppedByDeadline = true
        break
      }

      // Expires in 7 days
      const expiresAt = new Date()
      expiresAt.setDate(expiresAt.getDate() + 7)

      // One upsert per adapter. Rows are keyed by dedup key first: Postgres
      // rejects a batch that hits the same conflict target twice.
      const rows = new Map<string, Record<string, unknown>>()
      for (const event of result.value.events) {
        // Dedup key: slugify(artist) + '-' + date(YYYY-MM-DD)
        const dateStr = event.datetime ? event.datetime.split('T')[0] : 'nodate'
        const dedupKey = `${slugify(event.title)}-${dateStr}`
        rows.set(dedupKey, {
          source_id: adapter.id,
          dedup_key: dedupKey,
          event_data: event,
          expires_at: expiresAt.toISOString(),
        })
      }
      if (rows.size === 0) continue

      const { error } = await supabase
        .from('external_events_cache')
        .upsert([...rows.values()], { onConflict: 'source_id, dedup_key' })

      if (error) {
        upsertFailures++
        console.error(`Failed to store events for ${adapter.id}:`, error)
      } else {
        insertedCount += rows.size
      }
    } else {
      failedCount++
      failedAdapterIds.push(adapter.id)
      console.error(`Adapter ${adapter.id} failed:`, result.status === 'rejected' ? result.reason : result.value.error)
    }
  }

  // Todos los adaptadores fallando es la señal de una caída real (ej. el
  // formato de un sitio scrapeado cambió), no ruido de una sola fuente
  // inestable. Se persiste la corrida para poder detectarlo sin depender de
  // revisar logs de Vercel a mano — no hay Sentry/Datadog integrados acá.
  // A failed write or a run cut short by the time budget is also a failure.
  const ok = failedCount < externalAdapters.length && upsertFailures === 0 && !stoppedByDeadline
  await recordCronRun(supabase, {
    job: 'sync-external-sources',
    startedAt,
    ok,
    details: stoppedByDeadline ? { upsertFailures, stopped_reason: 'deadline' } : upsertFailures > 0 ? { upsertFailures } : {},
    legacy: {
      adaptersTotal: externalAdapters.length,
      adaptersFailed: failedCount,
      failedAdapterIds,
      eventsInserted: insertedCount,
    },
  })

  return NextResponse.json({
    success: ok,
    inserted: insertedCount,
    failedAdapters: failedCount
  })
}

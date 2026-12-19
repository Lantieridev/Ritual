import { eventTimeOfDay, toDateOnly } from '@/src/core/lib/dates'
import type { createClient } from '@/src/core/lib/supabase/server'

type SupabaseClient = Awaited<ReturnType<typeof createClient>>

/**
 * Computes the most common local HH:MM time from prior shows at the same venue
 * that have `time_known = true`. Returns null when no prior timed shows exist.
 */
export function pickTypicalTime(dates: string[]): string | null {
  const counts = new Map<string, number>()

  for (const iso of dates) {
    const time = eventTimeOfDay(iso)
    if (!time || time === '00:00') continue
    counts.set(time, (counts.get(time) ?? 0) + 1)
  }

  let bestTime: string | null = null
  let bestCount = 0
  for (const [time, count] of counts) {
    if (count > bestCount) {
      bestTime = time
      bestCount = count
    }
  }

  return bestTime
}

/**
 * Combines an existing event date with an estimated HH:MM time, preserving the
 * original timezone offset if present (defaults to -03:00).
 */
export function applyEstimatedTime(eventDate: string, hhmm: string): string {
  const day = toDateOnly(eventDate)
  const offsetMatch = eventDate.match(/([+-]\d{2}:\d{2}|Z)$/)
  const offset = offsetMatch ? offsetMatch[1] : '-03:00'
  return `${day}T${hhmm}:00${offset}`
}

/**
 * Looks up prior timed shows at `venueId` and returns an estimated ISO datetime
 * for `eventDate`, or null if no prior timed shows exist.
 */
export async function getTypicalVenueDatetime(
  supabase: SupabaseClient,
  venueId: string,
  excludeEventId: string,
  eventDate: string
): Promise<string | null> {
  const { data, error } = await supabase
    .from('events')
    .select('date')
    .eq('venue_id', venueId)
    .eq('time_known', true)
    .neq('id', excludeEventId)
    .limit(50)

  if (error || !data || data.length === 0) return null

  const typicalTime = pickTypicalTime(data.map((row: { date: string }) => row.date))
  if (!typicalTime) return null

  return applyEstimatedTime(eventDate, typicalTime)
}

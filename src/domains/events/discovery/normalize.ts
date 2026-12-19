import type { ExtractedShow } from './extract'

export interface ExistingEventRef {
  artistKey: string
  venueKey: string
  eventDay: string
}

const ACCENT_MAP: Record<string, string> = {
  á: 'a',
  é: 'e',
  í: 'i',
  ó: 'o',
  ú: 'u',
  ü: 'u',
  ñ: 'n',
  à: 'a',
  è: 'e',
  ì: 'i',
  ò: 'o',
  ù: 'u',
  â: 'a',
  ê: 'e',
  î: 'i',
  ô: 'o',
  û: 'u',
  ä: 'a',
  ë: 'e',
  ï: 'i',
  ö: 'o',
}

/**
 * Mirrors `public.discovery_key` in SQL so JS-side deduplication matches DB constraints.
 */
export function normalizeDiscoveryKey(text: string | null | undefined): string {
  if (!text) return ''
  const lowered = text.toLowerCase().replace(/[áéíóúüñàèìòùâêîôûäëïö]/g, (ch) => ACCENT_MAP[ch] ?? ch)
  return lowered.replace(/[^a-z0-9]+/g, ' ').trim()
}

export function dedupeDiscoveredShows(
  shows: ExtractedShow[],
  existingEvents: ExistingEventRef[]
): { unique: ExtractedShow[]; duplicates: number } {
  const seen = new Set<string>(
    existingEvents.map((e) => `${e.artistKey}|${e.venueKey}|${e.eventDay}`)
  )

  const unique: ExtractedShow[] = []
  let duplicates = 0

  for (const show of shows) {
    const artistKey = normalizeDiscoveryKey(show.artistName)
    const venueKey = normalizeDiscoveryKey(show.venueName)
    const key = `${artistKey}|${venueKey}|${show.eventDay}`

    if (seen.has(key)) {
      duplicates += 1
      continue
    }

    seen.add(key)
    unique.push(show)
  }

  return { unique, duplicates }
}

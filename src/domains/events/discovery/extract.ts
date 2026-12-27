import { safeHref } from '@/src/core/lib/validation'

export type OfficialSourceType = 'website' | 'linktree'

export interface ExtractedShow {
  artistName: string
  startsAt: string
  eventDay: string
  venueName: string | null
  city: string | null
  ticketUrl: string | null
  source: string
  sourceUrl: string
}

const TICKET_HOST_RE =
  /(ticketek|allaccess|passline|tuentrada|entradauno|venti|alpogo|plateanet|songkick|bandsintown|dice\.fm|eventbrite|ticketmaster|axs\.com|seetickets)/i

const ISO_DATE_RE = /\b(20\d{2}-\d{2}-\d{2})(?:T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:?\d{2})?)?\b/

function toEventDayAndIso(rawDate: string): { eventDay: string; startsAt: string } | null {
  const trimmed = rawDate.trim()
  const match = trimmed.match(ISO_DATE_RE)
  if (!match) return null
  const eventDay = match[1]
  const parsed = new Date(trimmed)
  if (!Number.isNaN(parsed.getTime()) && trimmed.includes('T')) {
    return { eventDay, startsAt: parsed.toISOString() }
  }
  return { eventDay, startsAt: `${eventDay}T21:00:00.000Z` }
}

function extractFromJsonLd(
  html: string,
  sourceUrl: string,
  source: string,
  artistName: string
): ExtractedShow[] {
  const results: ExtractedShow[] = []
  const scriptRe = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  let match: RegExpExecArray | null

  while ((match = scriptRe.exec(html)) !== null) {
    const raw = match[1].trim()
    if (!raw) continue
    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch {
      continue
    }

    const items = Array.isArray(parsed) ? parsed : [parsed]
    for (const item of items) {
      if (!item || typeof item !== 'object') continue
      const obj = item as Record<string, unknown>
      const type = String(obj['@type'] ?? '')
      if (!/Event/i.test(type)) continue

      const startDate = typeof obj.startDate === 'string' ? obj.startDate : null
      if (!startDate) continue
      const dateInfo = toEventDayAndIso(startDate)
      if (!dateInfo) continue

      const location = obj.location && typeof obj.location === 'object'
        ? (obj.location as Record<string, unknown>)
        : null
      const venueName = location && typeof location.name === 'string' ? location.name.trim() : null
      const address = location?.address && typeof location.address === 'object'
        ? (location.address as Record<string, unknown>)
        : null
      const city = address && typeof address.addressLocality === 'string'
        ? address.addressLocality.trim()
        : null

      const offers = Array.isArray(obj.offers) ? obj.offers[0] : obj.offers
      const offerUrl = offers && typeof offers === 'object' && typeof (offers as Record<string, unknown>).url === 'string'
        ? safeHref(String((offers as Record<string, unknown>).url))
        : null
      const ticketUrl = offerUrl ?? (typeof obj.url === 'string' ? safeHref(obj.url) : null)

      results.push({
        artistName,
        startsAt: dateInfo.startsAt,
        eventDay: dateInfo.eventDay,
        venueName,
        city,
        ticketUrl,
        source,
        sourceUrl,
      })
    }
  }

  return results
}

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
}

function extractFromAnchorLinks(
  html: string,
  sourceUrl: string,
  source: string,
  artistName: string
): ExtractedShow[] {
  const results: ExtractedShow[] = []
  const anchorRe = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi
  let match: RegExpExecArray | null

  while ((match = anchorRe.exec(html)) !== null) {
    const href = match[1].trim()
    if (!/^https?:\/\//i.test(href)) continue
    const text = stripTags(match[2])
    if (!text) continue

    const dateInfo = toEventDayAndIso(text)
    if (!dateInfo) continue

    const isTicketLink =
      TICKET_HOST_RE.test(href) || /\b(entradas|tickets|show|fechas)\b/i.test(text)
    if (!isTicketLink) continue

    // Parse "2027-06-20 · Movistar Arena, Buenos Aires — Entradas"
    const withoutDate = text.replace(ISO_DATE_RE, '').replace(/^[\s·\-–—|:]+/, '').trim()
    const beforeDash = withoutDate.split(/\s*[—–\-|]\s*/)[0]?.trim() ?? ''
    const [rawVenue, rawCity] = beforeDash.split(',').map((s) => s.trim())

    results.push({
      artistName,
      startsAt: dateInfo.startsAt,
      eventDay: dateInfo.eventDay,
      venueName: rawVenue || null,
      city: rawCity || null,
      ticketUrl: href,
      source,
      sourceUrl,
    })
  }

  return results
}

/**
 * Extracts show candidates from an artist's official website or Linktree HTML.
 */
export function extractShowsFromHtml(
  html: string,
  sourceUrl: string,
  sourceType: OfficialSourceType,
  artistName: string
): ExtractedShow[] {
  const source = sourceType === 'linktree' ? 'linktree' : 'official_website'
  const jsonLdShows = extractFromJsonLd(html, sourceUrl, source, artistName)
  const anchorShows = extractFromAnchorLinks(html, sourceUrl, source, artistName)

  const seen = new Set<string>()
  const combined: ExtractedShow[] = []
  for (const show of [...jsonLdShows, ...anchorShows]) {
    const key = `${show.eventDay}|${show.venueName ?? ''}|${show.ticketUrl ?? ''}`
    if (seen.has(key)) continue
    seen.add(key)
    combined.push(show)
  }

  return combined
}

/** Pure helpers for the discovered-events review screen: matching, formatting and fact-check links. */

export type MatchConfidence = 'exact' | 'high' | 'medium'

export interface EntityMatch {
  id: string
  name: string
  confidence: MatchConfidence
}

export interface DiscoveredEventRow {
  id: string
  artist_name: string
  raw_title?: string | null
  venue_name: string | null
  city: string | null
  starts_at: string
  event_day: string
  ticket_url: string | null
  source: string
  source_url: string
  status: 'pending' | 'matched' | 'approved' | 'rejected'
  matched_event_id: string | null
  first_seen_at: string
  is_new_artist: boolean
  spotify_id: string | null
  venue_website: string | null
  /** Auto-matched existing artist with confidence indicator. */
  matched_artist: EntityMatch | null
  /** Auto-matched existing venue with confidence indicator. */
  matched_venue: EntityMatch | null
  /** Other sources that detected the same artist on the same day. */
  other_sources: string[]
  /** All source evidence links for this discovered event. */
  sources?: Array<{ source: string; source_url: string }>
  /** A catalogue event with this artist on the same day, if any. */
  catalogue_event_id: string | null
}

/** Draft of the fields a moderator may correct before approving. */
export interface ReviewDraft {
  artist: string
  /** "Venue, City" as shown in a single field. */
  venue: string
  /** `datetime-local` value in Argentina time. */
  startsAt: string
}

export interface ReviewEdits {
  artistName?: string
  venueName?: string
  city?: string
  startsAt?: string
}

export const TIME_ZONE = 'America/Argentina/Buenos_Aires'

/** Same rules as the SQL `discovery_key` function. */
export function discoveryKey(text: string | null | undefined): string {
  return (text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export function toLocalInput(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: TIME_ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value])
  )
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`
}

/** Argentina calendar day (YYYY-MM-DD) of an instant. */
export function argentinaDay(iso: string): string {
  return toLocalInput(iso).slice(0, 10)
}

export function venueLabel(venue: string | null, city: string | null): string {
  return [venue, city].filter(Boolean).join(', ')
}

export function draftFor(row: DiscoveredEventRow): ReviewDraft {
  return {
    artist: row.artist_name,
    venue: venueLabel(row.venue_name, row.city),
    startsAt: toLocalInput(row.starts_at),
  }
}

/** Only the fields the moderator actually changed, or undefined when nothing changed. */
export function editsFor(row: DiscoveredEventRow, draft: ReviewDraft): ReviewEdits | undefined {
  const original = draftFor(row)
  const edits: ReviewEdits = {}
  if (draft.artist.trim() !== original.artist) edits.artistName = draft.artist.trim()
  if (draft.venue.trim() !== original.venue) {
    // The city is whatever follows the last comma.
    const comma = draft.venue.lastIndexOf(',')
    edits.venueName = (comma === -1 ? draft.venue : draft.venue.slice(0, comma)).trim()
    edits.city = comma === -1 ? '' : draft.venue.slice(comma + 1).trim()
  }
  if (draft.startsAt && draft.startsAt !== original.startsAt) {
    edits.startsAt = `${draft.startsAt}:00-03:00`
  }
  return Object.keys(edits).length > 0 ? edits : undefined
}

export function searchUrl(draft: ReviewDraft): string {
  const [year, month, day] = draft.startsAt.slice(0, 10).split('-')
  const date = day ? `${day}/${month}/${year}` : ''
  const query = [draft.artist, draft.venue, date].filter(Boolean).join(' ')
  return `https://www.google.com/search?q=${encodeURIComponent(query)}`
}

export function spotifyUrl(spotifyId: string): string {
  return `https://open.spotify.com/artist/${encodeURIComponent(spotifyId)}`
}

/** How many sources agree on this show (its own included). */
export function sourceCount(row: DiscoveredEventRow): number {
  return row.other_sources.length + 1
}

/**
 * Pending shows eligible for bulk approval: 2+ sources, artist already in Ritual, nothing in the
 * catalogue yet and not past. `shows` counts one per artist and day, which is what gets published.
 * The database applies the same rules again.
 */
export function bulkCandidates(rows: DiscoveredEventRow[], now: Date): { ids: string[]; shows: number } {
  const since = now.getTime() - 24 * 60 * 60 * 1000
  const eligible = rows.filter(
    (r) =>
      r.status === 'pending' &&
      !r.is_new_artist &&
      !r.catalogue_event_id &&
      sourceCount(r) >= 2 &&
      new Date(r.starts_at).getTime() >= since
  )
  return {
    ids: eligible.map((r) => r.id),
    shows: new Set(eligible.map((r) => `${discoveryKey(r.artist_name)}|${r.event_day}`)).size,
  }
}

/** Only http(s) links are ever rendered. */
export function safeUrl(url: string | null | undefined): string | null {
  return url && /^https?:\/\//i.test(url) ? url : null
}

export interface RawDiscovered {
  id: string
  artist_name: string
  raw_title?: string | null
  artist_id: string | null
  artist_key: string
  venue_name: string | null
  city: string | null
  starts_at: string
  event_day: string
  ticket_url: string | null
  source: string
  source_url: string
  status: DiscoveredEventRow['status']
  matched_event_id: string | null
  first_seen_at: string
}

/** Dice coefficient on character bigrams of normalized keys (0..1). */
function bigramSimilarity(a: string, b: string): number {
  if (a === b) return 1
  if (a.length < 2 || b.length < 2) return 0
  const bigrams = new Map<string, number>()
  for (let i = 0; i < a.length - 1; i++) {
    const bg = a.slice(i, i + 2)
    bigrams.set(bg, (bigrams.get(bg) ?? 0) + 1)
  }
  let hits = 0
  for (let i = 0; i < b.length - 1; i++) {
    const bg = b.slice(i, i + 2)
    const count = bigrams.get(bg) ?? 0
    if (count > 0) {
      hits++
      bigrams.set(bg, count - 1)
    }
  }
  return (2 * hits) / (a.length - 1 + (b.length - 1))
}

function scoreNameMatch(queryKey: string, candidateKey: string): MatchConfidence | null {
  if (!queryKey || !candidateKey) return null
  if (queryKey === candidateKey) return 'exact'
  if (
    queryKey.length >= 4 &&
    candidateKey.length >= 4 &&
    (queryKey.includes(candidateKey) || candidateKey.includes(queryKey))
  ) {
    return 'high'
  }
  const sim = bigramSimilarity(queryKey, candidateKey)
  if (sim >= 0.85) return 'high'
  if (sim >= 0.7) return 'medium'
  return null
}

const CONFIDENCE_RANK: Record<MatchConfidence, number> = { exact: 3, high: 2, medium: 1 }

export function matchArtist(
  artistName: string,
  artistId: string | null,
  artists: Array<{ id: string; name?: string | null; status: string | null; spotify_id: string | null }>
): EntityMatch | null {
  if (artistId) {
    const linked = artists.find((a) => a.id === artistId)
    if (linked) {
      return { id: linked.id, name: linked.name ?? artistName, confidence: 'exact' }
    }
  }
  const key = discoveryKey(artistName)
  if (!key) return null

  let best: { match: EntityMatch; rank: number } | null = null
  for (const artist of artists) {
    if (!artist.name) continue
    const confidence = scoreNameMatch(key, discoveryKey(artist.name))
    if (!confidence) continue
    const rank = CONFIDENCE_RANK[confidence]
    if (!best || rank > best.rank) {
      best = { match: { id: artist.id, name: artist.name, confidence }, rank }
      if (confidence === 'exact') break
    }
  }
  return best?.match ?? null
}

export function matchVenue(
  venueName: string | null,
  city: string | null,
  venues: Array<{ id?: string; name: string; city?: string | null; website?: string | null }>
): EntityMatch | null {
  const key = discoveryKey(venueName)
  if (!key) return null
  const cityKey = discoveryKey(city)

  let best: { match: EntityMatch; score: number } | null = null
  for (const venue of venues) {
    const confidence = scoreNameMatch(key, discoveryKey(venue.name))
    if (!confidence) continue
    const sameCity = cityKey && venue.city && discoveryKey(venue.city) === cityKey ? 1 : 0
    const score = CONFIDENCE_RANK[confidence] * 2 + sameCity
    if (!best || score > best.score) {
      best = {
        match: { id: venue.id ?? discoveryKey(venue.name), name: venue.name, confidence },
        score,
      }
    }
  }
  return best?.match ?? null
}

export function buildReviewRows(
  raw: RawDiscovered[],
  artists: Array<{ id: string; name?: string | null; status: string | null; spotify_id: string | null }>,
  venues: Array<{ id?: string; name: string; city?: string | null; website?: string | null }>,
  catalogue: Array<{ id: string; date: string; artistIds: string[] }>,
  eventSources: Array<{ discovered_event_id: string; source: string; source_url: string }> = []
): DiscoveredEventRow[] {
  const artistById = new Map(artists.map((a) => [a.id, a]))
  const venueById = new Map(venues.map((v) => [v.id ?? discoveryKey(v.name), v]))
  const websiteByKey = new Map(
    venues.filter((v) => safeUrl(v.website)).map((v) => [discoveryKey(v.name), v.website as string])
  )
  const sourcesByEventId = new Map<string, Array<{ source: string; source_url: string }>>()
  for (const s of eventSources) {
    const list = sourcesByEventId.get(s.discovered_event_id) ?? []
    list.push({ source: s.source, source_url: s.source_url })
    sourcesByEventId.set(s.discovered_event_id, list)
  }

  return raw.map(({ artist_id, artist_key, raw_title, ...row }) => {
    const matched_artist = matchArtist(row.artist_name, artist_id, artists)
    const matched_venue = matchVenue(row.venue_name, row.city, venues)
    const resolvedArtistId = artist_id ?? matched_artist?.id ?? null
    const artist = resolvedArtistId ? artistById.get(resolvedArtistId) : undefined
    const matchedVenueRecord = matched_venue ? venueById.get(matched_venue.id) : undefined
    const others = raw.filter(
      (o) =>
        o.id !== row.id &&
        o.status !== 'rejected' &&
        o.artist_key === artist_key &&
        o.event_day === row.event_day &&
        o.source.toLowerCase() !== row.source.toLowerCase()
    )
    const byUrl = new Map<string, { source: string; source_url: string }>()
    byUrl.set(row.source_url, { source: row.source, source_url: row.source_url })
    for (const s of sourcesByEventId.get(row.id) ?? []) {
      if (!byUrl.has(s.source_url)) byUrl.set(s.source_url, s)
    }
    for (const o of others) {
      if (!byUrl.has(o.source_url)) byUrl.set(o.source_url, { source: o.source, source_url: o.source_url })
    }
    const sources = Array.from(byUrl.values()).sort((a, b) => a.source.localeCompare(b.source))
    const otherSources = Array.from(
      new Set([
        ...others.map((o) => o.source),
        ...sources.map((s) => s.source).filter((s) => s.toLowerCase() !== row.source.toLowerCase()),
      ])
    ).sort()
    const match = resolvedArtistId
      ? catalogue.find((e) => e.artistIds.includes(resolvedArtistId) && argentinaDay(e.date) === row.event_day)
      : undefined

    return {
      ...row,
      raw_title: raw_title ?? null,
      is_new_artist: artist ? artist.status === 'unverified' : true,
      spotify_id: artist?.spotify_id ?? null,
      venue_website:
        websiteByKey.get(discoveryKey(row.venue_name)) ??
        (safeUrl(matchedVenueRecord?.website) ? (matchedVenueRecord?.website as string) : null),
      matched_artist,
      matched_venue,
      other_sources: otherSources,
      sources,
      catalogue_event_id: row.matched_event_id ?? match?.id ?? null,
    }
  })
}

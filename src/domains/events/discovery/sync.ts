import { lookup } from 'node:dns/promises'
import { isIP, type LookupFunction } from 'node:net'
import { Agent, fetch as undiciFetch } from 'undici'
import type { SupabaseClient } from '@supabase/supabase-js'
import { extractShowsFromHtml, type OfficialSourceType } from './extract'
import { dedupeDiscoveredShows, normalizeDiscoveryKey, type ExistingEventRef } from './normalize'
import { fetchRobotsTxt, getCrawlDelayMs, isUrlAllowedByRobots } from './robots'

export interface OfficialSourceRow {
  id: string
  artist_id: string
  source_type: OfficialSourceType
  url: string
  last_checked_at: string | null
  etag: string | null
  artists: { id: string; name: string } | null
}

export interface SyncOptions {
  fetchFn?: typeof fetch
  sleepFn?: (ms: number) => Promise<void>
  now?: Date
  maxSources?: number
  minIntervalMs?: number
  lookupFn?: LookupFn
}

/** Resolves a hostname to every address it points at. */
export type LookupFn = (hostname: string) => Promise<string[]>

export interface SyncResult {
  ok: boolean
  details: {
    checked: number
    skippedRobots: number
    notModified: number
    inserted: number
    duplicates: number
    errors: number
  }
}

const DEFAULT_MIN_INTERVAL_MS = 24 * 60 * 60 * 1000
const DEFAULT_MAX_SOURCES = 25
const FETCH_TIMEOUT_MS = 10_000
const MAX_REDIRECTS = 3

const defaultLookup: LookupFn = async (hostname) =>
  (await lookup(hostname, { all: true, verbatim: true })).map((entry) => entry.address)

/** Raised when a source URL, a redirect target, or a resolved address is not public. */
export class UnsafeUrlError extends Error {
  constructor(url: string) {
    super(`Refusing to fetch non-public URL: ${url}`)
    this.name = 'UnsafeUrlError'
  }
}

/**
 * True for loopback, unspecified, private, link-local, CGNAT, ULA, and
 * IPv4-mapped addresses. Non-IP input returns false.
 */
export function isPrivateAddress(rawAddress: string): boolean {
  const address = rawAddress.toLowerCase().replace(/^\[|\]$/g, '')
  if (address.includes(':')) {
    return (
      address === '::' ||
      address === '::1' ||
      address.startsWith('fe80:') ||
      address.startsWith('fc') ||
      address.startsWith('fd') ||
      address.startsWith('::ffff:')
    )
  }
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(address)
  if (!ipv4Match) return false
  const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])]
  if (a === 0 || a === 10 || a === 127) return true
  if (a === 169 && b === 254) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  if (a === 192 && b === 168) return true
  if (a === 100 && b >= 64 && b <= 127) return true
  return false
}

/**
 * Rejects non-http(s) URLs, embedded credentials, and loopback/private/link-local
 * hosts (including cloud metadata endpoints like 169.254.169.254) before issuing
 * server-side fetches.
 */
export function isSafePublicUrl(rawUrl: string): boolean {
  let parsed: URL
  try {
    parsed = new URL(rawUrl)
  } catch {
    return false
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false
  if (parsed.username || parsed.password) return false

  const rawHost = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '')
  if (!rawHost) return false
  if (
    rawHost === 'localhost' ||
    rawHost.endsWith('.localhost') ||
    rawHost.endsWith('.local') ||
    rawHost.endsWith('.internal')
  ) {
    return false
  }

  return !isPrivateAddress(rawHost)
}

function isUnsafeUrlError(err: unknown): boolean {
  return (
    err instanceof UnsafeUrlError ||
    (err instanceof Error && err.cause instanceof UnsafeUrlError)
  )
}

/**
 * Builds a socket `lookup` that resolves with lookupFn and refuses any private
 * address. The connection then uses exactly the address checked here, so a
 * DNS answer that changes after an earlier check cannot reach an internal host.
 */
export function createPublicOnlyLookup(lookupFn: LookupFn): LookupFunction {
  const publicOnlyLookup = (
    hostname: string,
    options: { all?: boolean },
    callback: (err: Error | null, address?: unknown, family?: number) => void
  ) => {
    lookupFn(hostname).then(
      (addresses) => {
        if (addresses.length === 0 || addresses.some(isPrivateAddress)) {
          callback(new UnsafeUrlError(hostname))
          return
        }
        const entries = addresses.map((address) => ({ address, family: isIP(address) }))
        if (options.all) callback(null, entries)
        else callback(null, entries[0].address, entries[0].family)
      },
      (err: Error) => callback(err)
    )
  }
  return publicOnlyLookup as unknown as LookupFunction
}

/** A fetch whose connections only open to public addresses. */
export function createPinnedFetch(lookupFn: LookupFn = defaultLookup): typeof fetch {
  const dispatcher = new Agent({ connect: { lookup: createPublicOnlyLookup(lookupFn) } })
  const pinnedFetch = (input: Parameters<typeof fetch>[0], init?: RequestInit) =>
    undiciFetch(input as never, { ...(init as object), dispatcher } as never)
  return pinnedFetch as unknown as typeof fetch
}

/**
 * Throws UnsafeUrlError unless the URL passes isSafePublicUrl and every
 * address its hostname resolves to is public.
 */
async function assertPublicUrl(url: string, lookupFn: LookupFn): Promise<void> {
  if (!isSafePublicUrl(url)) throw new UnsafeUrlError(url)
  const host = new URL(url).hostname.replace(/^\[|\]$/g, '')
  if (isIP(host)) return
  const addresses = await lookupFn(host)
  if (addresses.length === 0 || addresses.some(isPrivateAddress)) {
    throw new UnsafeUrlError(url)
  }
}

/**
 * Fetches a URL without letting redirects or DNS reach internal hosts: every
 * hop is checked before it is requested, and at most MAX_REDIRECTS are
 * followed. The default fetch also pins each connection to a checked address
 * (createPinnedFetch), which closes the DNS rebinding gap.
 */
export async function fetchPublicUrl(
  url: string,
  init: RequestInit,
  fetchFn: typeof fetch,
  lookupFn: LookupFn = defaultLookup
): Promise<Response> {
  let current = url
  for (let hop = 0; ; hop += 1) {
    await assertPublicUrl(current, lookupFn)
    const res = await fetchFn(current, { ...init, redirect: 'manual' })
    const location = res.headers.get('location')
    if (res.status < 300 || res.status >= 400 || res.status === 304 || !location) return res
    if (hop >= MAX_REDIRECTS) throw new UnsafeUrlError(current)
    current = new URL(location, current).toString()
  }
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export async function syncFollowedArtistSources(
  supabase: SupabaseClient,
  options: SyncOptions = {}
): Promise<SyncResult> {
  const lookupFn = options.lookupFn ?? defaultLookup
  const fetchFn = options.fetchFn ?? createPinnedFetch(lookupFn)
  const sleepFn = options.sleepFn ?? defaultSleep
  const now = options.now ?? new Date()
  const maxSources = options.maxSources ?? DEFAULT_MAX_SOURCES
  const minIntervalMs = options.minIntervalMs ?? DEFAULT_MIN_INTERVAL_MS
  const safeFetch: typeof fetch = (input, init) =>
    fetchPublicUrl(String(input), init ?? {}, fetchFn, lookupFn)

  const cutoffIso = new Date(now.getTime() - minIntervalMs).toISOString()

  // Only read sources for artists that at least one user follows (wishlist).
  const { data: followedRows, error: followErr } = await supabase
    .from('wishlist')
    .select('artist_id')
    .limit(500)

  if (followErr) {
    return {
      ok: false,
      details: { checked: 0, skippedRobots: 0, notModified: 0, inserted: 0, duplicates: 0, errors: 1 },
    }
  }

  const followedIds = Array.from(
    new Set((followedRows ?? []).map((r: { artist_id: string }) => r.artist_id).filter(Boolean))
  )

  if (followedIds.length === 0) {
    return {
      ok: true,
      details: { checked: 0, skippedRobots: 0, notModified: 0, inserted: 0, duplicates: 0, errors: 0 },
    }
  }

  const { data: sources, error: srcErr } = await supabase
    .from('artist_official_sources')
    .select('id, artist_id, source_type, url, last_checked_at, etag, artists(id, name)')
    .in('artist_id', followedIds)
    .or(`last_checked_at.is.null,last_checked_at.lt.${cutoffIso}`)
    .order('last_checked_at', { ascending: true, nullsFirst: true })
    .limit(maxSources)

  if (srcErr) {
    return {
      ok: false,
      details: { checked: 0, skippedRobots: 0, notModified: 0, inserted: 0, duplicates: 0, errors: 1 },
    }
  }

  const robotsCache = new Map<string, string>()
  const lastOriginFetch = new Map<string, number>()

  let checked = 0
  let skippedRobots = 0
  let notModified = 0
  let inserted = 0
  let duplicates = 0
  let errors = 0

  for (const row of (sources ?? []) as unknown as OfficialSourceRow[]) {
    const artistName = row.artists?.name
    if (!artistName) continue

    if (!isSafePublicUrl(row.url)) {
      errors += 1
      await supabase
        .from('artist_official_sources')
        .update({ last_checked_at: now.toISOString(), last_status: 'blocked_url' })
        .eq('id', row.id)
      continue
    }

    let origin: string
    try {
      origin = new URL(row.url).origin
    } catch {
      errors += 1
      continue
    }

    let robotsTxt = robotsCache.get(origin)
    if (robotsTxt === undefined) {
      robotsTxt = await fetchRobotsTxt(origin, safeFetch)
      robotsCache.set(origin, robotsTxt)
    }

    if (!isUrlAllowedByRobots(robotsTxt, row.url, 'RitualBot')) {
      skippedRobots += 1
      await supabase
        .from('artist_official_sources')
        .update({ last_checked_at: now.toISOString(), last_status: 'robots_blocked' })
        .eq('id', row.id)
      continue
    }

    const delayMs = getCrawlDelayMs(robotsTxt, 'RitualBot', 1000)
    const prevFetch = lastOriginFetch.get(origin)
    if (prevFetch !== undefined) {
      const elapsed = Date.now() - prevFetch
      if (elapsed < delayMs) {
        await sleepFn(delayMs - elapsed)
      }
    }
    lastOriginFetch.set(origin, Date.now())

    checked += 1
    try {
      const headers: Record<string, string> = {
        'User-Agent': 'RitualBot/1.0 (+https://ritual.ar)',
      }
      if (row.etag) headers['If-None-Match'] = row.etag

      const res = await safeFetch(row.url, {
        headers,
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      })
      if (res.status === 304) {
        notModified += 1
        await supabase
          .from('artist_official_sources')
          .update({ last_checked_at: now.toISOString(), last_status: 'not_modified' })
          .eq('id', row.id)
        continue
      }

      if (!res.ok) {
        errors += 1
        await supabase
          .from('artist_official_sources')
          .update({
            last_checked_at: now.toISOString(),
            last_status: res.status === 429 ? 'rate_limited' : `http_${res.status}`,
          })
          .eq('id', row.id)
        continue
      }

      const html = await res.text()
      const etag = res.headers.get('etag') ?? row.etag
      const extracted = extractShowsFromHtml(html, row.url, row.source_type, artistName)

      if (extracted.length > 0) {
        const artistKey = normalizeDiscoveryKey(artistName)
        const { data: existingDiscovered } = await supabase
          .from('discovered_events')
          .select('artist_key, venue_key, event_day')
          .eq('artist_key', artistKey)

        const { data: existingLineups } = await supabase
          .from('lineups')
          .select('events(date, venues(name))')
          .eq('artist_id', row.artist_id)

        const existingRefs: ExistingEventRef[] = [
          ...((existingDiscovered ?? []) as Array<{
            artist_key: string
            venue_key: string
            event_day: string
          }>).map((d) => ({
            artistKey: d.artist_key,
            venueKey: d.venue_key,
            eventDay: d.event_day,
          })),
          ...((existingLineups ?? []) as unknown as Array<{
            events: { date: string; venues: { name: string } | null } | null
          }>)
            .filter((l) => l.events?.date)
            .map((l) => ({
              artistKey,
              venueKey: normalizeDiscoveryKey(l.events?.venues?.name),
              eventDay: String(l.events!.date).slice(0, 10),
            })),
        ]

        const deduped = dedupeDiscoveredShows(extracted, existingRefs)
        duplicates += deduped.duplicates

        for (const show of deduped.unique) {
          const { error: insErr } = await supabase.from('discovered_events').insert({
            artist_name: show.artistName,
            artist_id: row.artist_id,
            venue_name: show.venueName,
            city: show.city,
            starts_at: show.startsAt,
            event_day: show.eventDay,
            ticket_url: show.ticketUrl,
            source: show.source,
            source_url: show.sourceUrl,
            artist_key: normalizeDiscoveryKey(show.artistName),
            venue_key: normalizeDiscoveryKey(show.venueName),
            status: 'pending',
          })
          if (insErr) {
            errors += 1
          } else {
            inserted += 1
          }
        }
      }

      await supabase
        .from('artist_official_sources')
        .update({
          last_checked_at: now.toISOString(),
          last_status: 'ok',
          etag,
        })
        .eq('id', row.id)
    } catch (err) {
      errors += 1
      await supabase
        .from('artist_official_sources')
        .update({
          last_checked_at: now.toISOString(),
          last_status: isUnsafeUrlError(err) ? 'blocked_url' : 'error',
        })
        .eq('id', row.id)
    }
  }

  return {
    ok: errors === 0,
    details: { checked, skippedRobots, notModified, inserted, duplicates, errors },
  }
}

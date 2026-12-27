import { describe, it, expect, vi } from 'vitest'
import {
  parseRobotsTxt,
  isUrlAllowedByRobots,
  getCrawlDelayMs,
} from './robots'
import { extractShowsFromHtml } from './extract'
import { normalizeDiscoveryKey, dedupeDiscoveredShows } from './normalize'
import {
  createPinnedFetch,
  createPublicOnlyLookup,
  syncFollowedArtistSources,
  UnsafeUrlError,
} from './sync'

const ROBOTS_FIXTURE = `
User-agent: *
Disallow: /private/
Disallow: /admin
Crawl-delay: 2

User-agent: RitualBot
Allow: /tour
Disallow: /checkout/
Crawl-delay: 3
`

const WEBSITE_JSONLD_FIXTURE = `
<!doctype html>
<html lang="es">
<head>
  <title>WOS - Tour 2027</title>
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "MusicEvent",
    "name": "WOS en Estadio Obras",
    "startDate": "2027-05-15T21:00:00-03:00",
    "location": {
      "@type": "Place",
      "name": "Estadio Obras",
      "address": {
        "@type": "PostalAddress",
        "addressLocality": "Buenos Aires"
      }
    },
    "offers": {
      "@type": "Offer",
      "url": "https://www.allaccess.com.ar/event/wos-obras"
    }
  }
  </script>
</head>
<body>
  <h1>Próximas fechas</h1>
</body>
</html>
`

const LINKTREE_FIXTURE = `
<!doctype html>
<html>
<head><title>Dillom | Linktree</title></head>
<body>
  <main>
    <a href="https://open.spotify.com/artist/123">Escuchá mi último disco</a>
    <a href="https://www.ticketek.com.ar/dillom/movistar-arena">2027-06-20 · Movistar Arena, Buenos Aires — Entradas</a>
    <a href="https://www.passline.com/eventos/dillom-cordoba">2027-07-04 · Quality Espacio, Córdoba — Tickets</a>
  </main>
</body>
</html>
`

describe('robots.txt parser', () => {
  it('respects user-agent specific Disallow and Allow rules', () => {
    expect(isUrlAllowedByRobots(ROBOTS_FIXTURE, 'https://artist.com/tour/2027', 'RitualBot')).toBe(true)
    expect(isUrlAllowedByRobots(ROBOTS_FIXTURE, 'https://artist.com/checkout/cart', 'RitualBot')).toBe(false)
    expect(isUrlAllowedByRobots(ROBOTS_FIXTURE, 'https://artist.com/private/draft', 'OtherBot')).toBe(false)
  })

  it('extracts Crawl-delay in milliseconds', () => {
    expect(getCrawlDelayMs(ROBOTS_FIXTURE, 'RitualBot', 1000)).toBe(3000)
    expect(getCrawlDelayMs(ROBOTS_FIXTURE, 'OtherBot', 1000)).toBe(2000)
    expect(getCrawlDelayMs('', 'RitualBot', 1500)).toBe(1500)
  })

  it('parses rules cleanly', () => {
    const parsed = parseRobotsTxt(ROBOTS_FIXTURE, 'RitualBot')
    expect(parsed.disallow).toContain('/checkout/')
    expect(parsed.allow).toContain('/tour')
  })

  it('starts a new group on User-agent even without a blank line (RFC 9309) (#438)', () => {
    const compactRobots = [
      'User-agent: RitualBot',
      'Allow: /tour',
      'User-agent: BadBot',
      'Disallow: /',
    ].join('\n')

    expect(isUrlAllowedByRobots(compactRobots, 'https://artist.com/tour/2027', 'RitualBot')).toBe(true)
    expect(isUrlAllowedByRobots(compactRobots, 'https://artist.com/shows', 'RitualBot')).toBe(true)
    expect(isUrlAllowedByRobots(compactRobots, 'https://artist.com/tour/2027', 'BadBot')).toBe(false)
  })

  it('honors an explicit empty Disallow for RitualBot over wildcard Disallow: / (#438)', () => {
    const robots = [
      'User-agent: *',
      'Disallow: /',
      '',
      'User-agent: RitualBot',
      'Disallow:',
    ].join('\n')

    expect(isUrlAllowedByRobots(robots, 'https://artist.com/tour', 'RitualBot')).toBe(true)
    expect(isUrlAllowedByRobots(robots, 'https://artist.com/tour', 'OtherBot')).toBe(false)
  })
})

describe('extractShowsFromHtml', () => {
  it('extracts MusicEvent from JSON-LD on official website', () => {
    const shows = extractShowsFromHtml(
      WEBSITE_JSONLD_FIXTURE,
      'https://wos.com.ar/tour',
      'website',
      'WOS'
    )
    expect(shows).toHaveLength(1)
    expect(shows[0]).toMatchObject({
      artistName: 'WOS',
      eventDay: '2027-05-15',
      venueName: 'Estadio Obras',
      city: 'Buenos Aires',
      ticketUrl: 'https://www.allaccess.com.ar/event/wos-obras',
      source: 'official_website',
      sourceUrl: 'https://wos.com.ar/tour',
    })
  })

  it('extracts dated ticket links from Linktree fixture', () => {
    const shows = extractShowsFromHtml(
      LINKTREE_FIXTURE,
      'https://linktr.ee/dillom',
      'linktree',
      'Dillom'
    )
    expect(shows).toHaveLength(2)
    expect(shows[0]).toMatchObject({
      artistName: 'Dillom',
      eventDay: '2027-06-20',
      venueName: 'Movistar Arena',
      city: 'Buenos Aires',
      ticketUrl: 'https://www.ticketek.com.ar/dillom/movistar-arena',
      source: 'linktree',
      sourceUrl: 'https://linktr.ee/dillom',
    })
    expect(shows[1]).toMatchObject({
      eventDay: '2027-07-04',
      venueName: 'Quality Espacio',
      city: 'Córdoba',
      ticketUrl: 'https://www.passline.com/eventos/dillom-cordoba',
    })
  })

  it('rejects non-http(s) ticketUrl values in JSON-LD (#438)', () => {
    const html = `
      <script type="application/ld+json">
      {
        "@type": "MusicEvent",
        "startDate": "2027-08-01T21:00:00-03:00",
        "location": { "name": "Obras" },
        "offers": { "url": "javascript:alert(1)" }
      }
      </script>
    `
    const shows = extractShowsFromHtml(html, 'https://artist.com/tour', 'website', 'Band')
    expect(shows).toHaveLength(1)
    expect(shows[0].ticketUrl).toBeNull()
  })
})

describe('normalizeDiscoveryKey & dedupeDiscoveredShows', () => {
  it('normalizes accents and punctuation', () => {
    expect(normalizeDiscoveryKey('Córdoba, Argentina!')).toBe('cordoba argentina')
    expect(normalizeDiscoveryKey('  Estadio Obras  ')).toBe('estadio obras')
  })

  it('dedupes against existing events and within batch', () => {
    const shows = extractShowsFromHtml(
      LINKTREE_FIXTURE,
      'https://linktr.ee/dillom',
      'linktree',
      'Dillom'
    )
    const { unique, duplicates } = dedupeDiscoveredShows(shows, [
      {
        artistKey: 'dillom',
        venueKey: 'movistar arena',
        eventDay: '2027-06-20',
      },
    ])
    expect(duplicates).toBe(1)
    expect(unique).toHaveLength(1)
    expect(unique[0].eventDay).toBe('2027-07-04')
  })
})

describe('syncFollowedArtistSources hardening (#438)', () => {
  const publicLookup = async () => ['93.184.216.34']
  const wosSource = {
    id: 'src-1',
    artist_id: 'art-1',
    source_type: 'website',
    url: 'https://wos.com.ar/tour',
    last_checked_at: null,
    etag: null,
    artists: { id: 'art-1', name: 'WOS' },
  }

  function makeSyncSupabase(sources: unknown[], insertError: { message: string } | null = null) {
    const updates: Array<Record<string, unknown>> = []
    const client = {
      from: (table: string) => {
        if (table === 'wishlist') {
          return {
            select: () => ({
              limit: () => Promise.resolve({ data: [{ artist_id: 'art-1' }], error: null }),
            }),
          }
        }
        if (table === 'artist_official_sources') {
          return {
            select: () => ({
              in: () => ({
                or: () => ({
                  order: () => ({
                    limit: () => Promise.resolve({ data: sources, error: null }),
                  }),
                }),
              }),
            }),
            update: (payload: Record<string, unknown>) => {
              updates.push(payload)
              return { eq: () => Promise.resolve({ error: null }) }
            },
          }
        }
        if (table === 'discovered_events') {
          return {
            select: () => ({
              eq: () => Promise.resolve({ data: [], error: null }),
            }),
            insert: () => Promise.resolve({ error: insertError }),
          }
        }
        if (table === 'lineups') {
          return {
            select: () => ({
              eq: () => Promise.resolve({ data: [], error: null }),
            }),
          }
        }
        throw new Error(`Unexpected table ${table}`)
      },
    }
    return { client, updates }
  }

  it('blocks private/loopback/metadata source URLs without issuing any fetch (SSRF)', async () => {
    const fetchFn = vi.fn()
    const { client, updates } = makeSyncSupabase([
      {
        id: 'src-ssrf',
        artist_id: 'art-1',
        source_type: 'website',
        url: 'http://169.254.169.254/latest/meta-data/',
        last_checked_at: null,
        etag: null,
        artists: { id: 'art-1', name: 'WOS' },
      },
    ])

    const result = await syncFollowedArtistSources(client as never, {
      fetchFn: fetchFn as unknown as typeof fetch,
      sleepFn: async () => {},
    })

    expect(fetchFn).not.toHaveBeenCalled()
    expect(result.ok).toBe(false)
    expect(result.details.errors).toBe(1)
    expect(updates[0]).toMatchObject({ last_status: 'blocked_url' })
  })

  it('counts discovered_events insert errors instead of reporting ok: true', async () => {
    const fetchFn = vi.fn().mockImplementation((url: string) => {
      if (url.endsWith('/robots.txt')) {
        return Promise.resolve(new Response('', { status: 200 }))
      }
      return Promise.resolve(new Response(WEBSITE_JSONLD_FIXTURE, { status: 200 }))
    })
    const { client } = makeSyncSupabase(
      [
        {
          id: 'src-1',
          artist_id: 'art-1',
          source_type: 'website',
          url: 'https://wos.com.ar/tour',
          last_checked_at: null,
          etag: null,
          artists: { id: 'art-1', name: 'WOS' },
        },
      ],
      { message: 'db insert failed' }
    )

    const result = await syncFollowedArtistSources(client as never, {
      fetchFn: fetchFn as unknown as typeof fetch,
      sleepFn: async () => {},
      lookupFn: publicLookup,
    })

    expect(result.ok).toBe(false)
    expect(result.details.inserted).toBe(0)
    expect(result.details.errors).toBe(1)
  })

  it('does not follow a redirect to a private or metadata address (SSRF)', async () => {
    const fetchFn = vi.fn().mockImplementation((url: string) => {
      if (url.endsWith('/robots.txt')) return Promise.resolve(new Response('', { status: 200 }))
      if (url === 'https://wos.com.ar/tour') {
        return Promise.resolve(
          new Response(null, {
            status: 302,
            headers: { location: 'http://169.254.169.254/latest/meta-data/' },
          })
        )
      }
      return Promise.resolve(new Response('secret', { status: 200 }))
    })
    const { client, updates } = makeSyncSupabase([wosSource])

    const result = await syncFollowedArtistSources(client as never, {
      fetchFn: fetchFn as unknown as typeof fetch,
      sleepFn: async () => {},
      lookupFn: publicLookup,
    })

    const fetched = fetchFn.mock.calls.map((call) => call[0])
    expect(fetched).not.toContain('http://169.254.169.254/latest/meta-data/')
    expect(result.ok).toBe(false)
    expect(result.details.errors).toBe(1)
    expect(updates.at(-1)).toMatchObject({ last_status: 'blocked_url' })
  })

  it('blocks a public hostname that resolves to a private address (SSRF)', async () => {
    const fetchFn = vi.fn().mockResolvedValue(new Response('', { status: 200 }))
    const { client, updates } = makeSyncSupabase([wosSource])

    const result = await syncFollowedArtistSources(client as never, {
      fetchFn: fetchFn as unknown as typeof fetch,
      sleepFn: async () => {},
      lookupFn: async () => ['10.0.0.5'],
    })

    expect(fetchFn).not.toHaveBeenCalled()
    expect(result.ok).toBe(false)
    expect(result.details.errors).toBe(1)
    expect(updates.at(-1)).toMatchObject({ last_status: 'blocked_url' })
  })
})

describe('connection-time DNS pinning (DNS rebinding)', () => {
  type LookupResult = { err: Error | null; address: unknown; family?: number }
  function runLookup(lookupFn: (h: string) => Promise<string[]>, all: boolean) {
    const lookup = createPublicOnlyLookup(lookupFn)
    return new Promise<LookupResult>((resolve) => {
      lookup('shows.example', { all }, (err, address, family) => resolve({ err, address, family }))
    })
  }

  it('refuses the connection when the host resolves to a private address', async () => {
    const result = await runLookup(async () => ['93.184.216.34', '10.0.0.5'], false)
    expect(result.err).toBeInstanceOf(UnsafeUrlError)
  })

  it('connects to the validated public address, in both lookup forms', async () => {
    const one = await runLookup(async () => ['93.184.216.34'], false)
    expect(one).toEqual({ err: null, address: '93.184.216.34', family: 4 })

    const all = await runLookup(async () => ['93.184.216.34', '2606:2800:220:1::'], true)
    expect(all.err).toBeNull()
    expect(all.address).toEqual([
      { address: '93.184.216.34', family: 4 },
      { address: '2606:2800:220:1::', family: 6 },
    ])
  })

  it('blocks a real fetch whose host resolves to loopback at connect time', async () => {
    const { createServer } = await import('node:http')
    const server = createServer((_req, res) => res.end('internal'))
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const { port } = server.address() as { port: number }
    const pinnedFetch = createPinnedFetch(async () => ['127.0.0.1'])
    try {
      await expect(pinnedFetch(`http://shows.example:${port}/`)).rejects.toThrow()
    } finally {
      server.close()
    }
  })
})

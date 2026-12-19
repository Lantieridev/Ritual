import { describe, it, expect } from 'vitest'
import {
  parseRobotsTxt,
  isUrlAllowedByRobots,
  getCrawlDelayMs,
} from './robots'
import { extractShowsFromHtml } from './extract'
import { normalizeDiscoveryKey, dedupeDiscoveredShows } from './normalize'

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

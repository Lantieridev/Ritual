import { describe, it, expect } from 'vitest'
import { buildDemoData, getDemoArtwork, getDemoFeaturedEvents, getDemoStats, getDemoSuggestionCandidates, getDemoExpenseSummary } from '@/src/domains/demo/data'

const NOW = new Date('2026-12-07T15:00:00Z')

describe('demo data is rich enough to look alive without external APIs', () => {
  const data = buildDemoData(NOW)

  it('has several upcoming festivals in different cities', () => {
    const upcoming = data.festivals.filter((f) => f.start_date > '2026-12-07')
    expect(upcoming.length).toBeGreaterThanOrEqual(4)
    expect(new Set(upcoming.map((f) => f.city)).size).toBeGreaterThanOrEqual(4)
  })

  it('every festival day points at a real demo event', () => {
    const ids = new Set([...data.events, ...data.catalogEvents].map((e) => e.id))
    for (const festival of data.festivals) {
      for (const day of festival.festival_events ?? []) expect(ids.has(day.events.id)).toBe(true)
    }
  })

  it('keeps catalog events out of the visitor archive but offers them as suggestions', () => {
    expect(data.catalogEvents.length).toBeGreaterThanOrEqual(8)
    expect(data.catalogEvents.every((e) => e.attendance.length === 0)).toBe(true)
    const mine = new Set(data.events.map((e) => e.id))
    const fresh = getDemoSuggestionCandidates(NOW).filter((c) => !mine.has(c.id))
    expect(fresh.length).toBeGreaterThanOrEqual(8)
  })

  it('has a deep archive: many past shows, most of them rated, expenses and stats', () => {
    const went = data.events.filter((e) => e.attendance[0]?.status === 'went')
    expect(went.length).toBeGreaterThanOrEqual(30)
    expect(new Set(went.map((e) => e.date.slice(0, 4))).size).toBeGreaterThanOrEqual(4)
    expect(went.filter((e) => e.attendance[0]?.rating != null).length).toBeGreaterThanOrEqual(25)
    expect(getDemoExpenseSummary(NOW).count).toBeGreaterThanOrEqual(30)
    expect(getDemoStats(NOW).uniqueArtists).toBeGreaterThanOrEqual(12)
  })

  it('gives every sample artist a local or static picture, never an API lookup', () => {
    for (const artist of data.artists) {
      expect(artist.image_url).toBeTruthy()
      expect(getDemoArtwork(artist.name)).toBeTruthy()
    }
  })

  it('assigns unique attendance ids', () => {
    const ids = data.events.flatMap((e) => e.attendance.map((a) => a.id))
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('keeps sample content clearly fake', () => {
    expect(data.festivals.filter((f) => f.start_date > '2026-12-07').every((f) => /muestra/.test(f.notes ?? ''))).toBe(true)
    expect(data.events.filter((e) => e.attendance[0]?.review).every((e) => /muestra/.test(e.attendance[0]!.review!))).toBe(true)
  })
})

describe('demo data consistency', () => {
  const now = new Date('2026-12-08T12:00:00Z')

  it('has shows in at least two countries so the Trotamundos achievement agrees with the stats', () => {
    expect(getDemoStats(now).uniqueCountries.length).toBeGreaterThanOrEqual(2)
  })

  it('gives attended events static photos and upcoming ones none', async () => {
    const { getDemoPhotos } = await import('@/src/domains/demo/data')
    const photos = getDemoPhotos('demo-event-1', now)
    expect(photos.length).toBeGreaterThan(0)
    expect(photos.every((p) => p.url.startsWith('/demo/demo-photo-'))).toBe(true)
    expect(getDemoPhotos('demo-event-6', now)).toEqual([])
  })

  it('gives every sample artist a local or static image', () => {
    const names = buildDemoData(now).artists.map((a) => a.name)
    for (const name of names) expect(getDemoArtwork(name)).toBeTruthy()
  })
})

describe('demo stats agree with each other', () => {
  const now = new Date('2026-12-08T12:00:00Z')

  it('showsByYear counts attended shows only and adds up to showsAttended', () => {
    const stats = getDemoStats(now)
    const total = Object.values(stats.showsByYear).reduce((a, b) => a + b, 0)
    expect(total).toBe(stats.showsAttended)
    expect(stats.showsByYear['2027']).toBeUndefined()
  })

  it('every sample venue has an attended show, so Sedes and Numeros count the same venues', () => {
    const data = buildDemoData(now)
    const stats = getDemoStats(now)
    const venues = new Set(data.events.map((e) => e.venue_id))
    const catalogVenues = new Set(data.venues.map((v) => v.id))
    expect(stats.uniqueVenues).toBe(catalogVenues.size)
    expect(venues.size).toBeGreaterThanOrEqual(stats.uniqueVenues)
  })

  it('leaves roughly 70% of attended shows rated, not all of them', () => {
    const stats = getDemoStats(now)
    const ratio = stats.totalRated / stats.showsAttended
    expect(ratio).toBeGreaterThan(0.6)
    expect(ratio).toBeLessThan(0.8)
  })
})

describe('demo artists have their own local image', () => {
  it('gives each sample artist a different fallback file that exists in public/demo', async () => {
    const { existsSync } = await import('node:fs')
    const { demoFallbackArtwork } = await import('@/src/domains/demo/photos')
    const files = buildDemoData(new Date('2026-12-08T12:00:00Z')).artists
      .filter((a) => !a.image_url)
      .map((a) => demoFallbackArtwork(a.id))
    expect(new Set(files).size).toBe(files.length)
    for (const file of files) expect(existsSync(`public${file}`)).toBe(true)
  })
})

describe('demo archive does not look synthetic', () => {
  it('has artists seen only once, so "repetidos" is not 100%', () => {
    const counts = new Map<string, number>()
    for (const e of buildDemoData(new Date('2026-12-08T12:00:00Z')).events) {
      if (e.attendance[0]?.status !== 'went') continue
      for (const l of e.lineups ?? []) counts.set(l.artists.id, (counts.get(l.artists.id) ?? 0) + 1)
    }
    const once = [...counts.values()].filter((n) => n === 1).length
    expect(once).toBeGreaterThanOrEqual(2)
    expect(counts.size - once).toBeGreaterThanOrEqual(8)
  })
})

describe('demo festivals stay coherent', () => {
  const data = buildDemoData(NOW)

  it('edition always equals the year the festival starts', () => {
    for (const f of data.festivals) expect(f.edition).toBe(f.start_date.slice(0, 4))
  })

  it('uses a single zone name for general-admission floors', () => {
    const zones = new Set([...data.attendance.values()].map((a) => a.zone))
    expect(zones.has('Campo General')).toBe(false)
  })
})

describe('demo featured hero', () => {
  it('opens with the two Funda La Plata nights in order', () => {
    const featured = getDemoFeaturedEvents(NOW)
    expect(featured.map((e) => e.id)).toEqual(['demo-event-6', 'demo-event-34'])
  })

  it('gives the demo Funda artist the approved photo and attribution', () => {
    const data = buildDemoData(NOW)
    const funda = data.artists.find((a) => a.id === 'demo-artist-18')
    expect(funda?.image_url).toBe(
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/20/Indio_Solari_2011.jpg/3840px-Indio_Solari_2011.jpg',
    )
    expect(funda?.image_credit).toBe('Edgardo Andrés Kevorkian')
    expect(funda?.image_license).toBe('CC BY-SA 2.0')
    expect(funda?.image_source_url).toBe('https://commons.wikimedia.org/wiki/File:Indio_Solari_2011.jpg')
    expect(getDemoArtwork('Los Fundamentalistas del Aire Acondicionado')).toBe(funda?.image_url)
  })
})

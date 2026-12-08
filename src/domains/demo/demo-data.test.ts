import { describe, it, expect } from 'vitest'
import { buildDemoData, getDemoArtwork, getDemoStats, getDemoSuggestionCandidates, getDemoExpenseSummary } from '@/src/domains/demo/data'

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

  it('has a deep archive: many rated past shows, expenses and stats', () => {
    const went = data.events.filter((e) => e.attendance[0]?.status === 'went')
    expect(went.length).toBeGreaterThanOrEqual(30)
    expect(new Set(went.map((e) => e.date.slice(0, 4))).size).toBeGreaterThanOrEqual(4)
    expect(went.every((e) => e.attendance[0]?.rating != null)).toBe(true)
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

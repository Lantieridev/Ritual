import { describe, it, expect } from 'vitest'
import { buildYearBars, describeScope, wrappedYearFor, joinList } from '@/src/domains/stats/numbers-view'

describe('buildYearBars', () => {
    it('orders years ascending and merges attended with upcoming counts', () => {
        const bars = buildYearBars({ '2025': 13, '2023': 9, '2026': 11 }, { '2026': 2 })
        expect(bars.map((b) => [b.year, b.attended, b.upcoming])).toEqual([
            ['2023', 9, 0],
            ['2025', 13, 0],
            ['2026', 11, 2],
        ])
    })

    it('adds a year that only has upcoming shows (attended 0)', () => {
        const bars = buildYearBars({ '2026': 3 }, { '2027': 2 })
        expect(bars.map((b) => [b.year, b.attended, b.upcoming])).toEqual([
            ['2026', 3, 0],
            ['2027', 0, 2],
        ])
    })

    it('marks one record year by attended shows only, never an upcoming-only year', () => {
        const bars = buildYearBars({ '2025': 13, '2026': 11 }, { '2026': 5, '2027': 20 })
        expect(bars.filter((b) => b.isRecord).map((b) => b.year)).toEqual(['2025'])
    })

    it('does not crown a record when every year ties at zero or there is a single year of upcoming only', () => {
        expect(buildYearBars({}, { '2027': 2 }).some((b) => b.isRecord)).toBe(false)
        expect(buildYearBars({}, {})).toEqual([])
    })

    it('on a tie, the most recent year takes the record', () => {
        const bars = buildYearBars({ '2024': 5, '2025': 5 }, {})
        expect(bars.find((b) => b.isRecord)?.year).toBe('2025')
    })

    it('scales heights against the tallest total (attended + upcoming)', () => {
        const bars = buildYearBars({ '2025': 10, '2026': 5 }, { '2026': 5 })
        expect(bars.map((b) => b.totalPct)).toEqual([100, 100])
        expect(bars[1].attendedPct).toBe(50)
    })
})

describe('describeScope', () => {
    it('spans from the first attended year to the last, inclusive', () => {
        const s = describeScope({
            showsByYear: { '2023': 9, '2026': 11 },
            uniqueArtists: 17, uniqueVenues: 12, uniqueCities: ['a', 'b', 'c', 'd', 'e'], uniqueCountries: ['x', 'y', 'z'],
        })
        expect(s.years).toBe(4)
        expect(s.parts).toEqual([
            { count: 17, label: 'artistas' },
            { count: 12, label: 'sedes' },
            { count: 5, label: 'ciudades' },
            { count: 3, label: 'países' },
        ])
    })

    it('uses singular nouns and drops a part that is zero (no country data)', () => {
        const s = describeScope({
            showsByYear: { '2026': 1 },
            uniqueArtists: 1, uniqueVenues: 1, uniqueCities: ['a'], uniqueCountries: [],
        })
        expect(s.years).toBe(1)
        expect(s.parts).toEqual([
            { count: 1, label: 'artista' },
            { count: 1, label: 'sede' },
            { count: 1, label: 'ciudad' },
        ])
    })
})

describe('joinList', () => {
    it('joins with commas and a final "y"', () => {
        expect(joinList(['a'])).toBe('a')
        expect(joinList(['a', 'b'])).toBe('a y b')
        expect(joinList(['a', 'b', 'c'])).toBe('a, b y c')
    })
})

describe('wrappedYearFor', () => {
    const now = new Date('2026-12-08T12:00:00Z')
    it('is the current year when it has attended shows', () => {
        expect(wrappedYearFor({ '2025': 3, '2026': 1 }, now)).toBe(2026)
    })
    it('falls back to the latest past year with shows', () => {
        expect(wrappedYearFor({ '2024': 3, '2025': 1 }, now)).toBe(2025)
    })
    it('ignores future years and falls back to the current year without data', () => {
        expect(wrappedYearFor({ '2027': 1 }, now)).toBe(2026)
        expect(wrappedYearFor({}, now)).toBe(2026)
    })
})

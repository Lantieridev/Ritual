import { describe, expect, it } from 'vitest'
import { carteleraChipHref, getDateWindowBounds, parseDateWindow } from './dateWindow'

describe('parseDateWindow', () => {
    it('defaults to upcoming when undefined or unknown', () => {
        expect(parseDateWindow(undefined)).toBe('upcoming')
        expect(parseDateWindow('')).toBe('upcoming')
        expect(parseDateWindow('invalid')).toBe('upcoming')
    })

    it('parses valid date windows', () => {
        expect(parseDateWindow('upcoming')).toBe('upcoming')
        expect(parseDateWindow('month')).toBe('month')
        expect(parseDateWindow('past')).toBe('past')
    })
})

describe('getDateWindowBounds', () => {
    const now = new Date('2026-05-15T12:00:00.000Z')

    it('returns gte now and ascending for upcoming', () => {
        expect(getDateWindowBounds('upcoming', now)).toEqual({
            gte: '2026-05-15T12:00:00.000Z',
            ascending: true,
        })
    })

    it('returns gte now, lte end of month, and ascending for month', () => {
        expect(getDateWindowBounds('month', now)).toEqual({
            gte: '2026-05-15T12:00:00.000Z',
            lte: '2026-05-31T23:59:59.999Z',
            ascending: true,
        })
    })

    it('returns lt now and descending for past', () => {
        expect(getDateWindowBounds('past', now)).toEqual({
            lt: '2026-05-15T12:00:00.000Z',
            ascending: false,
        })
    })
})

describe('carteleraChipHref', () => {
    it('builds href for window chip preserving artist and location', () => {
        const href = carteleraChipHref(
            { artist: 'Los Piojos', location: 'Buenos Aires' },
            { window: 'month' }
        )
        expect(href).toBe('/buscar?artist=Los+Piojos&location=Buenos+Aires&source=future&window=month&tab=cartelera')
    })

    it('sets source=past when window is past', () => {
        const href = carteleraChipHref({ artist: 'Soda' }, { window: 'past' })
        expect(href).toBe('/buscar?artist=Soda&source=past&window=past&tab=cartelera')
    })

    it('toggles location off when city is cleared', () => {
        const href = carteleraChipHref(
            { artist: 'Soda', location: 'Córdoba', window: 'upcoming' },
            { location: undefined }
        )
        expect(href).toBe('/buscar?artist=Soda&source=future&window=upcoming&tab=cartelera')
    })
})

import { describe, it, expect } from 'vitest'
import { deriveFestivalStatus } from './derived-status'

describe('deriveFestivalStatus', () => {
    it('returns null when there are no days and no fallback status', () => {
        expect(deriveFestivalStatus([])).toBeNull()
    })

    it('uses fallback status only when there are no days', () => {
        expect(deriveFestivalStatus([], 'interested')).toBe('Te interesa')
        expect(deriveFestivalStatus([], 'going')).toBe('Vas')
        expect(deriveFestivalStatus([], 'went')).toBe('Fuiste')
        expect(deriveFestivalStatus([{ status: null }], 'going')).toBeNull()
    })

    it('returns "Te interesa" when at least one day is interested and none are going/went', () => {
        expect(
            deriveFestivalStatus([
                { status: 'interested' },
                { status: null },
                { status: null },
            ])
        ).toBe('Te interesa')
    })

    it('returns "Vas X de Y días" when some days are going', () => {
        expect(
            deriveFestivalStatus([
                { status: 'going' },
                { status: 'going' },
                { status: 'interested' },
            ])
        ).toBe('Vas 2 de 3 días')
    })

    it('returns "Fuiste a los Y días" when all days are went', () => {
        expect(
            deriveFestivalStatus([
                { status: 'went' },
                { status: 'went' },
                { status: 'went' },
            ])
        ).toBe('Fuiste a los 3 días')
    })

    it('returns "Fuiste X de Y días" when some days are went and others missed', () => {
        expect(
            deriveFestivalStatus([
                { status: 'went' },
                { status: 'missed' },
                { status: 'went' },
            ])
        ).toBe('Fuiste 2 de 3 días')
    })

    it('returns "No fuiste" when all days are missed', () => {
        expect(
            deriveFestivalStatus([
                { status: 'missed' },
                { status: 'missed' },
            ])
        ).toBe('No fuiste')
    })
})

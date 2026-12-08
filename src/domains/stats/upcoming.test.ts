import { describe, it, expect } from 'vitest'
import { summarizeUpcoming } from '@/src/domains/stats/upcoming'

const now = new Date('2026-12-08T12:00:00-03:00')

const ev = (id: string, date: string, status: string, name = id) => ({
    id,
    name,
    date,
    status,
    venueName: 'Niceto',
    venueCity: 'CABA',
})

describe('summarizeUpcoming', () => {
    it('counts only going shows that have not happened, by year; never attended ones', () => {
        const r = summarizeUpcoming(
            [
                ev('past', '2026-03-01', 'going'),
                ev('a', '2026-12-20', 'going'),
                ev('b', '2027-01-10', 'going'),
                ev('c', '2027-02-10', 'going'),
                ev('interested', '2026-12-30', 'interested'),
                ev('went', '2026-12-30', 'went'),
            ],
            now
        )
        expect(r.upcomingByYear).toEqual({ '2026': 1, '2027': 2 })
    })

    it('picks the earliest upcoming going show as nextShow', () => {
        const r = summarizeUpcoming(
            [ev('late', '2027-01-10', 'going'), ev('soon', '2026-12-20', 'going', 'Los Espíritus')],
            now
        )
        expect(r.nextShow).toEqual({
            id: 'soon',
            name: 'Los Espíritus',
            date: '2026-12-20',
            venueName: 'Niceto',
            venueCity: 'CABA',
        })
    })

    it('does not use an interested show as the next show', () => {
        const r = summarizeUpcoming([ev('i', '2026-12-12', 'interested')], now)
        expect(r.nextShow).toBeNull()
    })

    it('treats a show today as upcoming', () => {
        const r = summarizeUpcoming([ev('today', '2026-12-08', 'going')], now)
        expect(r.nextShow?.id).toBe('today')
        expect(r.upcomingByYear).toEqual({ '2026': 1 })
    })

    it('is empty without upcoming shows', () => {
        expect(summarizeUpcoming([], now)).toEqual({ upcomingByYear: {}, nextShow: null })
    })
})

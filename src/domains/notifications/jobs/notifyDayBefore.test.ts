import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { CronSupabaseClient } from '@/src/core/lib/cron'

const notify = vi.fn()
vi.mock('../notify', () => ({ notify: (...args: unknown[]) => notify(...args) }))

import { argentinaTomorrow, formatDayBeforeReminderCopy, notifyDayBefore } from './notifyDayBefore'

function query(result: { data: unknown; error: unknown }) {
    const chain: Record<string, unknown> = {}
    let page: [number, number] | null = null
    for (const m of ['select', 'gte', 'lt', 'in', 'eq', 'order']) chain[m] = () => chain
    chain.range = (from: number, to: number) => ((page = [from, to]), chain)
    chain.then = (resolve: (v: unknown) => unknown) => {
        const rows = Array.isArray(result.data) ? result.data.slice(page?.[0] ?? 0, page ? page[1] + 1 : 1000) : result.data
        return Promise.resolve({ ...result, data: rows }).then(resolve)
    }
    return chain
}

function makeSupabase(tables: Record<string, { data: unknown; error: unknown }>) {
    return { from: (t: string) => query(tables[t]) } as unknown as CronSupabaseClient
}

describe('argentinaTomorrow', () => {
    it('is the next Argentine calendar day, expressed in UTC', () => {
        // 2026-09-19 15:00 UTC is 2026-09-19 12:00 in Buenos Aires -> tomorrow is the 20th.
        expect(argentinaTomorrow(new Date('2026-09-19T15:00:00Z'))).toEqual({
            date: '2026-09-20',
            startIso: '2026-09-20T03:00:00.000Z',
            endIso: '2026-09-21T03:00:00.000Z',
        })
    })

    it('uses the Argentine date, not the UTC one, near midnight', () => {
        // 2026-09-19 02:00 UTC is still 2026-09-18 23:00 in Buenos Aires -> tomorrow is the 19th.
        expect(argentinaTomorrow(new Date('2026-09-19T02:00:00Z')).date).toBe('2026-09-19')
    })
})

describe('formatDayBeforeReminderCopy', () => {
    it('formats es-AR copy with venue, time, and setlist prompt', () => {
        const copy = formatDayBeforeReminderCopy('es-AR', {
            eventName: 'Divididos',
            venueName: 'Estadio Obras',
            time: '21:00',
        })
        expect(copy.title).toContain('Divididos')
        expect(copy.body).toContain('Estadio Obras')
        expect(copy.body).toContain('21:00')
        expect(copy.body.toLowerCase()).toContain('setlist')
    })

    it('formats en copy without time when time is null', () => {
        const copy = formatDayBeforeReminderCopy('en', {
            eventName: 'Divididos',
            venueName: 'Estadio Obras',
            time: null,
        })
        expect(copy.title).toContain('Divididos')
        expect(copy.body).toContain('Estadio Obras')
        expect(copy.body).not.toContain('null')
        expect(copy.body.toLowerCase()).toContain('setlist')
    })
})

describe('notifyDayBefore', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        vi.spyOn(console, 'error').mockImplementation(() => {})
        notify.mockResolvedValue({ outcome: 'created', id: 'n1' })
    })

    const now = new Date('2026-09-19T15:00:00Z')

    it('sends one day-before reminder for each going user with venue, time, and setlist link payload', async () => {
        const supabase = makeSupabase({
            events: {
                data: [
                    {
                        id: 'e1',
                        name: 'Divididos',
                        date: '2026-09-21T00:00:00.000Z', // 21:00 ART on 2026-09-20
                        time_known: true,
                        venues: { name: 'Estadio Obras' },
                    },
                ],
                error: null,
            },
            attendance: {
                data: [{ user_id: 'u1', event_id: 'e1' }],
                error: null,
            },
        })

        const result = await notifyDayBefore(supabase, { now })

        expect(notify).toHaveBeenCalledTimes(1)
        expect(notify).toHaveBeenCalledWith(
            supabase,
            expect.objectContaining({
                userId: 'u1',
                type: 'day_before_reminder',
                dedupeKey: 'day_before:e1',
                payload: expect.objectContaining({
                    eventId: 'e1',
                    venueName: 'Estadio Obras',
                    time: '21:00',
                    setlistPath: '/events/e1',
                }),
            })
        )
        expect(result).toEqual({
            ok: true,
            details: { events: 1, candidates: 1, created: 1, duplicates: 0, suppressed: 0, failed: 0 },
        })
    })

    it('counts suppressed notifications when user preferences disable the reminder', async () => {
        notify.mockResolvedValueOnce({ outcome: 'suppressed' })
        const supabase = makeSupabase({
            events: {
                data: [{ id: 'e1', name: 'Show', date: '2026-09-20T03:00:00.000Z', time_known: false, venues: null }],
                error: null,
            },
            attendance: {
                data: [{ user_id: 'u1', event_id: 'e1' }],
                error: null,
            },
        })

        const result = await notifyDayBefore(supabase, { now })

        expect(result).toEqual({
            ok: true,
            details: { events: 1, candidates: 1, created: 0, duplicates: 0, suppressed: 1, failed: 0 },
        })
    })

    it('returns ok: true with zero counts when there are no shows tomorrow', async () => {
        const supabase = makeSupabase({
            events: { data: [], error: null },
        })

        const result = await notifyDayBefore(supabase, { now })

        expect(notify).not.toHaveBeenCalled()
        expect(result).toEqual({
            ok: true,
            details: { events: 0, candidates: 0, created: 0, duplicates: 0, suppressed: 0, failed: 0 },
        })
    })
})

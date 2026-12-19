import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/src/core/lib/cron', () => ({
    RUN_BUDGET_MS: 250000,
}))

const mockNotify = vi.fn()
vi.mock('../notify', () => ({
    notify: (...args: unknown[]) => mockNotify(...args),
}))

import { notifyWeeklyDigest, argentinaWeekWindow } from './notifyWeeklyDigest'
import type { CronSupabaseClient } from '@/src/core/lib/cron'

function createMockSupabase(tables: Record<string, unknown[]>) {
    return {
        from: (table: string) => {
            const rows = tables[table] ?? []
            const chain = {
                select: () => chain,
                eq: () => chain,
                in: () => chain,
                gte: () => chain,
                lt: () => chain,
                order: () => chain,
                range: (from: number, to: number) =>
                    Promise.resolve({ data: rows.slice(from, to + 1), error: null }),
                then: (resolve: (val: { data: unknown[]; error: null }) => void) =>
                    resolve({ data: rows, error: null }),
            }
            return chain
        },
    } as unknown as CronSupabaseClient
}

describe('argentinaWeekWindow', () => {
    it('computes a 7-day window starting from today in Argentina (UTC-3)', () => {
        // 2027-01-04 16:00:00Z = 2027-01-04 13:00:00 ART (Monday)
        const now = new Date('2027-01-04T16:00:00.000Z')
        const win = argentinaWeekWindow(now)
        expect(win.weekKey).toBe('2027-01-04')
        expect(win.startIso).toBe('2027-01-04T03:00:00.000Z')
        expect(win.endIso).toBe('2027-01-11T03:00:00.000Z')
    })
})

describe('notifyWeeklyDigest', () => {
    beforeEach(() => {
        mockNotify.mockReset()
        mockNotify.mockResolvedValue({ outcome: 'created', id: 'notif-1' })
    })

    it('returns ok with zero counts when there are no upcoming events', async () => {
        const supabase = createMockSupabase({ events: [] })
        const result = await notifyWeeklyDigest(supabase, {
            now: new Date('2027-01-04T16:00:00.000Z'),
        })
        expect(result.ok).toBe(true)
        expect(result.details.events).toBe(0)
        expect(result.details.created).toBe(0)
        expect(mockNotify).not.toHaveBeenCalled()
    })

    it('notifies users who follow or have seen artists with upcoming shows', async () => {
        const supabase = createMockSupabase({
            events: [
                { id: 'ev-1', name: 'La Renga en River', date: '2027-01-06T23:00:00.000Z', status: 'verified' },
                { id: 'ev-2', name: 'Divididos en Obras', date: '2027-01-08T23:00:00.000Z', status: 'verified' },
            ],
            lineups: [
                { event_id: 'ev-1', artist_id: 'art-1', artists: { id: 'art-1', name: 'La Renga' } },
                { event_id: 'ev-2', artist_id: 'art-2', artists: { id: 'art-2', name: 'Divididos' } },
                { event_id: 'ev-past', artist_id: 'art-2', artists: { id: 'art-2', name: 'Divididos' } },
            ],
            wishlist: [
                { user_id: 'user-1', artist_id: 'art-1' },
            ],
            attendance: [
                { user_id: 'user-1', event_id: 'ev-past', status: 'went' },
                { user_id: 'user-2', event_id: 'ev-past', status: 'interested' },
            ],
        })

        const result = await notifyWeeklyDigest(supabase, {
            now: new Date('2027-01-04T16:00:00.000Z'),
        })

        expect(result.ok).toBe(true)
        expect(result.details.events).toBe(2)
        expect(result.details.candidates).toBe(1)
        expect(result.details.created).toBe(1)

        expect(mockNotify).toHaveBeenCalledTimes(1)
        const call = mockNotify.mock.calls[0][1]
        expect(call.userId).toBe('user-1')
        expect(call.type).toBe('weekly_upcoming_digest')
        expect(call.dedupeKey).toBe('weekly_digest:2027-01-04')
        expect(call.body).toContain('La Renga en River')
        expect(call.body).toContain('Divididos en Obras')
        expect(call.payload.weekStart).toBe('2027-01-04')
        expect(call.payload.events).toHaveLength(2)
    })

    it('tracks duplicate and suppressed outcomes from notify', async () => {
        mockNotify
            .mockResolvedValueOnce({ outcome: 'duplicate' })
            .mockResolvedValueOnce({ outcome: 'suppressed' })

        const supabase = createMockSupabase({
            events: [
                { id: 'ev-1', name: 'Show 1', date: '2027-01-06T23:00:00.000Z', status: 'verified' },
            ],
            lineups: [
                { event_id: 'ev-1', artist_id: 'art-1', artists: { id: 'art-1', name: 'Artist 1' } },
            ],
            wishlist: [
                { user_id: 'user-1', artist_id: 'art-1' },
                { user_id: 'user-2', artist_id: 'art-1' },
            ],
            attendance: [],
        })

        const result = await notifyWeeklyDigest(supabase, {
            now: new Date('2027-01-04T16:00:00.000Z'),
        })

        expect(result.ok).toBe(true)
        expect(result.details.candidates).toBe(2)
        expect(result.details.duplicates).toBe(1)
        expect(result.details.suppressed).toBe(1)
        expect(result.details.created).toBe(0)
    })
})

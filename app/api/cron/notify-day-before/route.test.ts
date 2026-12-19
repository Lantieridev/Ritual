import { describe, it, expect, vi, beforeEach } from 'vitest'

const authorizeCron = vi.fn()
const createCronSupabase = vi.fn()
const recordCronRun = vi.fn()
const notifyDayBefore = vi.fn()

vi.mock('@/src/core/lib/cron', () => ({
    authorizeCron: (...args: unknown[]) => authorizeCron(...args),
    createCronSupabase: () => createCronSupabase(),
    recordCronRun: (...args: unknown[]) => recordCronRun(...args),
}))
vi.mock('@/src/domains/notifications/jobs/notifyDayBefore', () => ({
    notifyDayBefore: (...args: unknown[]) => notifyDayBefore(...args),
}))

import { GET } from './route'

describe('GET /api/cron/notify-day-before', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('returns the auth response when unauthorized', async () => {
        authorizeCron.mockReturnValue({ ok: false, response: new Response('Unauthorized', { status: 401 }) })
        const res = await GET(new Request('http://localhost/api/cron/notify-day-before'))
        expect(res.status).toBe(401)
        expect(notifyDayBefore).not.toHaveBeenCalled()
    })

    it('runs notifyDayBefore and records the cron run', async () => {
        authorizeCron.mockReturnValue({ ok: true })
        createCronSupabase.mockReturnValue({ from: vi.fn() })
        notifyDayBefore.mockResolvedValue({
            ok: true,
            details: { events: 2, candidates: 3, created: 3, duplicates: 0, suppressed: 0, failed: 0 },
        })

        const res = await GET(new Request('http://localhost/api/cron/notify-day-before'))
        expect(res.status).toBe(200)
        expect(await res.json()).toEqual({
            success: true,
            events: 2,
            candidates: 3,
            created: 3,
            duplicates: 0,
            suppressed: 0,
            failed: 0,
        })
        expect(recordCronRun).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({ job: 'notify-day-before', ok: true })
        )
    })
})

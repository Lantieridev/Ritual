import { describe, it, expect, vi, beforeEach } from 'vitest'

const insert = vi.fn()
const rpc = vi.fn()
vi.mock('@supabase/supabase-js', () => ({
    createClient: () => ({ from: (t: string) => (t === 'cron_runs' ? { insert } : {}), rpc }),
}))

const seedDemoUser = vi.fn()
vi.mock('@/src/domains/demo/seed', () => ({ seedDemoUser: (...args: unknown[]) => seedDemoUser(...args) }))

import { GET } from './route'

function req(secret = 'test-secret') {
    return new Request('http://localhost/api/cron/reset-demo-user', { headers: { authorization: `Bearer ${secret}` } })
}

describe('GET /api/cron/reset-demo-user', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        insert.mockResolvedValue({ error: null })
        rpc.mockImplementation(async (fn: string) => (fn === 'try_cron_lock' ? { data: true, error: null } : { data: null, error: null }))
        seedDemoUser.mockResolvedValue({ userId: 'u', counts: { events: 3 } })
        vi.stubEnv('CRON_SECRET', 'test-secret')
        vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co')
        vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'service-key')
        vi.stubEnv('DEMO_USER_EMAIL', 'demo@example.test')
        vi.stubEnv('DEMO_USER_PASSWORD', 'pw-for-test')
    })

    it('rejects a wrong bearer secret and never seeds', async () => {
        expect((await GET(req('wrong'))).status).toBe(401)
        expect(seedDemoUser).not.toHaveBeenCalled()
    })

    it('fails closed when CRON_SECRET is missing', async () => {
        vi.stubEnv('CRON_SECRET', '')
        expect((await GET(req())).status).toBe(503)
    })

    it('skips quietly when the demo account is not configured', async () => {
        vi.stubEnv('DEMO_USER_PASSWORD', '')
        const res = await GET(req())
        expect(res.status).toBe(200)
        expect(await res.json()).toMatchObject({ skipped: expect.any(String) })
        expect(seedDemoUser).not.toHaveBeenCalled()
    })

    it('re-seeds and records the run', async () => {
        const res = await GET(req())
        expect(res.status).toBe(200)
        expect(seedDemoUser).toHaveBeenCalledTimes(1)
        expect(insert).toHaveBeenCalledWith(expect.objectContaining({ job: 'reset-demo-user', ok: true }))
    })

    it('reports a failed seed without leaking details', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {})
        seedDemoUser.mockRejectedValue(new Error('secret detail'))
        const res = await GET(req())
        expect(res.status).toBe(500)
        expect(JSON.stringify(await res.json())).not.toContain('secret detail')
        expect(insert).toHaveBeenCalledWith(expect.objectContaining({ ok: false }))
    })

    it('holds the lease while seeding and releases it afterwards', async () => {
        await GET(req())
        expect(rpc.mock.calls.map((c) => c[0])).toEqual(['try_cron_lock', 'release_cron_lock'])
        expect(rpc).toHaveBeenCalledWith('try_cron_lock', expect.objectContaining({ p_name: 'reset-demo-user' }))
    })

    it('skips without seeding when another run holds the lease', async () => {
        rpc.mockResolvedValueOnce({ data: false, error: null })
        const res = await GET(req())
        expect(res.status).toBe(409)
        expect(await res.json()).toMatchObject({ skipped: expect.any(String) })
        expect(seedDemoUser).not.toHaveBeenCalled()
        expect(rpc).not.toHaveBeenCalledWith('release_cron_lock', expect.anything())
    })

    it('releases the lease even when the seed fails', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {})
        seedDemoUser.mockRejectedValue(new Error('boom'))
        expect((await GET(req())).status).toBe(500)
        expect(rpc).toHaveBeenLastCalledWith('release_cron_lock', { p_name: 'reset-demo-user' })
    })

    it('fails closed when the lease cannot be checked', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {})
        rpc.mockResolvedValueOnce({ data: null, error: { message: 'down' } })
        expect((await GET(req())).status).toBe(503)
        expect(seedDemoUser).not.toHaveBeenCalled()
    })
})

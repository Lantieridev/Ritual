import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/src/core/auth/session', () => ({
    getViewer: vi.fn(),
}))

vi.mock('@/src/core/lib/app-url', () => ({
    getAppBaseUrl: () => 'https://ritual.app',
}))

import { GET } from './route'
import { getViewer } from '@/src/core/auth/session'

describe('GET /api/google-calendar/authorize', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('redirects unauthenticated visitors to /login', async () => {
        vi.mocked(getViewer).mockResolvedValue({ kind: 'anonymous', userId: null, user: null })

        const res = await GET()
        expect(res.status).toBe(307)
        expect(res.headers.get('location')).toBe('https://ritual.app/login')
    })

    it('blocks the shared demo account from starting Google Calendar OAuth (#436)', async () => {
        vi.mocked(getViewer).mockResolvedValue({
            kind: 'authenticated',
            userId: 'demo-1',
            user: { id: 'demo-1', app_metadata: { is_demo: true } } as never,
        })

        const res = await GET()
        expect(res.status).toBe(307)
        expect(res.headers.get('location')).toBe('https://ritual.app/profile?gcal=error')
    })
})

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const mockCreateBrowserClient = vi.fn()

vi.mock('@supabase/ssr', () => ({
    createBrowserClient: (...args: unknown[]) => mockCreateBrowserClient(...args),
}))

import { createClient } from '../client'

describe('supabase browser client', () => {
    beforeEach(() => {
        mockCreateBrowserClient.mockReset()
        vi.useFakeTimers()
    })

    afterEach(() => {
        vi.useRealTimers()
        vi.restoreAllMocks()
    })

    it('passes fetchWithTimeout as global.fetch to createBrowserClient', () => {
        createClient()
        expect(mockCreateBrowserClient).toHaveBeenCalledTimes(1)
        const options = mockCreateBrowserClient.mock.calls[0]?.[2] as
            | { global?: { fetch?: typeof fetch } }
            | undefined
        expect(typeof options?.global?.fetch).toBe('function')
    })

    it('aborts hung requests after timeout', async () => {
        createClient()
        const options = mockCreateBrowserClient.mock.calls[0]?.[2] as {
            global: { fetch: typeof fetch }
        }
        const wrappedFetch = options.global.fetch

        const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(
            (_input, init) =>
                new Promise((_resolve, reject) => {
                    init?.signal?.addEventListener('abort', () => {
                        reject(new DOMException('Aborted', 'AbortError'))
                    })
                })
        )

        const pending = wrappedFetch('https://example.supabase.co/rest/v1/events')
        const expectation = expect(pending).rejects.toThrow('Aborted')
        await vi.advanceTimersByTimeAsync(8000)
        await expectation
        expect(fetchSpy).toHaveBeenCalledTimes(1)
    })
})

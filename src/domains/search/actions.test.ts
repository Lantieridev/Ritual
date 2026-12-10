import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const mockCreateClient = vi.fn()

vi.mock('@/src/core/lib/supabase/server', () => ({
  createClient: () => mockCreateClient(),
}))

import { loadSearchSuggestions } from '@/src/domains/search/actions'

describe('loadSearchSuggestions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('uses Argentina calendar day between 21:00 and 23:59 ART (00:00-02:59 UTC)', async () => {
    // 2026-05-10 22:30 ART === 2026-05-11 01:30 UTC
    vi.setSystemTime(new Date('2026-05-11T01:30:00.000Z'))

    const gteMock = vi.fn().mockReturnThis()
    const makeBuilder = () => {
      const b: Record<string, unknown> = {}
      b.select = vi.fn(() => b)
      b.gte = gteMock
      b.order = vi.fn(() => b)
      b.limit = vi.fn(() => Promise.resolve({ data: [], error: null }))
      return b
    }

    mockCreateClient.mockResolvedValue({
      from: vi.fn(() => makeBuilder()),
    })

    await loadSearchSuggestions()

    expect(gteMock).toHaveBeenCalledWith('date', '2026-05-10')
  })
})

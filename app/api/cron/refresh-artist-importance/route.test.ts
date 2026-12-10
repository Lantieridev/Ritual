import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextResponse } from 'next/server'

const authorizeCronMock = vi.fn()
const createCronSupabaseMock = vi.fn()
const recordCronRunMock = vi.fn()
const refreshArtistImportanceMock = vi.fn()

vi.mock('@/src/core/lib/cron', () => ({
  authorizeCron: authorizeCronMock,
  createCronSupabase: createCronSupabaseMock,
  recordCronRun: recordCronRunMock,
}))

vi.mock('@/src/domains/taste/jobs/refreshArtistImportance', () => ({
  refreshArtistImportance: refreshArtistImportanceMock,
}))

describe('GET /api/cron/refresh-artist-importance', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns auth response when cron authorization fails', async () => {
    authorizeCronMock.mockReturnValue({
      ok: false,
      response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    })
    const { GET } = await import('./route')
    const res = await GET(new Request('http://localhost/api/cron/refresh-artist-importance'))
    expect(res.status).toBe(401)
  })

  it('returns 503 when cron supabase is not configured', async () => {
    authorizeCronMock.mockReturnValue({ ok: true })
    createCronSupabaseMock.mockReturnValue(null)
    const { GET } = await import('./route')
    const res = await GET(new Request('http://localhost/api/cron/refresh-artist-importance'))
    expect(res.status).toBe(503)
  })

  it('runs refreshArtistImportance, records cron run, and returns 200', async () => {
    const fakeSupabase = { from: vi.fn() }
    authorizeCronMock.mockReturnValue({ ok: true })
    createCronSupabaseMock.mockReturnValue(fakeSupabase)
    refreshArtistImportanceMock.mockResolvedValue({ ok: true, details: { updated: 5 } })

    const { GET } = await import('./route')
    const res = await GET(new Request('http://localhost/api/cron/refresh-artist-importance'))
    expect(res.status).toBe(200)
    await expect(res.json()).resolves.toEqual({ success: true, updated: 5 })
    expect(recordCronRunMock).toHaveBeenCalledWith(
      fakeSupabase,
      expect.objectContaining({
        job: 'refresh-artist-importance',
        ok: true,
        details: { updated: 5 },
      })
    )
  })
})

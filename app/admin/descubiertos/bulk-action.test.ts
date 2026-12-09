import { beforeEach, describe, expect, it, vi } from 'vitest'
import { bulkApproveDiscoveredAction } from './actions'

const rpc = vi.fn()
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('@/src/core/lib/supabase/server', () => ({ createClient: async () => ({ rpc }) }))
vi.mock('@/src/core/auth/moderator-guard', () => ({ requireModeratorPage: vi.fn() }))
vi.mock('@/src/core/auth/session', () => ({ getCurrentUserId: async () => 'mod-1' }))

describe('bulkApproveDiscoveredAction', () => {
  beforeEach(() => {
    rpc.mockReset()
  })

  it('sends the ids in batches of 500 and returns everything approved', async () => {
    rpc.mockImplementation(async (_fn, { p_ids }) => ({ data: { approved: [p_ids[0]] }, error: null }))
    const ids = Array.from({ length: 501 }, (_, i) => `id-${i}`)
    await expect(bulkApproveDiscoveredAction(ids)).resolves.toEqual({ ok: true, approved: ['id-0', 'id-500'] })
    expect(rpc).toHaveBeenCalledWith('approve_confirmed_discovered_events', { p_ids: ids.slice(0, 500) })
    expect(rpc).toHaveBeenCalledTimes(2)
  })

  it('stops on error, keeping what earlier batches approved', async () => {
    rpc
      .mockResolvedValueOnce({ data: { approved: ['id-0'] }, error: null })
      .mockResolvedValueOnce({ data: null, error: { message: 'boom' } })
    const ids = Array.from({ length: 501 }, (_, i) => `id-${i}`)
    await expect(bulkApproveDiscoveredAction(ids)).resolves.toEqual({ ok: false, approved: ['id-0'], error: 'boom' })
  })
})

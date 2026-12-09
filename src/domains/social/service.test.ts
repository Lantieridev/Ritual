import { beforeEach, describe, expect, it, vi } from 'vitest'

const getUserMock = vi.fn()
const fromMock = vi.fn()

vi.mock('@/src/core/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: getUserMock },
    from: fromMock,
  }),
}))

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}))

import { followUser, reportUserProfile, togglePublicProfile, unfollowUser } from './service'

describe('social/service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getUserMock.mockResolvedValue({ data: { user: { id: 'u-1' } } })
  })

  it('togglePublicProfile updates profiles.is_public for the current user', async () => {
    const eqMock = vi.fn().mockResolvedValue({ error: null })
    const updateMock = vi.fn().mockReturnValue({ eq: eqMock })
    fromMock.mockReturnValue({ update: updateMock })

    const res = await togglePublicProfile(true)
    expect(res).toEqual({ isPublic: true })
    expect(updateMock).toHaveBeenCalledWith({ is_public: true })
    expect(eqMock).toHaveBeenCalledWith('id', 'u-1')
  })

  it('followUser rejects following yourself with VALIDATION', async () => {
    const res = await followUser('u-1')
    expect(res).toEqual({
      error: 'No podés seguirte a vos mismo.',
      errorCode: 'VALIDATION',
    })
  })

  it('followUser inserts into user_follows', async () => {
    const upsertMock = vi.fn().mockResolvedValue({ error: null })
    fromMock.mockReturnValue({ upsert: upsertMock })

    const res = await followUser('u-2')
    expect(res).toEqual({})
    expect(upsertMock).toHaveBeenCalledWith(
      { follower_id: 'u-1', following_id: 'u-2' },
      { onConflict: 'follower_id,following_id' }
    )
  })

  it('unfollowUser deletes from user_follows', async () => {
    const eq2Mock = vi.fn().mockResolvedValue({ error: null })
    const eq1Mock = vi.fn().mockReturnValue({ eq: eq2Mock })
    fromMock.mockReturnValue({ delete: () => ({ eq: eq1Mock }) })

    const res = await unfollowUser('u-2')
    expect(res).toEqual({})
  })

  it('reportUserProfile validates non-empty reason', async () => {
    const res = await reportUserProfile('u-2', '   ')
    expect(res).toEqual({
      error: 'Indicá un motivo para el reporte.',
      errorCode: 'VALIDATION',
    })
  })
})

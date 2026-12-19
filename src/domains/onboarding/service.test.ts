import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getOnboardingState, saveOnboardingState } from '@/src/domains/onboarding/service'
import { createInitialOnboardingState } from '@/src/domains/onboarding/state'

function makeSupabaseMock(opts: {
  selectResult?: { data: unknown; error: unknown }
  updateResult?: { error: unknown }
}) {
  const maybeSingle = vi.fn().mockResolvedValue(opts.selectResult ?? { data: null, error: null })
  const selectEq = vi.fn(() => ({ maybeSingle }))
  const select = vi.fn(() => ({ eq: selectEq }))

  const updateEq = vi.fn().mockResolvedValue(opts.updateResult ?? { error: null })
  const update = vi.fn(() => ({ eq: updateEq }))

  const from = vi.fn(() => ({ select, update }))

  return {
    client: { from } as unknown as SupabaseClient,
    from,
    select,
    selectEq,
    maybeSingle,
    update,
    updateEq,
  }
}

describe('getOnboardingState', () => {
  it('returns null for demo accounts without querying Supabase', async () => {
    const mock = makeSupabaseMock({})
    const result = await getOnboardingState(mock.client, 'user-1', true)

    expect(result).toBeNull()
    expect(mock.from).not.toHaveBeenCalled()
  })

  it('returns null when the profile query errors or returns no row', async () => {
    const errorMock = makeSupabaseMock({
      selectResult: { data: null, error: { message: 'db error' } },
    })
    expect(await getOnboardingState(errorMock.client, 'user-1', false)).toBeNull()

    const emptyMock = makeSupabaseMock({
      selectResult: { data: null, error: null },
    })
    expect(await getOnboardingState(emptyMock.client, 'user-1', false)).toBeNull()
  })

  it('returns initial onboarding state when profile has null onboarding_state', async () => {
    const mock = makeSupabaseMock({
      selectResult: { data: { onboarding_state: null }, error: null },
    })

    const result = await getOnboardingState(mock.client, 'user-1', false)

    expect(mock.from).toHaveBeenCalledWith('profiles')
    expect(mock.selectEq).toHaveBeenCalledWith('id', 'user-1')
    expect(result).toEqual({
      ...createInitialOnboardingState(),
      updatedAt: expect.any(String),
    })
  })

  it('returns persisted onboarding_state when present', async () => {
    const persisted = {
      ...createInitialOnboardingState(),
      tourCompleted: true,
    }
    const mock = makeSupabaseMock({
      selectResult: { data: { onboarding_state: persisted }, error: null },
    })

    const result = await getOnboardingState(mock.client, 'user-1', false)

    expect(result).toEqual(persisted)
  })
})

describe('saveOnboardingState', () => {
  it('rejects demo accounts without writing to Supabase', async () => {
    const mock = makeSupabaseMock({})
    const state = createInitialOnboardingState()

    const result = await saveOnboardingState(mock.client, 'user-1', state, true)

    expect(result).toEqual({
      ok: false,
      error: 'Demo accounts cannot persist onboarding state',
    })
    expect(mock.from).not.toHaveBeenCalled()
  })

  it('returns ok: true when the profile update succeeds', async () => {
    const mock = makeSupabaseMock({ updateResult: { error: null } })
    const state = createInitialOnboardingState()

    const result = await saveOnboardingState(mock.client, 'user-1', state, false)

    expect(mock.from).toHaveBeenCalledWith('profiles')
    expect(mock.update).toHaveBeenCalledWith({ onboarding_state: state })
    expect(mock.updateEq).toHaveBeenCalledWith('id', 'user-1')
    expect(result).toEqual({ ok: true })
  })

  it('returns ok: false with error message when the profile update fails', async () => {
    const mock = makeSupabaseMock({ updateResult: { error: { message: 'permission denied' } } })
    const state = createInitialOnboardingState()

    const result = await saveOnboardingState(mock.client, 'user-1', state, false)

    expect(result).toEqual({ ok: false, error: 'permission denied' })
  })
})

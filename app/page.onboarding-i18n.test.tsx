// @vitest-environment jsdom
import * as React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { en } from '@/src/core/i18n/dictionaries/en'

vi.mock('@/src/core/lib/supabase/server', () => ({
  createClient: vi.fn(async () => ({
    auth: {
      getUser: vi.fn(async () => ({
        data: { user: { id: 'user-1', email: 'user@example.com' } },
      })),
    },
  })),
}))

vi.mock('@/src/core/auth/demo-flag', () => ({
  isDemoAccount: vi.fn(() => false),
}))

vi.mock('@/src/domains/onboarding/service', () => ({
  getOnboardingState: vi.fn(async () => ({
    completedAt: null,
    dismissedAt: null,
    tasteSeeded: false,
    firstShowLogged: false,
    wishlistAdded: false,
    progress: { completed: 0, total: 3 },
  })),
}))

vi.mock('@/src/core/i18n/server', () => ({
  getServerDictionary: vi.fn(async () => ({ locale: 'en', dict: en })),
}))

vi.mock('@/src/domains/onboarding/components/HomeOnboardingClient', () => ({
  HomeOnboardingClient: ({
    onboardingCopy,
    checklistCopy,
  }: {
    onboardingCopy: unknown
    checklistCopy: unknown
  }) => (
    <div>
      <span data-testid="onboarding-copy">{JSON.stringify(onboardingCopy)}</span>
      <span data-testid="checklist-copy">{JSON.stringify(checklistCopy)}</span>
    </div>
  ),
}))

describe('HomeOnboardingSection i18n', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('passes English onboarding and checklist dictionaries when EN locale is active', async () => {
    const { HomeOnboardingSection } = await import('./_home/HomeOnboardingSection')
    const element = await HomeOnboardingSection({ userId: 'user-1' })
    render(element as React.ReactElement)

    expect(screen.getByTestId('onboarding-copy').textContent).toBe(JSON.stringify(en.onboarding))
    expect(screen.getByTestId('checklist-copy').textContent).toBe(JSON.stringify(en.onboarding.checklist))
  })
})

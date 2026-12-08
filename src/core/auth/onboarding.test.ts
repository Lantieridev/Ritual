import { describe, it, expect, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import { shouldShowOnboarding } from './onboarding'

describe('shouldShowOnboarding', () => {
    it('shows for a real user who has not finished it', () => {
        expect(shouldShowOnboarding({ app_metadata: {} }, { onboarding_completed_at: null })).toBe(true)
        expect(shouldShowOnboarding({}, null)).toBe(true)
    })
    it('hides once completed or without a session', () => {
        expect(shouldShowOnboarding({}, { onboarding_completed_at: '2026-01-01' })).toBe(false)
        expect(shouldShowOnboarding(null, null)).toBe(false)
    })
    it('never shows for the demo account, even with no completion date', () => {
        expect(shouldShowOnboarding({ app_metadata: { is_demo: true } }, { onboarding_completed_at: null })).toBe(false)
        expect(shouldShowOnboarding({ app_metadata: { is_demo: true } }, null)).toBe(false)
    })
})

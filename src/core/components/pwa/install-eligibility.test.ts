import { describe, expect, it } from 'vitest'
import {
  isIosSafari,
  isStandaloneDisplayMode,
  shouldShowInstallNudge,
} from './install-eligibility'

describe('isStandaloneDisplayMode', () => {
  it('returns true when display-mode standalone matches', () => {
    expect(isStandaloneDisplayMode(true, false)).toBe(true)
  })

  it('returns true when navigator.standalone is true (iOS)', () => {
    expect(isStandaloneDisplayMode(false, true)).toBe(true)
  })

  it('returns false when neither is true', () => {
    expect(isStandaloneDisplayMode(false, false)).toBe(false)
    expect(isStandaloneDisplayMode(false, undefined)).toBe(false)
  })
})

describe('isIosSafari', () => {
  it('returns true for iPhone Safari UA', () => {
    const ua =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1'
    expect(isIosSafari(ua)).toBe(true)
  })

  it('returns false for Chrome on iOS (CriOS)', () => {
    const ua =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/123.0.6312.52 Mobile/15E148 Safari/604.1'
    expect(isIosSafari(ua)).toBe(false)
  })

  it('returns false for desktop Safari or Android Chrome', () => {
    expect(
      isIosSafari(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15'
      )
    ).toBe(false)
    expect(
      isIosSafari(
        'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Mobile Safari/537.36'
      )
    ).toBe(false)
  })
})

describe('shouldShowInstallNudge', () => {
  const base = {
    hasAttendedShow: true,
    isStandalone: false,
    isDismissed: false,
    hasBeforeInstallPrompt: true,
    isIosSafari: false,
  }

  it('returns null when user has no attended shows', () => {
    expect(shouldShowInstallNudge({ ...base, hasAttendedShow: false })).toBeNull()
  })

  it('returns null when already installed in standalone mode', () => {
    expect(shouldShowInstallNudge({ ...base, isStandalone: true })).toBeNull()
  })

  it('returns null when previously dismissed', () => {
    expect(shouldShowInstallNudge({ ...base, isDismissed: true })).toBeNull()
  })

  it('returns "prompt" when beforeinstallprompt is available and eligible', () => {
    expect(shouldShowInstallNudge(base)).toBe('prompt')
  })

  it('returns "ios" on iOS Safari when beforeinstallprompt is unavailable and eligible', () => {
    expect(
      shouldShowInstallNudge({
        ...base,
        hasBeforeInstallPrompt: false,
        isIosSafari: true,
      })
    ).toBe('ios')
  })

  it('returns null when neither beforeinstallprompt nor iOS Safari', () => {
    expect(
      shouldShowInstallNudge({
        ...base,
        hasBeforeInstallPrompt: false,
        isIosSafari: false,
      })
    ).toBeNull()
  })
})

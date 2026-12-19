export interface InstallNudgeEligibilityInput {
  hasAttendedShow: boolean
  isStandalone: boolean
  isDismissed: boolean
  hasBeforeInstallPrompt: boolean
  isIosSafari: boolean
}

export type InstallNudgeMode = 'prompt' | 'ios' | null

export const INSTALL_NUDGE_DISMISSED_KEY = 'ritual:pwa-install-nudge-dismissed'

/**
 * Returns true when the app is already running as an installed PWA
 * (either via CSS display-mode: standalone or iOS navigator.standalone).
 */
export function isStandaloneDisplayMode(
  matchMediaStandalone: boolean,
  navigatorStandalone?: boolean
): boolean {
  return Boolean(matchMediaStandalone || navigatorStandalone)
}

/**
 * Returns true for Safari on iOS/iPadOS devices, excluding third-party iOS
 * browsers (Chrome, Firefox, Edge, Opera, DuckDuckGo) that also include "Safari"
 * in their user-agent string.
 */
export function isIosSafari(userAgent: string): boolean {
  if (!/iPhone|iPad|iPod/i.test(userAgent)) {
    return false
  }
  if (!/Safari/i.test(userAgent)) {
    return false
  }
  return !/CriOS|FxiOS|OPiOS|EdgiOS|DuckDuckGo/i.test(userAgent)
}

/**
 * Pure eligibility check for showing the one-time PWA install nudge.
 */
export function shouldShowInstallNudge(
  input: InstallNudgeEligibilityInput
): InstallNudgeMode {
  if (!input.hasAttendedShow || input.isStandalone || input.isDismissed) {
    return null
  }
  if (input.hasBeforeInstallPrompt) {
    return 'prompt'
  }
  if (input.isIosSafari) {
    return 'ios'
  }
  return null
}

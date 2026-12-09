import { track } from "@vercel/analytics";

export type AnalyticsEvent =
  | "demo_login_clicked"
  | "signup_started"
  | "signup_completed"
  | "onboarding_completed"
  | "wrapped_downloaded"
  | "profile_shared";

type SafeAnalyticsValue = string | number | boolean;

/**
 * Tracks a privacy-friendly product analytics event via Vercel Analytics.
 * Only non-PII primitive properties are accepted.
 */
export function trackEvent(
  event: AnalyticsEvent,
  properties?: Record<string, SafeAnalyticsValue>
): void {
  try {
    track(event, properties);
  } catch {
    // Analytics must never break user flows.
  }
}

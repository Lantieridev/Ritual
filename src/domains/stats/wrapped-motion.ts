/** Pure helpers behind the Wrapped stories: sequencing, auto-advance and count-up. */

/** How long each story plate stays on screen while playing. */
export const SLIDE_DURATION_MS = 6000

/** Horizontal distance (px) a swipe needs to count as a page turn. */
export const SWIPE_THRESHOLD_PX = 48

/** Clamp a slide index into [0, total - 1]. */
export function clampIndex(index: number, total: number): number {
  if (total <= 0) return 0
  return Math.max(0, Math.min(total - 1, index))
}

/**
 * The plates advance on their own only while playing, never on the last one
 * and never for people who asked the system to reduce motion.
 */
export function shouldAutoAdvance(opts: { index: number; total: number; paused: boolean; reducedMotion: boolean }): boolean {
  return !opts.paused && !opts.reducedMotion && opts.index < opts.total - 1
}

/** A horizontal drag becomes a turn: negative dx (to the left) goes forward. */
export function swipeDirection(dx: number, dy: number, threshold = SWIPE_THRESHOLD_PX): -1 | 0 | 1 {
  if (Math.abs(dx) < threshold || Math.abs(dx) < Math.abs(dy) * 1.2) return 0
  return dx < 0 ? 1 : -1
}

/** Ease-out cubic, so numbers decelerate into their final value. */
export function easeOutCubic(t: number): number {
  const c = Math.min(1, Math.max(0, t))
  return 1 - Math.pow(1 - c, 3)
}

/** Integer shown by a counter at `elapsed` ms of a `duration` ms animation. */
export function countUpValue(target: number, elapsed: number, duration: number): number {
  if (duration <= 0 || elapsed >= duration) return target
  return Math.round(target * easeOutCubic(elapsed / duration))
}

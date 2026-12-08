import { describe, it, expect } from 'vitest'
import { clampIndex, countUpValue, shouldAutoAdvance, swipeDirection } from './wrapped-motion'

describe('clampIndex', () => {
  it('keeps the index inside the deck', () => {
    expect(clampIndex(-1, 5)).toBe(0)
    expect(clampIndex(9, 5)).toBe(4)
    expect(clampIndex(2, 5)).toBe(2)
    expect(clampIndex(3, 0)).toBe(0)
  })
})

describe('shouldAutoAdvance', () => {
  const base = { index: 1, total: 5, paused: false, reducedMotion: false }
  it('advances while playing', () => expect(shouldAutoAdvance(base)).toBe(true))
  it('stops when paused', () => expect(shouldAutoAdvance({ ...base, paused: true })).toBe(false))
  it('never advances with reduced motion', () => expect(shouldAutoAdvance({ ...base, reducedMotion: true })).toBe(false))
  it('does not advance past the last plate', () => expect(shouldAutoAdvance({ ...base, index: 4 })).toBe(false))
})

describe('swipeDirection', () => {
  it('goes forward on a left swipe and back on a right swipe', () => {
    expect(swipeDirection(-80, 5)).toBe(1)
    expect(swipeDirection(80, -5)).toBe(-1)
  })
  it('ignores short or mostly vertical drags', () => {
    expect(swipeDirection(-20, 0)).toBe(0)
    expect(swipeDirection(-60, 90)).toBe(0)
  })
})

describe('countUpValue', () => {
  it('starts at 0, ends at the target and never overshoots', () => {
    expect(countUpValue(40, 0, 1000)).toBe(0)
    expect(countUpValue(40, 1000, 1000)).toBe(40)
    expect(countUpValue(40, 5000, 1000)).toBe(40)
    expect(countUpValue(40, 500, 1000)).toBeLessThanOrEqual(40)
  })
  it('decelerates: more than half of the way at half the time', () => {
    expect(countUpValue(100, 500, 1000)).toBeGreaterThan(50)
  })
  it('returns the target for a zero duration', () => expect(countUpValue(7, 0, 0)).toBe(7))
})

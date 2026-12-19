import { describe, it, expect } from 'vitest'
import { applyEstimatedTime, pickTypicalTime } from './venue-typical-time'

describe('pickTypicalTime', () => {
  it('returns the most frequent local HH:MM ignoring 00:00', () => {
    expect(
      pickTypicalTime([
        '2026-01-10T21:00:00-03:00',
        '2026-02-10T21:00:00-03:00',
        '2026-03-10T20:30:00-03:00',
        '2026-04-10T00:00:00-03:00',
      ])
    ).toBe('21:00')
  })

  it('returns null when no timed shows exist', () => {
    expect(pickTypicalTime(['2026-04-10T00:00:00-03:00'])).toBeNull()
    expect(pickTypicalTime([])).toBeNull()
  })
})

describe('applyEstimatedTime', () => {
  it('preserves the date and timezone offset', () => {
    expect(applyEstimatedTime('2026-10-10T00:00:00-03:00', '21:30')).toBe('2026-10-10T21:30:00-03:00')
  })

  it('defaults to -03:00 when no offset is present', () => {
    expect(applyEstimatedTime('2026-10-10', '20:00')).toBe('2026-10-10T20:00:00-03:00')
  })
})

import { describe, it, expect } from 'vitest'
import { allowedStatuses, isAllowedStatus, statusLabel } from './attendance-rules'

describe('attendance-rules', () => {
  // 2026-06-15T15:00:00Z is 2026-06-15 12:00:00 in Argentina (UTC-3)
  const now = new Date('2026-06-15T15:00:00Z')

  describe('allowedStatuses', () => {
    it('returns interested, going and missed ("No voy") for a future show', () => {
      expect(allowedStatuses('2026-06-20', now)).toEqual(['interested', 'going', 'missed'])
    })

    it('returns went and missed for a past show', () => {
      expect(allowedStatuses('2026-06-10', now)).toEqual(['went', 'missed'])
    })

    it('returns all four statuses on the show own calendar day', () => {
      expect(allowedStatuses('2026-06-15', now)).toEqual([
        'interested',
        'going',
        'went',
        'missed',
      ])
    })

    it('returns went and missed on the day after the show', () => {
      const dayAfter = new Date('2026-06-16T15:00:00Z')
      expect(allowedStatuses('2026-06-15', dayAfter)).toEqual(['went', 'missed'])
    })
  })

  describe('isAllowedStatus', () => {
    it('allows going on a future show and rejects went', () => {
      expect(isAllowedStatus('going', '2026-06-20', now)).toBe(true)
      expect(isAllowedStatus('went', '2026-06-20', now)).toBe(false)
    })

    it('allows went on a past show and rejects going', () => {
      expect(isAllowedStatus('went', '2026-06-10', now)).toBe(true)
      expect(isAllowedStatus('going', '2026-06-10', now)).toBe(false)
    })

    it('allows both going and went on the show day', () => {
      expect(isAllowedStatus('going', '2026-06-15', now)).toBe(true)
      expect(isAllowedStatus('went', '2026-06-15', now)).toBe(true)
    })
  })
})

describe('statusLabel', () => {
  const now = new Date('2026-06-15T15:00:00Z')

  it('names each status once, with "No voy" before the show and "No fui" after it', () => {
    expect(statusLabel('interested', '2026-06-20', now)).toBe('Me interesa')
    expect(statusLabel('going', '2026-06-20', now)).toBe('Voy')
    expect(statusLabel('went', '2026-06-10', now)).toBe('Fui')
    expect(statusLabel('missed', '2026-06-20', now)).toBe('No voy')
    expect(statusLabel('missed', '2026-06-15', now)).toBe('No voy')
    expect(statusLabel('missed', '2026-06-10', now)).toBe('No fui')
  })
})

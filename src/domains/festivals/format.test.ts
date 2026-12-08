import { describe, it, expect } from 'vitest'
import { formatFestivalRange } from './format'

describe('formatFestivalRange', () => {
  it('keeps the stored calendar days of date-only values (no one-day-early shift)', () => {
    expect(formatFestivalRange('2027-01-03', '2027-01-04')).toBe('3 de enero de 2027 — 4 de enero')
  })

  it('shows a single day when start and end are the same', () => {
    expect(formatFestivalRange('2027-01-03', '2027-01-03')).toBe('3 de enero de 2027')
  })

  it('shows a single day when there is no end date', () => {
    expect(formatFestivalRange('2027-01-03', null)).toBe('3 de enero de 2027')
  })
})

describe('root cause of the festival header date bug', () => {
  it('a Date built from a date-only string is a UTC instant and formats a day early in the app timezone', async () => {
    const { formatDate } = await import('@/src/core/lib/utils')
    expect(formatDate(new Date('2027-01-03'))).toContain('2 de enero')
    expect(formatDate('2027-01-03')).toContain('3 de enero')
  })
})

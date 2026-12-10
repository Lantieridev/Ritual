import { describe, it, expect } from 'vitest'
import { pickOnThisDay } from './on-this-day'
import type { EventWithAttendance } from './service'

function ev(id: string, date: string, status: string | null): EventWithAttendance {
  return {
    id,
    name: id,
    date,
    venue_id: null,
    venues: null,
    lineups: [],
    attendance: status ? [{ status }] : [],
  } as unknown as EventWithAttendance
}

// 2027-03-12 15:00 in Buenos Aires
const now = new Date('2027-03-12T18:00:00Z')

describe('pickOnThisDay', () => {
  it('returns attended shows on the same month/day in earlier years with yearsAgo', () => {
    const result = pickOnThisDay([ev('a', '2024-03-12', 'went'), ev('b', '2026-03-12', 'went')], now)
    expect(result.map((r) => [r.event.id, r.yearsAgo])).toEqual([
      ['b', 1],
      ['a', 3],
    ])
  })

  it('ignores shows that were not attended', () => {
    expect(pickOnThisDay([ev('a', '2025-03-12', 'interested'), ev('b', '2025-03-12', 'going'), ev('c', '2025-03-12', null)], now)).toEqual([])
  })

  it('ignores the current year and other days', () => {
    expect(pickOnThisDay([ev('a', '2027-03-12', 'went'), ev('b', '2025-03-13', 'went')], now)).toEqual([])
  })

  it('uses the Argentina calendar day, not UTC', () => {
    // 2027-03-13 01:00 UTC is still March 12 in Buenos Aires
    const lateNight = new Date('2027-03-13T01:00:00Z')
    expect(pickOnThisDay([ev('a', '2025-03-12', 'went')], lateNight)).toHaveLength(1)
  })

  it('handles datetime strings via the Argentina calendar day', () => {
    // 2025-03-13T01:30:00Z is 22:30 on March 12 in Buenos Aires
    expect(pickOnThisDay([ev('a', '2025-03-13T01:30:00Z', 'went')], now)).toHaveLength(1)
  })

  it('matches Feb 29 shows only on Feb 29', () => {
    expect(pickOnThisDay([ev('a', '2024-02-29', 'went')], new Date('2028-02-29T15:00:00Z'))).toHaveLength(1)
    expect(pickOnThisDay([ev('a', '2024-02-29', 'went')], new Date('2027-02-28T15:00:00Z'))).toEqual([])
  })

  it('respects the limit', () => {
    const events = [2021, 2022, 2023, 2024].map((y) => ev(String(y), `${y}-03-12`, 'went'))
    expect(pickOnThisDay(events, now, 2)).toHaveLength(2)
  })
})

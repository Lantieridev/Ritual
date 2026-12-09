import { describe, it, expect } from 'vitest'
import { pickInterestedReminders } from './interested-reminders'
import type { EventWithAttendance } from './service'

function makeEvent(id: string, date: string, status: 'interested' | 'going' | 'went'): EventWithAttendance {
  return {
    id,
    name: `Show ${id}`,
    date,
    attendance: [{ status, rating: null }],
  } as unknown as EventWithAttendance
}

describe('pickInterestedReminders', () => {
  const now = new Date('2026-12-09T12:00:00Z')

  it('picks interested events within 0..7 days, sorted soonest first', () => {
    const events = [
      makeEvent('far', '2026-12-20', 'interested'), // 11 days -> excluded
      makeEvent('past', '2026-12-01', 'interested'), // past -> excluded
      makeEvent('going', '2026-12-10', 'going'), // not interested -> excluded
      makeEvent('week', '2026-12-16', 'interested'), // 7 days -> included
      makeEvent('tomorrow', '2026-12-10', 'interested'), // 1 day -> included
    ]

    const result = pickInterestedReminders(events, now)
    expect(result.map((e) => e.id)).toEqual(['tomorrow', 'week'])
  })
})

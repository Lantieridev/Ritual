import { describe, it, expect } from 'vitest'
import { buildTicketNudges } from './ticket-nudges'
import type { EventWithAttendance } from './service'

function makeEvent(overrides: Partial<EventWithAttendance> & { ticket_status?: string; on_sale_at?: string | null; status?: string }): EventWithAttendance {
  const { ticket_status = 'none', on_sale_at = null, status = 'interested', ...rest } = overrides
  return {
    id: 'ev-1',
    name: 'Show Test',
    date: '2027-06-15T21:00:00Z',
    venue_id: 'v-1',
    ticket_url: 'https://tickets.example.com/show',
    attendance: [
      {
        id: 'att-1',
        status: status as 'interested' | 'going' | 'went' | 'missed',
        has_ticket: ticket_status === 'bought',
        ticket_status: ticket_status as 'none' | 'to_buy' | 'bought' | 'sold_out',
        on_sale_at,
      },
    ],
    ...rest,
  } as unknown as EventWithAttendance
}

describe('buildTicketNudges', () => {
  const now = new Date('2027-05-01T12:00:00Z')

  it('returns only upcoming events with ticket_status = to_buy', () => {
    const events = [
      makeEvent({ id: '1', name: 'To Buy', ticket_status: 'to_buy', date: '2027-06-10T20:00:00Z' }),
      makeEvent({ id: '2', name: 'Bought', ticket_status: 'bought', date: '2027-06-11T20:00:00Z' }),
      makeEvent({ id: '3', name: 'Sold Out', ticket_status: 'sold_out', date: '2027-06-12T20:00:00Z' }),
      makeEvent({ id: '4', name: 'None', ticket_status: 'none', date: '2027-06-13T20:00:00Z' }),
      makeEvent({ id: '5', name: 'Past', ticket_status: 'to_buy', date: '2027-04-01T20:00:00Z' }),
    ]

    const nudges = buildTicketNudges(events, now)
    expect(nudges).toHaveLength(1)
    expect(nudges[0].id).toBe('1')
    expect(nudges[0].isSaleOpen).toBe(false)
  })

  it('marks isSaleOpen = true when on_sale_at is at or before now, and prioritizes sale-open reminders', () => {
    const events = [
      makeEvent({
        id: 'future-sale',
        name: 'Future Sale',
        ticket_status: 'to_buy',
        date: '2027-05-20T20:00:00Z',
        on_sale_at: '2027-05-10T10:00:00Z',
      }),
      makeEvent({
        id: 'open-sale',
        name: 'Open Sale',
        ticket_status: 'to_buy',
        date: '2027-06-20T20:00:00Z',
        on_sale_at: '2027-05-01T10:00:00Z',
      }),
    ]

    const nudges = buildTicketNudges(events, now)
    expect(nudges.map((n) => n.id)).toEqual(['open-sale', 'future-sale'])
    expect(nudges[0].isSaleOpen).toBe(true)
    expect(nudges[1].isSaleOpen).toBe(false)
  })
})

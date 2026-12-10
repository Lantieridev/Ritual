import { describe, it, expect, vi, beforeEach } from 'vitest'

const findEventById = vi.fn()
vi.mock('@/src/domains/events/service', () => ({ findEventById: (id: string) => findEventById(id) }))

import { GET } from './route'

const ctx = (id: string) => ({ params: Promise.resolve({ id }) })

describe('GET /events/[id]/calendar.ics', () => {
  beforeEach(() => findEventById.mockReset())

  it('returns 404 when the event does not exist', async () => {
    findEventById.mockResolvedValue(null)
    const res = await GET(new Request('https://ritual.test/events/x/calendar.ics'), ctx('x'))
    expect(res.status).toBe(404)
  })

  it('returns a calendar attachment with the event page URL', async () => {
    findEventById.mockResolvedValue({
      id: 'ev-1', name: 'Show', date: '2027-03-12', venue_id: null, venues: null, lineups: [],
    })
    const res = await GET(new Request('https://ritual.test/events/ev-1/calendar.ics'), ctx('ev-1'))
    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toContain('text/calendar')
    expect(res.headers.get('Content-Disposition')).toBe('attachment; filename="show.ics"')
    const body = await res.text()
    expect(body).toContain('BEGIN:VCALENDAR')
    expect(body).toContain('URL:https://ritual.test/events/ev-1')
  })
})

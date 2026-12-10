import { describe, it, expect } from 'vitest'
import { buildEventIcs, icsFileName } from './ics'
import type { EventWithRelations } from '@/src/core/types'

const base: EventWithRelations = {
  id: 'ev-1',
  name: 'Divididos en Velez',
  date: '2027-03-12',
  venue_id: 'v1',
  venues: { name: 'Estadio Velez', city: 'Buenos Aires', country: 'Argentina', lat: null, lng: null },
  lineups: [],
}

describe('buildEventIcs', () => {
  it('builds an all-day event for a bare date with CRLF line endings', () => {
    const ics = buildEventIcs(base, 'https://ritual.test/events/ev-1', new Date('2027-01-01T00:00:00Z'))
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true)
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
    expect(ics).toContain('UID:ev-1@ritual\r\n')
    expect(ics).toContain('DTSTAMP:20270101T000000Z\r\n')
    expect(ics).toContain('DTSTART;VALUE=DATE:20270312\r\n')
    expect(ics).toContain('DTEND;VALUE=DATE:20270313\r\n')
    expect(ics).toContain('SUMMARY:Divididos en Velez\r\n')
    expect(ics).toContain('LOCATION:Estadio Velez\\, Buenos Aires\r\n')
    expect(ics).toContain('URL:https://ritual.test/events/ev-1\r\n')
  })

  it('treats events with time_known=false as all-day even with a midnight timestamp', () => {
    const ics = buildEventIcs(
      { ...base, date: '2027-03-12T00:00:00-03:00', time_known: false },
      'https://ritual.test/events/ev-1'
    )
    expect(ics).toContain('DTSTART;VALUE=DATE:20270312\r\n')
  })

  it('builds a timed UTC event lasting 3 hours when the time is known', () => {
    const ics = buildEventIcs(
      { ...base, date: '2027-03-12T21:00:00-03:00', time_known: true },
      'https://ritual.test/events/ev-1'
    )
    expect(ics).toContain('DTSTART:20270313T000000Z\r\n')
    expect(ics).toContain('DTEND:20270313T030000Z\r\n')
  })

  it('escapes commas, semicolons, backslashes and newlines in text', () => {
    const ics = buildEventIcs({ ...base, name: 'A, B; C\\D\nE' }, 'https://x.test/e')
    expect(ics).toContain('SUMMARY:A\\, B\\; C\\\\D\\nE\r\n')
  })

  it('falls back to the main artist then a generic title', () => {
    const withArtist = buildEventIcs(
      { ...base, name: null, lineups: [{ artists: { id: 'a', name: 'Charly Garcia', genre: null } }] },
      'https://x.test/e'
    )
    expect(withArtist).toContain('SUMMARY:Charly Garcia\r\n')
    expect(buildEventIcs({ ...base, name: null }, 'https://x.test/e')).toContain('SUMMARY:Recital\r\n')
  })

  it('adds a day-before display alarm and the lineup in the description', () => {
    const ics = buildEventIcs(
      { ...base, lineups: [{ artists: { id: 'a', name: 'Divididos', genre: null } }, { artists: { id: 'b', name: 'Invitado', genre: null } }] },
      'https://x.test/e'
    )
    expect(ics).toContain('BEGIN:VALARM\r\n')
    expect(ics).toContain('TRIGGER:-P1D\r\n')
    expect(ics).toContain('DESCRIPTION:Divididos\\, Invitado\\n')
  })

  it('omits LOCATION when there is no venue', () => {
    expect(buildEventIcs({ ...base, venues: null }, 'https://x.test/e')).not.toContain('LOCATION')
  })

  it('folds lines longer than 75 octets', () => {
    const ics = buildEventIcs({ ...base, name: 'x'.repeat(200) }, 'https://x.test/e')
    for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
  })
})

describe('icsFileName', () => {
  it('slugifies the title and strips accents', () => {
    expect(icsFileName({ ...base, name: 'Los Piojos: Último Show!' })).toBe('los-piojos-ultimo-show.ics')
  })
  it('falls back to ritual-show', () => {
    expect(icsFileName({ ...base, name: '???' })).toBe('ritual-show.ics')
  })
})
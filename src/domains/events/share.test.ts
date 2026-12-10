import { describe, it, expect } from 'vitest'
import { buildShowShareMessage, buildWhatsAppShareUrl } from './share'
import type { EventWithRelations } from '@/src/core/types'

const event: EventWithRelations = {
  id: 'ev-1',
  name: 'Divididos en Velez',
  date: '2027-03-12',
  venue_id: 'v1',
  venues: { name: 'Estadio Velez', city: 'Buenos Aires', country: 'Argentina', lat: null, lng: null },
  lineups: [],
}

describe('buildShowShareMessage', () => {
  it('includes the title, venue, city, date and the link', () => {
    const msg = buildShowShareMessage(event, 'https://ritual.test/events/ev-1')
    expect(msg).toContain('Divididos en Velez')
    expect(msg).toContain('Estadio Velez, Buenos Aires')
    expect(msg).toContain('12')
    expect(msg).toContain('2027')
    expect(msg.endsWith('https://ritual.test/events/ev-1')).toBe(true)
  })

  it('falls back to the main artist, then to a generic title', () => {
    const withArtist = buildShowShareMessage(
      { ...event, name: null, lineups: [{ artists: { id: 'a', name: 'Charly Garcia', genre: null } }] },
      'https://x.test/e'
    )
    expect(withArtist).toContain('Charly Garcia')
    expect(buildShowShareMessage({ ...event, name: null }, 'https://x.test/e')).toContain('Recital')
  })

  it('omits the venue line when the venue is unknown', () => {
    const msg = buildShowShareMessage({ ...event, venues: null }, 'https://x.test/e')
    expect(msg).not.toContain('undefined')
    expect(msg).not.toContain('null')
  })
})

describe('buildWhatsAppShareUrl', () => {
  it('url-encodes the message into a wa.me link', () => {
    const url = buildWhatsAppShareUrl('Voy a ver Divididos & más\nhttps://x.test/e?a=1')
    expect(url.startsWith('https://wa.me/?text=')).toBe(true)
    expect(url).toContain(encodeURIComponent('Divididos & más\nhttps://x.test/e?a=1'))
    expect(url).not.toContain(' ')
  })
})

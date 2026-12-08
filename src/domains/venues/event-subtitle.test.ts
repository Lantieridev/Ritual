import { describe, it, expect } from 'vitest'
import { eventSubtitleArtists } from './event-subtitle'

describe('eventSubtitleArtists', () => {
  it('drops artists already named in the title', () => {
    expect(eventSubtitleArtists('Las Pelotas', ['Las Pelotas'])).toEqual([])
    expect(eventSubtitleArtists('Divididos + Ciro y los Persas', ['Divididos', 'Ciro y los Persas'])).toEqual([])
  })
  it('keeps artists the title does not mention', () => {
    expect(eventSubtitleArtists('Noche de rock', ['Divididos', 'Louta'])).toEqual(['Divididos', 'Louta'])
    expect(eventSubtitleArtists('Divididos', ['Divididos', 'Louta'])).toEqual(['Louta'])
  })
  it('lists every artist when the event has no title, and tolerates missing lineups', () => {
    expect(eventSubtitleArtists(null, ['Louta'])).toEqual(['Louta'])
    expect(eventSubtitleArtists('X', undefined)).toEqual([])
  })
})

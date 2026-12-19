import { describe, expect, it } from 'vitest'
import { buildReviewRows, matchArtist, matchVenue, type RawDiscovered } from './review-data'

const ARTISTS = [
  { id: 'art-1', name: 'Babasónicos', status: 'verified', spotify_id: 'sp-1' },
  { id: 'art-2', name: 'El Mató a un Policía Motorizado', status: 'verified', spotify_id: 'sp-2' },
  { id: 'art-3', name: 'Artista Nuevo', status: 'unverified', spotify_id: null },
]

const VENUES = [
  { id: 'ven-1', name: 'Niceto Club', city: 'Buenos Aires', website: 'https://nicetoclub.com' },
  { id: 'ven-2', name: 'Teatro Vorterix', city: 'Buenos Aires', website: 'https://vorterix.com' },
  { id: 'ven-3', name: 'Quality Espacio', city: 'Córdoba', website: 'https://qualityespacio.com' },
]

describe('matchArtist', () => {
  it('returns exact confidence when artist_id is already linked', () => {
    expect(matchArtist('Anything', 'art-1', ARTISTS)).toEqual({
      id: 'art-1',
      name: 'Babasónicos',
      confidence: 'exact',
    })
  })

  it('returns exact confidence on normalized name match', () => {
    expect(matchArtist('babasonicos', null, ARTISTS)).toEqual({
      id: 'art-1',
      name: 'Babasónicos',
      confidence: 'exact',
    })
  })

  it('returns high confidence on strong containment/fuzzy match', () => {
    const match = matchArtist('Babasónicos en vivo', null, ARTISTS)
    expect(match).toEqual({
      id: 'art-1',
      name: 'Babasónicos',
      confidence: 'high',
    })
  })

  it('returns null when no artist matches', () => {
    expect(matchArtist('Banda Desconocida', null, ARTISTS)).toBeNull()
  })
})

describe('matchVenue', () => {
  it('returns exact confidence on normalized venue name match', () => {
    expect(matchVenue('niceto club', 'Buenos Aires', VENUES)).toEqual({
      id: 'ven-1',
      name: 'Niceto Club',
      confidence: 'exact',
    })
  })

  it('returns high confidence on fuzzy venue match', () => {
    expect(matchVenue('Vorterix', 'Buenos Aires', VENUES)).toEqual({
      id: 'ven-2',
      name: 'Teatro Vorterix',
      confidence: 'high',
    })
  })

  it('returns null when venue_name is null or unmatched', () => {
    expect(matchVenue(null, null, VENUES)).toBeNull()
    expect(matchVenue('Estadio Único', 'La Plata', VENUES)).toBeNull()
  })
})

describe('buildReviewRows auto-matching', () => {
  it('pre-links matched_artist and matched_venue and enriches artist/venue metadata', () => {
    const raw: RawDiscovered[] = [
      {
        id: 'disc-1',
        artist_name: 'babasonicos',
        raw_title: 'Babasónicos en Vorterix',
        artist_id: null,
        artist_key: 'babasonicos',
        venue_name: 'Vorterix',
        city: 'Buenos Aires',
        starts_at: '2027-03-10T23:00:00Z',
        event_day: '2027-03-10',
        ticket_url: null,
        source: 'allaccess',
        source_url: 'https://allaccess.com.ar/show/1',
        status: 'pending',
        matched_event_id: null,
        first_seen_at: '2027-01-01T12:00:00Z',
      },
    ]

    const [row] = buildReviewRows(raw, ARTISTS, VENUES, [])
    expect(row.matched_artist).toEqual({ id: 'art-1', name: 'Babasónicos', confidence: 'exact' })
    expect(row.matched_venue).toEqual({ id: 'ven-2', name: 'Teatro Vorterix', confidence: 'high' })
    expect(row.is_new_artist).toBe(false)
    expect(row.spotify_id).toBe('sp-1')
    expect(row.venue_website).toBe('https://vorterix.com')
  })
})

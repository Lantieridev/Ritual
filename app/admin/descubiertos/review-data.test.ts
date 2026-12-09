import { describe, expect, it } from 'vitest'
import { buildReviewRows, discoveryKey, type RawDiscovered } from './review-data'

const raw = (overrides: Partial<RawDiscovered>): RawDiscovered => ({
  id: '1',
  artist_name: 'Babasónicos',
  artist_id: 'a1',
  artist_key: 'babasonicos',
  venue_name: 'Quality Espacio',
  city: 'Córdoba',
  starts_at: '2026-12-20T21:00:00-03:00',
  event_day: '2026-12-20',
  ticket_url: null,
  source: 'passline',
  source_url: 'https://example.com/1',
  status: 'pending',
  matched_event_id: null,
  first_seen_at: '2026-12-09T10:00:00-03:00',
  ...overrides,
})

describe('buildReviewRows', () => {
  it('collects other sources, catalogue matches, artist and venue data', () => {
    const [row] = buildReviewRows(
      [
        raw({}),
        raw({ id: '2', source: 'allaccess', venue_name: 'Quality' }),
        raw({ id: '3', source: 'ticketek', status: 'rejected' }),
        raw({ id: '4', source: 'livepass', event_day: '2026-12-21' }),
      ],
      [{ id: 'a1', status: 'verified', spotify_id: 'sp1' }],
      [{ name: 'QUALITY ESPACIO', website: 'https://quality.example.com' }],
      // 23:30 in Argentina is already the next day in UTC.
      [{ id: 'evt', date: '2026-12-21T02:30:00Z', artistIds: ['a1'] }]
    )
    expect(row).toMatchObject({
      other_sources: ['allaccess'],
      catalogue_event_id: 'evt',
      is_new_artist: false,
      spotify_id: 'sp1',
      venue_website: 'https://quality.example.com',
    })
  })

  it('drops non-http venue websites', () => {
    const [row] = buildReviewRows([raw({})], [], [{ name: 'Quality Espacio', website: 'javascript:alert(1)' }], [])
    expect(row.venue_website).toBeNull()
    expect(row.is_new_artist).toBe(true)
  })

  it('normalises names like the SQL discovery_key', () => {
    expect(discoveryKey('  Él Mató – a un Policía! ')).toBe('el mato a un policia')
  })
})

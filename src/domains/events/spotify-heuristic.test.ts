import { describe, expect, it } from 'vitest'
import {
  isSpotifyHistoryHeuristicEnabled,
  suggestPastShowsFromSpotifySignals,
  type HeuristicEventCandidate,
} from './spotify-heuristic'

const NOW = new Date('2026-12-09T12:00:00Z')

const CANDIDATES: HeuristicEventCandidate[] = [
  {
    id: 'ev-past-match',
    name: 'Divididos en Obras',
    date: '2025-10-10',
    venueName: 'Estadio Obras',
    artists: [{ id: 'a-1', name: 'Divididos', spotifyId: 'sp-divididos' }],
  },
  {
    id: 'ev-past-attended',
    name: 'La Renga en Racing',
    date: '2025-09-01',
    venueName: 'Racing',
    artists: [{ id: 'a-2', name: 'La Renga', spotifyId: 'sp-larenga' }],
  },
  {
    id: 'ev-future-match',
    name: 'Divididos 2027',
    date: '2027-03-15',
    venueName: 'Movistar Arena',
    artists: [{ id: 'a-1', name: 'Divididos', spotifyId: 'sp-divididos' }],
  },
  {
    id: 'ev-past-nomatch',
    name: 'Otro Show',
    date: '2025-05-01',
    venueName: 'Niceto',
    artists: [{ id: 'a-3', name: 'Otro', spotifyId: null }],
  },
]

describe('spotify-heuristic', () => {
  it('isSpotifyHistoryHeuristicEnabled is false by default and true when flag is set', () => {
    expect(isSpotifyHistoryHeuristicEnabled({})).toBe(false)
    expect(isSpotifyHistoryHeuristicEnabled({ NEXT_PUBLIC_SPOTIFY_HISTORY_HEURISTIC: 'true' })).toBe(true)
  })

  it('suggests only past, unattended events matching user Spotify/artist signals', () => {
    const suggestions = suggestPastShowsFromSpotifySignals({
      candidates: CANDIDATES,
      attendedEventIds: new Set(['ev-past-attended']),
      preferredArtistIds: new Set(['a-1', 'a-2']),
      spotifyTopArtistNames: ['Divididos'],
      now: NOW,
    })

    expect(suggestions).toHaveLength(1)
    expect(suggestions[0].event.id).toBe('ev-past-match')
    expect(suggestions[0].matchedArtists).toEqual(['Divididos'])
  })
})

export interface HeuristicEventArtist {
  id: string
  name: string
  spotifyId: string | null
}

export interface HeuristicEventCandidate {
  id: string
  name: string | null
  date: string
  venueName: string | null
  artists: HeuristicEventArtist[]
}

export interface SpotifyShowSuggestion {
  event: HeuristicEventCandidate
  matchedArtists: string[]
  score: number
}

export function isSpotifyHistoryHeuristicEnabled(
  env: Record<string, string | undefined> = process.env
): boolean {
  return env.NEXT_PUBLIC_SPOTIFY_HISTORY_HEURISTIC === 'true'
}

export function suggestPastShowsFromSpotifySignals(input: {
  candidates: readonly HeuristicEventCandidate[]
  attendedEventIds: ReadonlySet<string>
  preferredArtistIds: ReadonlySet<string>
  spotifyTopArtistNames?: readonly string[]
  now?: Date
}): SpotifyShowSuggestion[] {
  const nowMs = (input.now ?? new Date()).getTime()
  const topNamesLower = new Set(
    (input.spotifyTopArtistNames ?? []).map((n) => n.trim().toLowerCase()).filter(Boolean)
  )

  const suggestions: SpotifyShowSuggestion[] = []

  for (const event of input.candidates) {
    if (input.attendedEventIds.has(event.id)) continue
    const eventMs = new Date(event.date).getTime()
    if (!Number.isFinite(eventMs) || eventMs >= nowMs) continue

    const matchedArtists: string[] = []
    let score = 0

    for (const artist of event.artists) {
      const inPreferred = input.preferredArtistIds.has(artist.id)
      const inTopSpotify = topNamesLower.has(artist.name.trim().toLowerCase())
      if (inPreferred || inTopSpotify) {
        matchedArtists.push(artist.name)
        score += (inPreferred ? 1 : 0) + (inTopSpotify ? 2 : 0) + (artist.spotifyId ? 1 : 0)
      }
    }

    if (matchedArtists.length > 0) {
      suggestions.push({ event, matchedArtists, score })
    }
  }

  return suggestions.sort((a, b) => b.score - a.score)
}

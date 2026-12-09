export interface VenueStatsEvent {
  id: string
  attendance: Array<{ status: string }>
  lineups: Array<{ artists: { name: string } }>
}

export interface VenueStats {
  totalShows: number
  attendedShows: number
  topArtists: Array<{ name: string; count: number }>
}

export interface VenueMapLinks {
  hasCoordinates: boolean
  googleMapsUrl: string
  openStreetMapUrl: string | null
}

export function computeVenueStats(events: readonly VenueStatsEvent[]): VenueStats {
  let attendedShows = 0
  const artistCounts = new Map<string, number>()

  for (const ev of events) {
    if (ev.attendance.some((a) => a.status === 'went')) {
      attendedShows += 1
    }
    for (const entry of ev.lineups) {
      const name = entry.artists.name.trim()
      if (!name) continue
      artistCounts.set(name, (artistCounts.get(name) ?? 0) + 1)
    }
  }

  const topArtists = Array.from(artistCounts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 5)

  return {
    totalShows: events.length,
    attendedShows,
    topArtists,
  }
}

export function buildVenueMapLinks(input: {
  name: string
  address?: string | null
  lat?: number | null
  lng?: number | null
}): VenueMapLinks {
  const hasCoordinates = typeof input.lat === 'number' && typeof input.lng === 'number'
  if (hasCoordinates) {
    const coords = `${input.lat},${input.lng}`
    return {
      hasCoordinates: true,
      googleMapsUrl: `https://www.google.com/maps/search/?api=1&query=${coords}`,
      openStreetMapUrl: `https://www.openstreetmap.org/?mlat=${input.lat}&mlon=${input.lng}#map=16/${input.lat}/${input.lng}`,
    }
  }

  const query = encodeURIComponent([input.name, input.address].filter(Boolean).join(', '))
  return {
    hasCoordinates: false,
    googleMapsUrl: `https://www.google.com/maps/search/?api=1&query=${query}`,
    openStreetMapUrl: null,
  }
}

export interface VenueDirectionsInput {
  name?: string | null
  city?: string | null
  lat?: number | null
  lng?: number | null
}

const GOOGLE_MAPS_DIR_BASE = 'https://www.google.com/maps/dir/?api=1&destination='

/**
 * Builds a Google Maps directions deep link for a venue.
 * Uses coordinates when both lat and lng are finite numbers, otherwise falls back
 * to the venue name and city. Returns null when no usable location data is present.
 */
export function buildVenueDirectionsUrl(venue?: VenueDirectionsInput | null): string | null {
  if (!venue) return null

  const hasCoords =
    typeof venue.lat === 'number' &&
    Number.isFinite(venue.lat) &&
    typeof venue.lng === 'number' &&
    Number.isFinite(venue.lng)

  if (hasCoords) {
    return `${GOOGLE_MAPS_DIR_BASE}${venue.lat},${venue.lng}`
  }

  const query = [venue.name?.trim(), venue.city?.trim()].filter(Boolean).join(', ')
  if (!query) return null

  return `${GOOGLE_MAPS_DIR_BASE}${encodeURIComponent(query)}`
}

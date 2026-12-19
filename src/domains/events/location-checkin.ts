import { toDateOnly, todayDateOnly } from '@/src/core/lib/dates'
import { haversineKm, parseCoord, type LatLng } from '@/src/core/lib/geo'

/**
 * Default geofence radius around a venue for show-day check-in (500 meters).
 */
export const VENUE_CHECKIN_RADIUS_KM = 0.5

/**
 * Returns true when `eventDate` falls on the current calendar day in the app
 * timezone (Argentina).
 */
export function isShowDay(eventDate: string, now: Date = new Date()): boolean {
  return toDateOnly(eventDate) === todayDateOnly(now)
}

/**
 * Parses venue coordinates into a `LatLng` pair, returning `null` if either
 * coordinate is missing, non-finite, or out of range.
 */
export function parseVenueCoords(
  venue?: { lat?: unknown; lng?: unknown } | null,
): LatLng | null {
  if (!venue) return null
  const lat = parseCoord(venue.lat, 'lat')
  const lng = parseCoord(venue.lng, 'lng')
  if (lat === null || lng === null) return null
  return { lat, lng }
}

/**
 * Returns true when `userLocation` is within `radiusKm` of `venueLocation`.
 */
export function isWithinVenueRadius(
  userLocation: LatLng,
  venueLocation: LatLng,
  radiusKm: number = VENUE_CHECKIN_RADIUS_KM,
): boolean {
  return haversineKm(userLocation, venueLocation) <= radiusKm
}

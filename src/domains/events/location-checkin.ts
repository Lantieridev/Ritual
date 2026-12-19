import { toDateOnly, todayDateOnly } from '@/src/core/lib/dates'
import { haversineKm, parseCoord, type LatLng } from '@/src/core/lib/geo'

/**
 * Default geofence radius around a venue for show-day location check-in.
 */
export const DEFAULT_CHECKIN_RADIUS_METERS = 300

/**
 * Returns true when `userCoords` is within `radiusMeters` of `venueCoords`.
 */
export function isWithinVenueRadius(
  userCoords: LatLng,
  venueCoords: LatLng,
  radiusMeters: number = DEFAULT_CHECKIN_RADIUS_METERS
): boolean {
  if (radiusMeters <= 0) return false
  const distanceMeters = haversineKm(userCoords, venueCoords) * 1000
  return distanceMeters <= radiusMeters
}

/**
 * Returns true when `eventDate` falls on today's calendar day in the app timezone.
 */
export function isShowDay(eventDate: string, now: Date = new Date()): boolean {
  return toDateOnly(eventDate) === todayDateOnly(now)
}

/**
 * Returns parsed venue coordinates when location check-in can be offered
 * (show day + valid venue coordinates), or null otherwise.
 */
export function canOfferLocationCheckin(
  eventDate: string,
  venueLat: unknown,
  venueLng: unknown,
  now: Date = new Date()
): LatLng | null {
  if (!isShowDay(eventDate, now)) return null
  const lat = parseCoord(venueLat, 'lat')
  const lng = parseCoord(venueLng, 'lng')
  if (lat === null || lng === null) return null
  return { lat, lng }
}

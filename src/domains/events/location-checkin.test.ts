import { describe, it, expect } from 'vitest'
import {
  VENUE_CHECKIN_RADIUS_KM,
  isShowDay,
  isWithinVenueRadius,
  parseVenueCoords,
} from './location-checkin'

describe('location-checkin', () => {
  describe('parseVenueCoords', () => {
    it('returns LatLng when lat and lng are valid numbers', () => {
      expect(parseVenueCoords({ lat: -34.5453, lng: -58.4498 })).toEqual({
        lat: -34.5453,
        lng: -58.4498,
      })
    })

    it('returns null when venue is null or undefined', () => {
      expect(parseVenueCoords(null)).toBeNull()
      expect(parseVenueCoords(undefined)).toBeNull()
    })

    it('returns null when lat or lng is missing or out of range', () => {
      expect(parseVenueCoords({ lat: null, lng: -58.4498 })).toBeNull()
      expect(parseVenueCoords({ lat: -34.5453, lng: undefined })).toBeNull()
      expect(parseVenueCoords({ lat: 95, lng: -58.4498 })).toBeNull()
      expect(parseVenueCoords({ lat: -34.5453, lng: 185 })).toBeNull()
    })
  })

  describe('isShowDay', () => {
    it('returns true when eventDate is on the same calendar day in Argentina', () => {
      const now = new Date('2026-05-10T18:00:00-03:00')
      expect(isShowDay('2026-05-10T21:00:00-03:00', now)).toBe(true)
    })

    it('returns false when eventDate is in the past or future', () => {
      const now = new Date('2026-05-10T18:00:00-03:00')
      expect(isShowDay('2026-05-09T21:00:00-03:00', now)).toBe(false)
      expect(isShowDay('2026-05-11T21:00:00-03:00', now)).toBe(false)
    })
  })

  describe('isWithinVenueRadius', () => {
    const monumental = { lat: -34.5453, lng: -58.4498 }

    it('returns true when user is at the venue', () => {
      expect(isWithinVenueRadius(monumental, monumental)).toBe(true)
    })

    it('returns true when user is within the default radius', () => {
      // ~200m away
      const nearby = { lat: -34.547, lng: -58.4498 }
      expect(isWithinVenueRadius(nearby, monumental)).toBe(true)
    })

    it('returns false when user is outside the default radius', () => {
      // ~2km away
      const far = { lat: -34.565, lng: -58.4498 }
      expect(isWithinVenueRadius(far, monumental)).toBe(false)
    })

    it('respects a custom radiusKm', () => {
      const oneKmAway = { lat: -34.5543, lng: -58.4498 }
      expect(isWithinVenueRadius(oneKmAway, monumental, VENUE_CHECKIN_RADIUS_KM)).toBe(false)
      expect(isWithinVenueRadius(oneKmAway, monumental, 1.5)).toBe(true)
    })
  })
})

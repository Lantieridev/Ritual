import { describe, it, expect } from 'vitest'
import {
  DEFAULT_CHECKIN_RADIUS_METERS,
  isWithinVenueRadius,
  isShowDay,
  canOfferLocationCheckin,
} from './location-checkin'

describe('location-checkin', () => {
  const lunaPark = { lat: -34.602, lng: -58.3685 }

  describe('isWithinVenueRadius', () => {
    it('returns true when user is at the exact venue coordinates', () => {
      expect(isWithinVenueRadius(lunaPark, lunaPark)).toBe(true)
    })

    it('returns true when user is within the default 300m radius', () => {
      // ~111m north of Luna Park
      const nearby = { lat: -34.601, lng: -58.3685 }
      expect(isWithinVenueRadius(nearby, lunaPark)).toBe(true)
    })

    it('returns false when user is outside the default 300m radius', () => {
      // ~1.1km north of Luna Park
      const far = { lat: -34.592, lng: -58.3685 }
      expect(isWithinVenueRadius(far, lunaPark)).toBe(false)
    })

    it('respects a custom radius in meters', () => {
      // ~555m north
      const halfKm = { lat: -34.597, lng: -58.3685 }
      expect(isWithinVenueRadius(halfKm, lunaPark, 300)).toBe(false)
      expect(isWithinVenueRadius(halfKm, lunaPark, 1000)).toBe(true)
    })

    it('returns false when radius is zero or negative', () => {
      expect(isWithinVenueRadius(lunaPark, lunaPark, 0)).toBe(false)
      expect(isWithinVenueRadius(lunaPark, lunaPark, -100)).toBe(false)
    })

    it('uses 300m as the default radius', () => {
      expect(DEFAULT_CHECKIN_RADIUS_METERS).toBe(300)
    })
  })

  describe('isShowDay', () => {
    it('returns true when eventDate matches today in Argentina timezone', () => {
      const now = new Date('2026-05-10T18:00:00-03:00')
      expect(isShowDay('2026-05-10', now)).toBe(true)
    })

    it('returns false for past or future dates', () => {
      const now = new Date('2026-05-10T18:00:00-03:00')
      expect(isShowDay('2026-05-09', now)).toBe(false)
      expect(isShowDay('2026-05-11', now)).toBe(false)
    })
  })

  describe('canOfferLocationCheckin', () => {
    const now = new Date('2026-05-10T18:00:00-03:00')

    it('returns parsed venue coordinates on show day when coordinates are valid', () => {
      expect(canOfferLocationCheckin('2026-05-10', -34.602, -58.3685, now)).toEqual({
        lat: -34.602,
        lng: -58.3685,
      })
    })

    it('returns null when it is not show day', () => {
      expect(canOfferLocationCheckin('2026-05-11', -34.602, -58.3685, now)).toBeNull()
    })

    it('returns null when venue coordinates are missing or invalid', () => {
      expect(canOfferLocationCheckin('2026-05-10', null, -58.3685, now)).toBeNull()
      expect(canOfferLocationCheckin('2026-05-10', -34.602, null, now)).toBeNull()
      expect(canOfferLocationCheckin('2026-05-10', 999, -58.3685, now)).toBeNull()
    })
  })
})

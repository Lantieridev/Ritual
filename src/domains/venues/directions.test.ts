import { describe, expect, it } from 'vitest'
import { buildVenueDirectionsUrl } from './directions'

describe('buildVenueDirectionsUrl', () => {
  it('uses coordinates when lat and lng are present', () => {
    const url = buildVenueDirectionsUrl({
      name: 'Niceto Club',
      city: 'Buenos Aires',
      lat: -34.5889,
      lng: -58.4305,
    })

    expect(url).toBe('https://www.google.com/maps/dir/?api=1&destination=-34.5889,-58.4305')
  })

  it('uses venue name only when coordinates and city are missing', () => {
    const url = buildVenueDirectionsUrl({
      name: 'Niceto Club',
      city: null,
      lat: null,
      lng: null,
    })

    expect(url).toBe('https://www.google.com/maps/dir/?api=1&destination=Niceto%20Club')
  })

  it('uses venue name plus city when coordinates are missing', () => {
    const url = buildVenueDirectionsUrl({
      name: 'Niceto Club',
      city: 'Buenos Aires',
    })

    expect(url).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=Niceto%20Club%2C%20Buenos%20Aires',
    )
  })

  it('encodes special characters in venue name and city', () => {
    const url = buildVenueDirectionsUrl({
      name: 'Café & Bar #1',
      city: 'São Paulo',
    })

    expect(url).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=Caf%C3%A9%20%26%20Bar%20%231%2C%20S%C3%A3o%20Paulo',
    )
  })

  it('returns null when venue data is missing or empty', () => {
    expect(buildVenueDirectionsUrl(null)).toBeNull()
    expect(buildVenueDirectionsUrl(undefined)).toBeNull()
    expect(buildVenueDirectionsUrl({})).toBeNull()
    expect(buildVenueDirectionsUrl({ name: '   ', city: '' })).toBeNull()
    expect(buildVenueDirectionsUrl({ lat: -34.5889, lng: null })).toBeNull()
  })
})

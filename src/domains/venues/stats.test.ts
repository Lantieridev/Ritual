import { describe, expect, it } from 'vitest'
import { buildVenueMapLinks, computeVenueStats } from './stats'

describe('venues/stats', () => {
  it('computeVenueStats counts total shows, attended shows, and top artists', () => {
    const stats = computeVenueStats([
      {
        id: 'e1',
        attendance: [{ status: 'went' }],
        lineups: [{ artists: { name: 'Divididos' } }, { artists: { name: 'Las Pelotas' } }],
      },
      {
        id: 'e2',
        attendance: [{ status: 'interested' }],
        lineups: [{ artists: { name: 'Divididos' } }],
      },
      {
        id: 'e3',
        attendance: [],
        lineups: [{ artists: { name: 'La Renga' } }],
      },
    ])

    expect(stats.totalShows).toBe(3)
    expect(stats.attendedShows).toBe(1)
    expect(stats.topArtists[0]).toEqual({ name: 'Divididos', count: 2 })
  })

  it('buildVenueMapLinks uses lat/lng when available without requiring an API key', () => {
    const links = buildVenueMapLinks({
      name: 'Estadio Obras',
      address: 'Av. del Libertador 7395',
      lat: -34.5453,
      lng: -58.4622,
    })

    expect(links.hasCoordinates).toBe(true)
    expect(links.googleMapsUrl).toContain('-34.5453,-58.4622')
    expect(links.openStreetMapUrl).toContain('-34.5453')
  })

  it('buildVenueMapLinks falls back to address query when coordinates are missing', () => {
    const links = buildVenueMapLinks({
      name: 'Niceto Club',
      address: 'Niceto Vega 5510',
      lat: null,
      lng: null,
    })

    expect(links.hasCoordinates).toBe(false)
    expect(links.googleMapsUrl).toContain('Niceto')
    expect(links.openStreetMapUrl).toBeNull()
  })
})

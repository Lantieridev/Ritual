import { describe, it, expect } from 'vitest'
import { aggregateEventStats, festivalSeenAsEvents } from '@/src/domains/stats/aggregate'

// Esta lógica vivía duplicada en app/wrapped/page.tsx con su propia
// implementación de conteo — ahora getPersonalStats y Wrapped llaman a esta
// misma función, cada uno con la lista de eventos que ya filtró (todo el
// historial vs. solo el año seleccionado). Separada de stats/data.ts (que sí
// toca la DB) para que se pueda importar y testear sin arrastrar
// 'server-only' (ver comentario en aggregate.ts).
describe('aggregateEventStats', () => {
  it('counts unique artists/venues and sorts top lists by show count', () => {
    const result = aggregateEventStats([
      { lineups: [{ artists: { name: 'Bandalos Chinos' } }], venues: { name: 'Niceto', city: 'CABA', country: 'AR' }, rating: 4 },
      { lineups: [{ artists: { name: 'Bandalos Chinos' } }], venues: { name: 'Niceto', city: 'CABA', country: 'AR' }, rating: 3 },
      { lineups: [{ artists: { name: 'Usted Señálemelo' } }], venues: { name: 'Groove', city: 'CABA', country: 'AR' }, rating: null },
    ])

    expect(result.uniqueArtists).toBe(2)
    expect(result.uniqueVenues).toBe(2)
    expect(result.uniqueCities).toEqual(['CABA'])
    expect(result.topArtists[0]).toEqual({ name: 'Bandalos Chinos', count: 2 })
    expect(result.topVenues[0]).toEqual({ name: 'Niceto', city: 'CABA', count: 2 })
  })

  it('averages only the rated events, rounded to one decimal', () => {
    const result = aggregateEventStats([
      { rating: 4 },
      { rating: 5 },
      { rating: null },
    ])

    expect(result.averageRating).toBe(4.5)
    expect(result.totalRated).toBe(2)
  })

  it('returns null averageRating and zero counts for an empty list', () => {
    const result = aggregateEventStats([])

    expect(result.averageRating).toBeNull()
    expect(result.totalRated).toBe(0)
    expect(result.uniqueArtists).toBe(0)
    expect(result.topArtists).toEqual([])
    expect(result.topCities).toEqual([])
    expect(result.artistDiscovery).toEqual({ firstTime: 0, repeat: 0 })
  })

  it('ignores events with no venue/lineup instead of throwing', () => {
    const result = aggregateEventStats([{ rating: 5 }, { lineups: null, venues: null, rating: null }])

    expect(result.uniqueArtists).toBe(0)
    expect(result.uniqueVenues).toBe(0)
    expect(result.totalRated).toBe(1)
  })

  // Issue #8: el clima queda "enchufable" acá para que una futura tarjeta de
  // Wrapped ("fuiste a N shows bajo la lluvia") no tenga que reimplementar
  // el conteo — solo resolver `weather` por evento antes de llamar a esta función.
  it('counts rainy shows only among events that carry weather data', () => {
    const result = aggregateEventStats([
      { rating: 5, weather: { isRain: true } },
      { rating: 4, weather: { isRain: false } },
      { rating: 3, weather: null },
      { rating: 2 }, // sin weather en absoluto (caller que todavía no lo resuelve)
    ])

    expect(result.rainyShows).toBe(1)
    expect(result.totalWithWeather).toBe(2)
  })

  it('defaults rainyShows/totalWithWeather to 0 when no event carries weather', () => {
    const result = aggregateEventStats([{ rating: 5 }, { rating: 4 }])

    expect(result.rainyShows).toBe(0)
    expect(result.totalWithWeather).toBe(0)
  })

  // Issue #56: un B2B ya viaja como dos filas de lineup independientes
  // (misma fila de events, dos artist_id distintos) — esta función itera por
  // fila, así que ya contaba ambos artistas del B2B sin ningún cambio de
  // código. Este test fija esa garantía como regresión explícita, tal como
  // pide el criterio de aceptación del issue.
  // Issue #62: reducción de daños.
  it('counts ear protection only among shows that answered the question', () => {
    const result = aggregateEventStats([
      { rating: 5, usedEarProtection: true },
      { rating: 4, usedEarProtection: true },
      { rating: 3, usedEarProtection: false },
      { rating: 2, usedEarProtection: null },
      { rating: 1 }, // nunca contestó
    ])

    expect(result.earProtectionShows).toBe(2)
    expect(result.totalWithEarProtectionAnswer).toBe(3)
  })

  it('defaults earProtectionShows/totalWithEarProtectionAnswer to 0 when nobody answered', () => {
    const result = aggregateEventStats([{ rating: 5 }, { rating: 4 }])

    expect(result.earProtectionShows).toBe(0)
    expect(result.totalWithEarProtectionAnswer).toBe(0)
  })

  it('computes first-time vs repeat artist ratio for one show and multiple shows', () => {
    const single = aggregateEventStats([
      { lineups: [{ artists: { name: 'Divididos' } }], venues: { name: 'Obras', city: 'CABA', country: 'AR' } },
    ])
    expect(single.artistDiscovery).toEqual({ firstTime: 1, repeat: 0 })

    const multiple = aggregateEventStats([
      { lineups: [{ artists: { name: 'Divididos' } }] },
      { lineups: [{ artists: { name: 'Divididos' } }] },
      { lineups: [{ artists: { name: 'Las Pelotas' } }] },
      { lineups: [{ artists: { name: 'Divididos' } }] },
    ])
    expect(multiple.artistDiscovery).toEqual({ firstTime: 2, repeat: 2 })
  })

  it('computes topCities sorted by count desc with alphabetical tie-breaking and ignores missing cities', () => {
    const result = aggregateEventStats([
      { venues: { name: 'Niceto', city: 'CABA', country: 'AR' } },
      { venues: { name: 'Groove', city: 'CABA', country: 'AR' } },
      { venues: { name: 'Quality', city: 'Córdoba', country: 'AR' } },
      { venues: { name: 'Teatro Opera', city: 'La Plata', country: 'AR' } },
      { venues: { name: 'Unknown', city: null, country: 'AR' } },
      { venues: { name: 'NoCity' } },
    ])

    expect(result.topCities).toEqual([
      { name: 'CABA', count: 2 },
      { name: 'Córdoba', count: 1 },
      { name: 'La Plata', count: 1 },
    ])
  })

  it('counts every artist in a B2B set for uniqueArtists/topArtists, not just one', () => {
    const result = aggregateEventStats([
      {
        lineups: [{ artists: { name: 'Sasha' } }, { artists: { name: 'John Digweed' } }],
        venues: { name: 'Crobar', city: 'CABA', country: 'AR' },
        rating: 5,
      },
    ])

    expect(result.uniqueArtists).toBe(2)
    expect(result.topArtists).toEqual(
      expect.arrayContaining([
        { name: 'Sasha', count: 1 },
        { name: 'John Digweed', count: 1 },
      ])
    )
  })

  it('groups shows by country with their distinct cities, biggest country first', () => {
    const result = aggregateEventStats([
      { venues: { name: 'Luna Park', city: 'CABA', country: 'Argentina' } },
      { venues: { name: 'Niceto', city: 'CABA', country: 'Argentina' } },
      { venues: { name: 'Teatro Vorterix', city: 'La Plata', country: 'Argentina' } },
      { venues: { name: 'Arena Central', city: 'Santiago', country: 'Chile' } },
      { venues: { name: 'Sin país', city: 'Montevideo', country: null } },
      { venues: null },
    ])

    expect(result.countries).toEqual([
      { name: 'Argentina', count: 3, cities: ['CABA', 'La Plata'] },
      { name: 'Chile', count: 1, cities: ['Santiago'] },
    ])
  })

  it('returns no countries for an empty list', () => {
    expect(aggregateEventStats([]).countries).toEqual([])
  })
})

describe('festivalSeenAsEvents', () => {
    it('counts a festival-seen artist like a show for that artist', () => {
        const events = festivalSeenAsEvents([{ name: 'Divididos', eventId: 'd1', date: '2026-02-14' }], new Set())
        const agg = aggregateEventStats([{ lineups: [{ artists: { name: 'Divididos' } }] }, ...events])
        expect(agg.topArtists).toEqual([{ name: 'Divididos', count: 2 }])
        expect(agg.uniqueArtists).toBe(1)
    })

    it('skips sightings whose day is already an attended event', () => {
        const events = festivalSeenAsEvents(
            [
                { name: 'Divididos', eventId: 'd1', date: '2026-02-14' },
                { name: 'Babasonicos', eventId: 'd2', date: '2026-02-15' },
                { name: 'Sin dia', eventId: null, date: '2026-02-15' },
            ],
            new Set(['d1'])
        )
        expect(events.map((e) => e.lineups![0].artists!.name)).toEqual(['Babasonicos', 'Sin dia'])
    })
})

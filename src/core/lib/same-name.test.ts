import { describe, expect, it } from 'vitest'
import { isSameName } from './same-name'

describe('isSameName', () => {
  it('ignores case, accents and punctuation', () => {
    expect(isSameName('Babasonicos', 'Babasónicos')).toBe(true)
    expect(isSameName('él mató a un policía motorizado', 'El Mató A Un Policia Motorizado')).toBe(true)
    expect(isSameName('AC/DC', 'ACDC')).toBe(true)
  })

  it('rejects a different band that a search returns first', () => {
    expect(isSameName('Las Pelotas', 'Las Pastillas del Abuelo')).toBe(false)
    expect(isSameName('Divididos', 'Divididos Tributo')).toBe(false)
  })

  it('never matches names with nothing to compare', () => {
    expect(isSameName('!!', '??')).toBe(false)
  })
})

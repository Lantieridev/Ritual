import { describe, it, expect } from 'vitest'
import {
  DEFAULT_CURRENCY,
  SUPPORTED_CURRENCIES,
  groupTotalsByCurrency,
  normalizeCurrency,
} from './currencies'

describe('currencies', () => {
  it('defaults to ARS when currency is missing or invalid', () => {
    expect(normalizeCurrency(undefined)).toBe(DEFAULT_CURRENCY)
    expect(normalizeCurrency(null)).toBe('ARS')
    expect(normalizeCurrency('')).toBe('ARS')
    expect(normalizeCurrency('invalid')).toBe('ARS')
  })

  it('normalizes valid 3-letter ISO currency codes', () => {
    expect(normalizeCurrency('usd')).toBe('USD')
    expect(normalizeCurrency('EUR')).toBe('EUR')
    expect(SUPPORTED_CURRENCIES).toContain('USD')
  })

  it('groups totals by currency without mixing them', () => {
    const totals = groupTotalsByCurrency([
      { amount: 15000, currency: 'ARS' },
      { amount: 20, currency: 'USD' },
      { amount: 5000 }, // legacy row without currency -> ARS
      { amount: 30, currency: 'USD' },
    ])

    expect(totals).toEqual([
      { currency: 'ARS', total: 20000 },
      { currency: 'USD', total: 50 },
    ])
  })
})

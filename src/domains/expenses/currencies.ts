export const DEFAULT_CURRENCY = 'ARS' as const

export const SUPPORTED_CURRENCIES = [
  'ARS',
  'USD',
  'EUR',
  'BRL',
  'CLP',
  'UYU',
  'MXN',
  'GBP',
] as const

export type CurrencyCode = (typeof SUPPORTED_CURRENCIES)[number]

const ISO_CURRENCY_RE = /^[A-Z]{3}$/

export function normalizeCurrency(raw?: string | null): string {
  const trimmed = raw?.trim().toUpperCase()
  if (!trimmed || !ISO_CURRENCY_RE.test(trimmed)) {
    return DEFAULT_CURRENCY
  }
  return trimmed
}

export function groupTotalsByCurrency(
  items: Array<{ amount: number; currency?: string | null }>
): Array<{ currency: string; total: number }> {
  const totals = new Map<string, number>()
  for (const item of items) {
    const code = normalizeCurrency(item.currency)
    totals.set(code, (totals.get(code) ?? 0) + item.amount)
  }
  return Array.from(totals.entries()).map(([currency, total]) => ({ currency, total }))
}

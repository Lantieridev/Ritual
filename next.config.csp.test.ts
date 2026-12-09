import { afterEach, describe, it, expect, vi } from 'vitest'

async function scriptSrcs(nodeEnv: string) {
  vi.stubEnv('NODE_ENV', nodeEnv)
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co')
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'anon-key')
  vi.resetModules()
  const { default: config } = await import('./next.config')
  const loaded = (config as { default?: unknown }).default ?? config
  const rules = await (loaded as { headers: () => Promise<{ headers: { key: string; value: string }[] }[]> }).headers()
  return rules
    .flatMap((rule) => rule.headers)
    .filter((header) => header.key === 'Content-Security-Policy')
    .map((header) => header.value.split('; ').find((directive) => directive.startsWith('script-src')))
}

describe('Content-Security-Policy script-src', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('does not allow unsafe-eval in production', async () => {
    const directives = await scriptSrcs('production')
    expect(directives.length).toBeGreaterThan(0)
    for (const directive of directives) expect(directive).not.toContain("'unsafe-eval'")
  })

  it('keeps unsafe-eval in development', async () => {
    for (const directive of await scriptSrcs('development')) expect(directive).toContain("'unsafe-eval'")
  })
})

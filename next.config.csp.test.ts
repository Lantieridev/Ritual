import { afterEach, describe, it, expect, vi } from 'vitest'
import { buildCspHeader } from './src/core/lib/csp'

async function configCspHeaders(nodeEnv: string) {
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
}

describe('Content-Security-Policy', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('does not set static unsafe-inline CSP in next.config.ts', async () => {
    const headers = await configCspHeaders('production')
    expect(headers).toHaveLength(0)
  }, 15000)

  it('uses per-request nonce and strict-dynamic without unsafe-inline or unsafe-eval in production', () => {
    const csp = buildCspHeader('test-nonce-123', { isDev: false })
    const scriptSrc = csp.split('; ').find((d) => d.startsWith('script-src'))
    expect(scriptSrc).toBeDefined()
    expect(scriptSrc).toContain("'nonce-test-nonce-123'")
    expect(scriptSrc).toContain("'strict-dynamic'")
    expect(scriptSrc).not.toContain("'unsafe-inline'")
    expect(scriptSrc).not.toContain("'unsafe-eval'")
  })

  it('keeps unsafe-eval and unsafe-inline in development', () => {
    const csp = buildCspHeader('test-nonce-123', { isDev: true })
    const scriptSrc = csp.split('; ').find((d) => d.startsWith('script-src'))
    expect(scriptSrc).toContain("'unsafe-eval'")
    expect(scriptSrc).toContain("'unsafe-inline'")
  })
})

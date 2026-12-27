import { describe, expect, it, vi } from 'vitest'
import sitemap from './sitemap'
import robots from './robots'

describe('SEO sitemap and robots', () => {
  it('sitemap excludes noindex event pages and includes root URL', async () => {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://ritual-red-xi.vercel.app')
    const entries = await sitemap()
    expect(entries.length).toBeGreaterThanOrEqual(5)
    expect(entries[0].url).toBe('https://ritual-red-xi.vercel.app')
    expect(entries.some((e) => e.url.includes('/events/'))).toBe(false)
    vi.unstubAllEnvs()
  })

  function rulesFor(agent: string) {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://ritual-red-xi.vercel.app')
    const config = robots()
    vi.unstubAllEnvs()
    const rules = Array.isArray(config.rules) ? config.rules : [config.rules]
    const match = rules.find((rule) =>
      ([] as string[]).concat(rule.userAgent ?? []).includes(agent)
    )
    return { config, match }
  }

  it('references the sitemap', () => {
    expect(rulesFor('*').config.sitemap).toBe('https://ritual-red-xi.vercel.app/sitemap.xml')
  })

  it('lets search engines read event pages so their noindex header is seen', () => {
    const { match } = rulesFor('*')
    expect(match?.allow).toBe('/')
    expect(([] as string[]).concat(match?.disallow ?? [])).not.toContain('/events/')
  })

  it('keeps crawlers out of private and API routes', () => {
    const disallow = ([] as string[]).concat(rulesFor('*').match?.disallow ?? [])
    for (const path of ['/api/', '/admin', '/auth/', '/profile', '/agenda', '/wishlist']) {
      expect(disallow).toContain(path)
    }
  })

  it('blocks AI training and SEO scraper bots from the whole site', () => {
    for (const agent of ['GPTBot', 'CCBot', 'ClaudeBot', 'Bytespider', 'AhrefsBot']) {
      expect(rulesFor(agent).match?.disallow).toBe('/')
    }
  })

  it('does not block regular search engines', () => {
    expect(rulesFor('Googlebot').match).toBeUndefined()
    expect(rulesFor('Bingbot').match).toBeUndefined()
  })

  it('sends noindex on login and account recovery pages', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co')
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'anon-key')
    vi.resetModules()
    const { default: config } = await import('../next.config')
    const loaded = (config as { default?: unknown }).default ?? config
    const rules = await (
      loaded as { headers: () => Promise<{ source: string; headers: { key: string; value: string }[] }[]> }
    ).headers()
    vi.unstubAllEnvs()
    for (const source of ['/login/:path*', '/signup', '/forgot-password', '/reset-password']) {
      const rule = rules.find((r) => r.source === source)
      expect(rule?.headers).toContainEqual({ key: 'X-Robots-Tag', value: 'noindex, nofollow' })
    }
  })
})

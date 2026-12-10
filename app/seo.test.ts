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

  it('robots disallows /events/ and references sitemap', () => {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://ritual-red-xi.vercel.app')
    const config = robots()
    expect(config.sitemap).toBe('https://ritual-red-xi.vercel.app/sitemap.xml')
    expect(config.rules).toEqual({
      userAgent: '*',
      allow: '/',
      disallow: '/events/',
    })
    vi.unstubAllEnvs()
  })
})

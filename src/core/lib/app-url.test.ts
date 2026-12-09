import { describe, expect, it } from 'vitest'
import { getAppBaseUrl } from './app-url'

describe('getAppBaseUrl', () => {
  it('prefers NEXT_PUBLIC_APP_URL and strips trailing slashes', () => {
    expect(
      getAppBaseUrl({
        NEXT_PUBLIC_APP_URL: 'https://ritual.app/',
        VERCEL_PROJECT_PRODUCTION_URL: 'ritual.vercel.app',
      })
    ).toBe('https://ritual.app')
  })

  it('falls back to VERCEL_PROJECT_PRODUCTION_URL with https://', () => {
    expect(
      getAppBaseUrl({
        VERCEL_PROJECT_PRODUCTION_URL: 'ritual.vercel.app',
        VERCEL_URL: 'ritual-abc.vercel.app',
      })
    ).toBe('https://ritual.vercel.app')
  })

  it('falls back to VERCEL_URL with https://', () => {
    expect(
      getAppBaseUrl({
        VERCEL_URL: 'ritual-abc.vercel.app',
      })
    ).toBe('https://ritual-abc.vercel.app')
  })

  it('falls back to http://localhost:3000 when no env var is set', () => {
    expect(getAppBaseUrl({})).toBe('http://localhost:3000')
  })
})

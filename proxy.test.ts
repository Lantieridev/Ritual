import { describe, it, expect } from 'vitest'
import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server'
import { config } from './proxy'

const matches = (url: string) => unstable_doesMiddlewareMatch({ config, url })

describe('proxy matcher', () => {
  it.each(['/events/abc.png', '/profile/x.svg', '/api/graphql.jpg', '/favicon.icox', '/serwistx'])(
    'runs on the dynamic path %s',
    (url) => expect(matches(url)).toBe(true),
  )

  it.each([
    '/_next/static/chunk.js',
    '/favicon.ico',
    '/serwist/sw.js',
    '/manifest.webmanifest',
    '/file.svg',
    '/icons/icon-192.png',
    '/demo/a.jpg',
    '/tickets/a.webp',
  ])('skips the static asset %s', (url) => expect(matches(url)).toBe(false))
})

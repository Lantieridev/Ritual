import { MetadataRoute } from 'next'

import { getAppBaseUrl } from '@/src/core/lib/app-url'

/**
 * Crawlers that collect content for AI training or SEO databases. They bring
 * no visitors and spend our serverless and database quota, so they are kept
 * out of the whole site. robots.txt only binds well-behaved bots.
 */
export const BLOCKED_BOTS = [
  'GPTBot',
  'ChatGPT-User',
  'OAI-SearchBot',
  'ClaudeBot',
  'Claude-Web',
  'anthropic-ai',
  'CCBot',
  'Google-Extended',
  'Applebot-Extended',
  'Bytespider',
  'Amazonbot',
  'meta-externalagent',
  'FacebookBot',
  'PerplexityBot',
  'cohere-ai',
  'Diffbot',
  'Omgilibot',
  'ImagesiftBot',
  'Timpibot',
  'AhrefsBot',
  'SemrushBot',
  'MJ12bot',
  'DotBot',
  'PetalBot',
  'DataForSeoBot',
  'BLEXBot',
]

/**
 * Signed-in and technical routes: they redirect to login, show an empty
 * personal screen, or serve JSON, so crawling them only wastes requests.
 * Event pages are not listed: they send `X-Robots-Tag: noindex`, and a
 * crawler has to be allowed in to read it.
 */
export const PRIVATE_PATHS = [
  '/api/',
  '/admin',
  '/auth/',
  '/dev',
  '/profile',
  '/agenda',
  '/notificaciones',
  '/coleccion',
  '/wrapped',
  '/expenses',
  '/stats',
  '/modo-recital',
  '/wishlist',
  '/~offline',
]

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getAppBaseUrl()

  return {
    rules: [
      { userAgent: BLOCKED_BOTS, disallow: '/' },
      { userAgent: '*', allow: '/', disallow: PRIVATE_PATHS },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  }
}

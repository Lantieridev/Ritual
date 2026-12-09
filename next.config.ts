import type { NextConfig } from 'next'
import { withSentryConfig } from '@sentry/nextjs'
import { validateEnv } from './src/core/lib/env'

// Fail fast at build/start time if required env vars are missing
validateEnv()

// ─── Security Headers ─────────────────────────────────────────────────────────
// Applied to every response. Adjust CSP as new external resources are added.
const securityHeaders = [
  // Prevent clickjacking
  { key: 'X-Frame-Options', value: 'DENY' },
  // Prevent MIME-type sniffing
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  // Control referrer info sent to third parties
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // Disable unused browser features
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  },
  // Force HTTPS (1 year, include subdomains)
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=31536000; includeSubDomains',
  },
  // Content Security Policy
  // - default-src 'self': only load resources from same origin by default
  // - script-src: allow Next.js inline scripts (nonces would be better but require middleware)
  // - img-src: allow Spotify and Last.fm image CDNs
  // - connect-src: allow Supabase API calls and Sentry error ingestion from the browser
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      // 'unsafe-eval' is only for React Refresh in development; hydration only needs 'unsafe-inline'.
      `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''}`,
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data: blob: https://i.scdn.co https://lastfm.freetls.fastly.net https://s1.ticketm.net https://images.sk-static.com https://upload.wikimedia.org https://thumb.wikimedia.org https://cdn-images.dzcdn.net https://live.staticflickr.com https://*.supabase.co",
      `connect-src 'self' ${process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''} https://accounts.spotify.com https://api.spotify.com https://*.ingest.sentry.io https://*.sentry.io`,
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; '),
  },
]

// Pages with personal data that should not be indexed
const noIndexHeaders = [
  ...securityHeaders,
  { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
]

/**
 * El talón 3D vive en public/tickets/ y TicketEmbed lo monta como iframe
 * same-origin. `X-Frame-Options: DENY` bloquea el framing incluso desde el
 * propio origen, así que con los headers globales el iframe respondía 200 y
 * el navegador lo descartaba con ERR_BLOCKED_BY_RESPONSE: el talón quedaba
 * en negro dentro de la app, sin error visible en consola, aunque la misma
 * URL abierta directo funcionara. Se afloja a same-origin sólo en esta ruta;
 * el resto del sitio sigue con DENY.
 */
const ticketEmbedHeaders = securityHeaders.map((header) => {
  if (header.key === 'X-Frame-Options') {
    return { key: 'X-Frame-Options', value: 'SAMEORIGIN' }
  }
  if (header.key === 'Content-Security-Policy') {
    return { ...header, value: header.value.replace("frame-ancestors 'none'", "frame-ancestors 'self'") }
  }
  return header
})

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    remotePatterns: [
      // Spotify artist images
      { protocol: 'https', hostname: 'i.scdn.co' },
      // Last.fm artist images
      { protocol: 'https', hostname: 'lastfm.freetls.fastly.net' },
      // Ticketmaster event images
      { protocol: 'https', hostname: 's1.ticketm.net' },
      // Setlist.fm static images
      { protocol: 'https', hostname: 'images.sk-static.com' },
      // Wikipedia / Wikimedia placeholders
      { protocol: 'https', hostname: 'upload.wikimedia.org' },
      { protocol: 'https', hostname: 'thumb.wikimedia.org' },
      // Deezer artist images (fallback source that needs no API key)
      { protocol: 'https', hostname: 'cdn-images.dzcdn.net' },
      { protocol: 'https', hostname: 'live.staticflickr.com' },
      // Supabase Storage (artist photos uploaded manually)
      { protocol: 'https', hostname: '*.supabase.co' },
    ],
  },

  // On Vercel the worker is a static file (scripts/publish-service-worker.mjs); the rewrite
  // runs before the /serwist/[path] route, which cannot load @serwist/turbopack there.
  async rewrites() {
    if (!process.env.VERCEL) return []
    return {
      beforeFiles: [
        { source: '/serwist/sw.js', destination: '/serwist-static/sw.js' },
        { source: '/serwist/sw.js.map', destination: '/serwist-static/sw.js.map' },
      ],
      afterFiles: [],
      fallback: [],
    }
  },

  async headers() {
    return [
      // Apply security headers to all routes
      {
        source: '/(.*)',
        headers: securityHeaders,
      },
      // The worker is served as a static file on Vercel (scripts/publish-service-worker.mjs),
      // so the header the route used to set has to come from here.
      {
        source: '/serwist/:path*',
        headers: [{ key: 'Service-Worker-Allowed', value: '/' }],
      },
      // El talón 3D se embebe como iframe same-origin; va después de la regla
      // global para que su X-Frame-Options pise al DENY heredado.
      {
        source: '/tickets/:path*',
        headers: ticketEmbedHeaders,
      },
      // No-index for personal/private pages
      {
        source: '/stats',
        headers: noIndexHeaders,
      },
      {
        source: '/events/:path*',
        headers: noIndexHeaders,
      },
      {
        source: '/expenses/:path*',
        headers: noIndexHeaders,
      },
    ]
  },
}

export default withSentryConfig(nextConfig, {
  // Suppress warning logs when DSN or auth token is not provided
  silent: true,
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  widenClientFileUpload: true,
})

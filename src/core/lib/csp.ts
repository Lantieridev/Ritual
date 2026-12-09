export interface CspOptions {
  isDev?: boolean
  frameAncestors?: "'none'" | "'self'"
  supabaseUrl?: string
}

export function buildCspHeader(nonce: string, options: CspOptions = {}): string {
  const isDev = options.isDev ?? process.env.NODE_ENV === 'development'
  const frameAncestors = options.frameAncestors ?? "'none'"
  const supabaseUrl = options.supabaseUrl ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''

  const scriptSrc = isDev
    ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
    : `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`

  return [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob: https://i.scdn.co https://lastfm.freetls.fastly.net https://s1.ticketm.net https://images.sk-static.com https://upload.wikimedia.org https://thumb.wikimedia.org https://cdn-images.dzcdn.net https://live.staticflickr.com https://*.supabase.co",
    `connect-src 'self' ${supabaseUrl} https://accounts.spotify.com https://api.spotify.com https://*.ingest.sentry.io https://*.sentry.io`,
    `frame-ancestors ${frameAncestors}`,
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ')
}

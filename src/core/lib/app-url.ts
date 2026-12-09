function normalizeUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '')
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  return `https://${trimmed}`
}

export function getAppBaseUrl(
  env: Record<string, string | undefined> = process.env
): string {
  const explicit = env.NEXT_PUBLIC_APP_URL?.trim() || env.NEXT_PUBLIC_SITE_URL?.trim()
  if (explicit) return normalizeUrl(explicit)

  const vercelProd = env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
  if (vercelProd) return normalizeUrl(vercelProd)

  const vercelPreview = env.VERCEL_URL?.trim()
  if (vercelPreview) return normalizeUrl(vercelPreview)

  return 'http://localhost:3000'
}

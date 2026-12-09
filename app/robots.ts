import { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://ritual.vercel.app'

  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: '/events/',
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  }
}

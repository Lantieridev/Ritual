import { MetadataRoute } from 'next'

import { getAppBaseUrl } from '@/src/core/lib/app-url'

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getAppBaseUrl()

  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: '/events/',
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  }
}

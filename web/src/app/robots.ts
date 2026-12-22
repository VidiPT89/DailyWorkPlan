import type { MetadataRoute } from 'next'
import { siteUrl } from '@/lib/mail'

export const dynamic = 'force-dynamic'
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: ['/', '/api/images/', '/api/public/*/card'], disallow: ['/api/', '/app$'] }, sitemap: `${siteUrl()}/sitemap.xml` }
}

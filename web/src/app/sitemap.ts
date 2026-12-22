import type { MetadataRoute } from 'next'
import { siteUrl } from '@/lib/mail'
import { listedPages } from '@/lib/public'

export const dynamic = 'force-dynamic'
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return ['', '/privacy', ...(await listedPages()).map((b) => `/${b.slug}`)].map((path) => ({ url: `${siteUrl()}${path}` }))
}

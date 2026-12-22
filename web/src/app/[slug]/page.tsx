import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { PublicBooking } from '@/components/PublicBooking'
import { ApiError } from '@/lib/http'
import { siteUrl } from '@/lib/mail'
import { businessBySlug, publicPage, visitToRepeat } from '@/lib/public'

const load = cache(async (slug: string) => {
  try {
    return await publicPage(await businessBySlug(slug))
  } catch (error) {
    if (error instanceof ApiError) notFound()
    throw error
  }
})

export async function generateMetadata({ params }: PageProps<'/[slug]'>): Promise<Metadata> {
  const { business } = await load((await params).slug)
  const description = business.about.slice(0, 160) || undefined
  return {
    title: business.name, description, alternates: { canonical: `/${business.slug}` }, robots: business.isDemo ? { index: false } : undefined,
    openGraph: { title: business.name, description, type: 'website', url: `/${business.slug}`, images: [{ url: `/api/public/${business.slug}/card`, width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image' },
  }
}

export default async function Page({ params, searchParams }: PageProps<'/[slug]'>) {
  const page = await load((await params).slug)
  const { again } = await searchParams
  const repeat = typeof again === 'string' ? await visitToRepeat(again, page) : null
  const { name, slug, phone, address, about } = page.business
  const cover = page.images.find((i) => i.kind === 'cover')
  // Lets search engines show the business with its address and phone.
  const data = {
    '@context': 'https://schema.org', '@type': 'LocalBusiness', name, url: `${siteUrl()}/${slug}`, description: about || undefined, telephone: phone || undefined,
    address: address || undefined, image: cover && `${siteUrl()}/api/images/${cover.id}`,
  }
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />
      <PublicBooking page={page} repeat={repeat} now={new Date().toISOString()} />
    </>
  )
}

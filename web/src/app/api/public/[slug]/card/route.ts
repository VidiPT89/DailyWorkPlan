import sharp from 'sharp'
import { CARD, drawCard } from '@/lib/card'
import { one } from '@/lib/db'
import { route } from '@/lib/http'
import { translate } from '@/lib/i18n'
import { colour } from '@/lib/palette'
import { businessBySlug } from '@/lib/public'

/** Shown when the link of a business is shared. JPEG and small, because some apps ignore WebP and heavy files. */
export const GET = route<{ slug: string }>(async (_, { slug }) => {
  const business = await businessBySlug(slug)
  const cover = await one<{ data: Buffer }>("select data from images where business_id = $1 and kind = 'cover'", [business.id])
  if (!cover) return drawCard(business.name, translate(business.locale, 'shareText'), colour(business.accent).light)
  const photo = await sharp(cover.data).resize(CARD.width, CARD.height, { fit: 'cover' }).jpeg({ quality: 78, mozjpeg: true }).toBuffer()
  return new Response(new Uint8Array(photo), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=3600' } })
})

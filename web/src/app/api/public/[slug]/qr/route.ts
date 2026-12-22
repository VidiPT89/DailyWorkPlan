import QRCode from 'qrcode'
import { route } from '@/lib/http'
import { siteUrl } from '@/lib/mail'
import { businessBySlug } from '@/lib/public'

/** A picture for the door or the counter that opens the booking page. */
export const GET = route<{ slug: string }>(async (_, { slug }) => {
  const business = await businessBySlug(slug)
  const png = await QRCode.toBuffer(`${siteUrl()}/${business.slug}`, { width: 1024, margin: 3, errorCorrectionLevel: 'M' })
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png', 'Content-Disposition': `inline; filename="${business.slug}-qr.png"`, 'Cache-Control': 'public, max-age=3600' } })
})

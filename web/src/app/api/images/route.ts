import { requireBusiness } from '@/lib/auth'
import { one, transaction } from '@/lib/db'
import { ApiError, limit, route } from '@/lib/http'
import { listImages, MAX_GALLERY, preparePicture } from '@/lib/images'
import { imageKind } from '@/lib/schemas'

export const GET = route(async (request) => ({ images: await listImages((await requireBusiness(request)).id) }))

/** The body is the image file itself. A new cover or logo replaces the old one. */
export const POST = route(async (request) => {
  const { id } = await requireBusiness(request)
  await limit(`images:${id}`, 100, 60)
  const kind = imageKind.parse(new URL(request.url).searchParams.get('kind'))
  const picture = await preparePicture(request, kind)
  await transaction(async (db) => {
    await db.query('select 1 from businesses where id = $1 for update', [id])
    if (kind !== 'gallery') await db.query('delete from images where business_id = $1 and kind = $2', [id, kind])
    const { next, count } = (await one<{ next: number; count: number }>(
      `select coalesce(max(position), 0) + 1 as next, count(*)::int as count from images where business_id = $1 and kind = 'gallery'`, [id], db))!
    if (kind === 'gallery' && count >= MAX_GALLERY) throw new ApiError(409, 'gallery_full')
    await db.query('insert into images (business_id, kind, position, width, height, data) values ($1,$2,$3,$4,$5,$6)', [id, kind, next, picture.width, picture.height, picture.data])
  })
  return { images: await listImages(id) }
})

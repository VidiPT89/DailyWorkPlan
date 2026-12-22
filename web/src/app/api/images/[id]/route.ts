import { requireBusiness } from '@/lib/auth'
import { one } from '@/lib/db'
import { ApiError, route, uuid } from '@/lib/http'
import { listImages } from '@/lib/images'

/** Public: these pictures are shown on the booking page. They never change, a new upload gets a new address. */
export const GET = route<{ id: string }>(async (_, { id }) => {
  const picture = await one<{ data: Buffer }>('select data from images where id = $1', [uuid(id)])
  if (!picture) throw new ApiError(404, 'not_found')
  return new Response(new Uint8Array(picture.data), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=31536000, immutable' } })
})

export const DELETE = route<{ id: string }>(async (request, { id }) => {
  const business = await requireBusiness(request)
  if (!(await one('delete from images where business_id = $1 and id = $2 returning id', [business.id, uuid(id)]))) throw new ApiError(404, 'not_found')
  return { images: await listImages(business.id) }
})

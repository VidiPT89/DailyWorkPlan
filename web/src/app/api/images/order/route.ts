import { z } from 'zod'
import { requireBusiness } from '@/lib/auth'
import { pool } from '@/lib/db'
import { body, route } from '@/lib/http'
import { listImages } from '@/lib/images'

export const PUT = route(async (request) => {
  const { id } = await requireBusiness(request)
  const order = await body(request, z.array(z.uuid()).max(50))
  await pool().query(
    `update images i set position = o.position from unnest($2::uuid[]) with ordinality as o(id, position) where i.id = o.id and i.business_id = $1 and i.kind = 'gallery'`, [id, order])
  return { images: await listImages(id) }
})

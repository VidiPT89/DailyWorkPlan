import { requireBusiness } from '@/lib/auth'
import { SERVICE_COLUMNS } from '@/lib/bookings'
import { one } from '@/lib/db'
import { ApiError, body, route, uuid } from '@/lib/http'
import { serviceSchema } from '@/lib/schemas'

export const PUT = route<{ id: string }>(async (request, { id }) => {
  const business = await requireBusiness(request)
  const s = await body(request, serviceSchema)
  const service = await one(
    `update services set name = $3, duration_minutes = $4, price_cents = $5, active = $6 where business_id = $1 and id = $2 returning ${SERVICE_COLUMNS}`,
    [business.id, uuid(id), s.name, s.durationMinutes, s.priceCents, s.active])
  if (!service) throw new ApiError(404, 'not_found')
  return { service }
})

/** Past bookings keep their own copy of the service name and price. */
export const DELETE = route<{ id: string }>(async (request, { id }) => {
  const business = await requireBusiness(request)
  if (!(await one('delete from services where business_id = $1 and id = $2 returning id', [business.id, uuid(id)]))) throw new ApiError(404, 'not_found')
})

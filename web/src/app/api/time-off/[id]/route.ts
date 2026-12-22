import { requireBusiness } from '@/lib/auth'
import { closuresOf } from '@/lib/bookings'
import { one } from '@/lib/db'
import { ApiError, route, uuid } from '@/lib/http'

export const DELETE = route<{ id: string }>(async (request, { id }) => {
  const business = await requireBusiness(request)
  if (!(await one('delete from time_off where business_id = $1 and id = $2 returning id', [business.id, uuid(id)]))) throw new ApiError(404, 'not_found')
  return closuresOf(business)
})

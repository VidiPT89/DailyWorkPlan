import { requireBusiness } from '@/lib/auth'
import { ApiError, route } from '@/lib/http'
import { statsFor } from '@/lib/stats'

/** ?days=7, 30 or 90 */
export const GET = route(async (request) => {
  const business = await requireBusiness(request)
  const days = Number(new URL(request.url).searchParams.get('days'))
  if (![7, 30, 90].includes(days)) throw new ApiError(400, 'invalid')
  return statsFor(business, days)
})

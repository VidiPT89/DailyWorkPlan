import { findServices, slotsFor } from '@/lib/bookings'
import { ApiError, clientIp, limit, route, uuid } from '@/lib/http'
import { businessBySlug } from '@/lib/public'
import { isDate } from '@/lib/time'

/** ?date=YYYY-MM-DD&service=<id>, or several ids separated by commas. */
export const GET = route<{ slug: string }>(async (request, { slug }) => {
  await limit(`slots:${clientIp(request)}`, 600, 10)
  const query = new URL(request.url).searchParams
  const date = query.get('date') ?? ''
  if (!isDate(date)) throw new ApiError(400, 'invalid')
  const business = await businessBySlug(slug)
  const services = await findServices(business.id, (query.get('service') ?? '').split(',').map(uuid), true)
  return slotsFor(business, { date, duration: services.durationMinutes, serviceIds: services.ids, staffId: query.get('staff') && uuid(query.get('staff')!) })
})

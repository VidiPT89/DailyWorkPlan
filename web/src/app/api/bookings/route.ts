import { requireBusiness } from '@/lib/auth'
import { BOOKING_COLUMNS, createBooking, findServices } from '@/lib/bookings'
import { rows } from '@/lib/db'
import { ApiError, body, route } from '@/lib/http'
import { chosenServices, ownerBookingSchema } from '@/lib/schemas'
import { findStaff } from '@/lib/staff'
import { addDays, isDate, zonedToUtc } from '@/lib/time'
import type { Booking } from '@/lib/types'

/** ?from=YYYY-MM-DD&to=YYYY-MM-DD, both days included, in the business time zone. */
export const GET = route(async (request) => {
  const business = await requireBusiness(request)
  const query = new URL(request.url).searchParams
  const from = query.get('from') ?? ''
  const to = query.get('to') ?? from
  if (!isDate(from) || !isDate(to) || to < from || to > addDays(from, 62)) throw new ApiError(400, 'invalid')
  return {
    bookings: await rows<Booking>(
      `select ${BOOKING_COLUMNS} from bookings k where k.business_id = $1 and k.starts_at < $3 and k.starts_at > $2::timestamptz - interval '32 days' and k.ends_at > $2 and k.status <> 'cancelled' order by k.starts_at`,
      [business.id, zonedToUtc(from, 0, business.timezone), zonedToUtc(addDays(to, 1), 0, business.timezone)]),
  }
})

/** The owner may book outside opening hours. Overlaps are still refused by the database. */
export const POST = route(async (request) => {
  const business = await requireBusiness(request)
  const input = await body(request, ownerBookingSchema)
  const base = { startsAt: input.startsAt, note: input.note, source: 'manual' as const, locale: business.locale, staffId: await findStaff(business.id, input.staffId) }
  if (input.kind === 'block') {
    const length = input.endsAt.getTime() - input.startsAt.getTime()
    if (length <= 0 || length > 31 * 86_400_000) throw new ApiError(400, 'invalid')
    return createBooking(business, { ...base, services: null, endsAt: input.endsAt, name: '', email: '', phone: '' }, input.repeat)
  }
  const services = await findServices(business.id, chosenServices(input))
  return createBooking(business, {
    ...base, services, endsAt: new Date(input.startsAt.getTime() + services.durationMinutes * 60_000), name: input.name, email: input.email, phone: input.phone,
  }, input.repeat)
})

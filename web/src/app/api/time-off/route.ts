import { requireBusiness } from '@/lib/auth'
import { closuresOf } from '@/lib/bookings'
import { one } from '@/lib/db'
import { ApiError, body, route } from '@/lib/http'
import { timeOffSchema } from '@/lib/schemas'
import { findStaff } from '@/lib/staff'
import { addDays, zonedToUtc } from '@/lib/time'

export const GET = route(async (request) => closuresOf(await requireBusiness(request)))

/** Bookings already made on those days stay. Their number is returned so the owner can deal with them. */
export const POST = route(async (request) => {
  const business = await requireBusiness(request)
  const input = await body(request, timeOffSchema)
  if (input.staffId) await findStaff(business.id, input.staffId)
  const added = await one(
    `insert into time_off (business_id, starts_on, ends_on, note, staff_id) select $1, $2, $3, $4, $5 where (select count(*) from time_off where business_id = $1) < 200 returning id`,
    [business.id, input.startsOn, input.endsOn, input.note, input.staffId])
  if (!added) throw new ApiError(409, 'invalid')
  const { count } = (await one<{ count: number }>(
    `select count(*)::int as count from bookings where business_id = $1 and kind = 'booking' and status = 'confirmed' and starts_at > now() and starts_at >= $2 and starts_at < $3 and ($4::uuid is null or staff_id = $4)`,
    [business.id, zonedToUtc(input.startsOn, 0, business.timezone), zonedToUtc(addDays(input.endsOn, 1), 0, business.timezone), input.staffId]))!
  return { ...(await closuresOf(business)), conflicts: count }
})

import { requireBusiness } from '@/lib/auth'
import { BOOKING_COLUMNS, cancelFollowing } from '@/lib/bookings'
import { one } from '@/lib/db'
import { ApiError, body, route, uuid } from '@/lib/http'
import { sendBookingEmail } from '@/lib/mail'
import { bookingPatchSchema } from '@/lib/schemas'
import { findStaff } from '@/lib/staff'
import type { Booking } from '@/lib/types'

export const PATCH = route<{ id: string }>(async (request, { id }) => {
  const business = await requireBusiness(request)
  const patch = await body(request, bookingPatchSchema)
  const booking = await one<Booking & { moved: boolean }>(
    `with old as (select id, starts_at from bookings where business_id = $1 and id = $2 and status <> 'cancelled' for update)
     update bookings k set status = coalesce($3, k.status), starts_at = coalesce($4::timestamptz, k.starts_at),
       ends_at = coalesce($4::timestamptz, k.starts_at) + (k.ends_at - k.starts_at),
       reminder_sent_at = case when $4::timestamptz is null or $4::timestamptz = k.starts_at then k.reminder_sent_at end,
       hour_reminder_sent_at = case when $4::timestamptz is null or $4::timestamptz = k.starts_at then k.hour_reminder_sent_at end,
       scheduled_at = case when $4::timestamptz is null or $4::timestamptz = k.starts_at then k.scheduled_at else now() end,
       -- Someone has to take a booking that is moved after its person left the team.
       staff_id = coalesce($5, k.staff_id, case when $4::timestamptz is not null then (select id from staff where business_id = $1 order by created_at limit 1) end)
     from old where k.id = old.id
     returning ${BOOKING_COLUMNS}, old.starts_at <> k.starts_at as moved`,
    [business.id, uuid(id), patch.status ?? null, patch.startsAt ?? null, patch.staffId ? await findStaff(business.id, patch.staffId) : null])
  if (!booking) throw new ApiError(404, 'not_found')
  const { moved, ...result } = booking
  const later = patch.following && patch.status === 'cancelled' && result.seriesId ? await cancelFollowing(business.id, result) : []
  if (result.kind === 'booking') {
    if (result.status === 'cancelled') await sendBookingEmail('cancelled', id, later)
    else if (moved) await sendBookingEmail('moved', id)
  }
  return { booking: result }
})

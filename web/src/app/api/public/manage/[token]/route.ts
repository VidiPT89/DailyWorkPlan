import { moveOnline } from '@/lib/bookings'
import { one, pool } from '@/lib/db'
import { ApiError, body, clientIp, limit, route } from '@/lib/http'
import { notifyOwner, sendBookingEmail } from '@/lib/mail'
import { bookingByToken } from '@/lib/public'
import { manageSchema } from '@/lib/schemas'

export const POST = route<{ token: string }>(async (request, { token }) => {
  await limit(`manage:${clientIp(request)}`, 30, 60)
  const input = await body(request, manageSchema)
  const found = await bookingByToken(token)
  if (found && input.action === 'stop') {
    await pool().query('update bookings set rebook_ok = false where business_id = $1 and customer_email = $2', [found.business.id, found.booking.email])
    return
  }
  if (found?.booking.state !== 'open' || input.action === 'stop') throw new ApiError(409, 'cannot_cancel')
  const { business, booking } = found
  if (input.action === 'move') {
    await moveOnline(business, booking, input.startsAt)
  } else if (!(await one(
    `update bookings set status = 'cancelled' where id = $1 and status = 'confirmed' and starts_at > now() + make_interval(mins => $2) returning id`,
    [booking.id, business.cancelNotice]))) throw new ApiError(409, 'cannot_cancel')
  const kind = input.action === 'move' ? 'moved' : 'cancelled'
  await sendBookingEmail(kind, booking.id)
  await notifyOwner(kind, booking.id)
})

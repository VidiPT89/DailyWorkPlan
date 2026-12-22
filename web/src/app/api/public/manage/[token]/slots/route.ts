import { slotsFor } from '@/lib/bookings'
import { ApiError, route } from '@/lib/http'
import { bookingByToken } from '@/lib/public'
import { isDate } from '@/lib/time'

export const GET = route<{ token: string }>(async (request, { token }) => {
  const date = new URL(request.url).searchParams.get('date') ?? ''
  if (!isDate(date)) throw new ApiError(400, 'invalid')
  const found = await bookingByToken(token)
  if (found?.booking.state !== 'open') throw new ApiError(409, 'cannot_cancel')
  return slotsFor(found.business, { date, duration: found.booking.minutes, staffId: found.booking.staffId, moving: found.booking.id, skip: found.booking.startsAt })
})

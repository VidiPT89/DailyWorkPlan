import { ApiError, route } from '@/lib/http'
import { calendarFile } from '@/lib/ics'
import { siteUrl } from '@/lib/mail'
import { bookingByToken } from '@/lib/public'

export const GET = route<{ token: string }>(async (_, { token }) => {
  const found = await bookingByToken(token)
  if (!found || found.booking.state === 'cancelled') throw new ApiError(404, 'not_found')
  const { business, booking } = found
  const file = calendarFile({
    id: booking.id, start: booking.startsAt, end: booking.endsAt, title: `${booking.service}, ${business.name}`, location: business.address, url: `${siteUrl()}/manage/${token}`,
  })
  return new Response(file, { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'inline; filename="booking.ics"', 'Cache-Control': 'no-store' } })
})

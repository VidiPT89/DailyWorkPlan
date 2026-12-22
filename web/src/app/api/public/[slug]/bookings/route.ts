import { bookOnline, findServices } from '@/lib/bookings'
import { body, clientIp, limit, route } from '@/lib/http'
import { businessBySlug } from '@/lib/public'
import { chosenServices, publicBookingSchema } from '@/lib/schemas'
import { listStaff } from '@/lib/staff'

export const POST = route<{ slug: string }>(async (request, { slug }) => {
  await limit(`book:${clientIp(request)}`, 20, 60)
  const input = await body(request, publicBookingSchema)
  const { staffId, requestId, startsAt, name, email, phone, note, locale, rebook } = input
  // Every booking sends an email, so nobody can use this to flood someone else.
  await limit(`book-for:${email}`, 10, 60)
  const business = await businessBySlug(slug)
  const services = await findServices(business.id, chosenServices(input), true)
  const { booking, manageToken } = await bookOnline(business, services, { startsAt, staffId, requestId, name, email, phone, note, locale, rebook })
  const team = await listStaff(business.id)
  return { startsAt: booking.startsAt, serviceName: booking.serviceName, manageToken, staffName: team.length > 1 ? (team.find((s) => s.id === booking.staffId)?.name ?? null) : null }
})

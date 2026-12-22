import 'server-only'
import { BUSINESS_COLUMNS } from './auth'
import { closuresOf, listHours, listServices } from './bookings'
import { daysOffOf } from './closures'
import { one, rows } from './db'
import { ApiError } from './http'
import { listImages } from './images'
import { listStaff } from './staff'
import { localDate } from './time'
import type { Business } from './types'

export async function businessBySlug(slug: string): Promise<Business> {
  const business = await one<Business>(`select ${BUSINESS_COLUMNS} from businesses b where slug = $1`, [slug.toLowerCase()])
  if (!business) throw new ApiError(404, 'not_found')
  return business
}

const publicBusiness = ({ name, slug, area, timezone, locale, phone, address, contactEmail, about, accent, maxDays, cancelNotice, rebookEmail, isDemo }: Business) =>
  ({ name, slug, area, timezone, locale, phone, address, contactEmail, about, accent, maxDays, cancelNotice, rebookEmail, isDemo })

/** Pages that search engines may list. */
export const listedPages = () => rows<{ slug: string }>(
  'select slug from businesses b where not is_demo and exists (select 1 from services s where s.business_id = b.id and s.active) order by created_at limit 5000')

/** The sample page of each line of work, when there is one. */
export async function samplePages(): Promise<Record<string, string>> {
  return Object.fromEntries((await rows<{ area: string; slug: string }>('select area, slug from businesses where is_demo order by created_at')).map((b) => [b.area, b.slug]))
}

/** Only what a client needs to see. Reasons for days off stay private. */
export async function publicPage(business: Business) {
  const [services, hours, images, closures, team] = await Promise.all([listServices(business.id, true), listHours(business.id), listImages(business.id), closuresOf(business), listStaff(business.id)])
  const today = localDate(new Date(), business.timezone)
  return {
    business: publicBusiness(business), services, hours, images,
    staff: team.filter((s) => s.active).map(({ id, name, skips }) => ({ id, name, skips })),
    timeOff: daysOffOf(closures.timeOff, null).filter((r) => r.endsOn >= today).map(({ startsOn, endsOn }) => ({ startsOn, endsOn })),
    holidays: closures.holidays.filter((d) => d >= today),
  }
}
export type PublicPage = Awaited<ReturnType<typeof publicPage>>

/** What the private link in the emails gives access to. */
export async function bookingByToken(token: string) {
  const row = await one<Business & { bookingId: string; status: string; startsAt: Date; endsAt: Date; service: string; bookingLocale: 'en' | 'pt'; staffId: string | null; staff: string | null; serviceIds: string[]; customer: string; email: string; rebookOk: boolean }>(
    `select ${BUSINESS_COLUMNS}, k.id as "bookingId", k.status, k.starts_at as "startsAt", k.ends_at as "endsAt", k.service_name as service, k.locale as "bookingLocale",
       k.staff_id as "staffId", k.service_ids as "serviceIds", k.customer_name as customer, k.customer_email as email, k.rebook_ok as "rebookOk", case when (select count(*) from staff x where x.business_id = b.id) > 1 then s.name end as staff
     from bookings k join businesses b on b.id = k.business_id left join staff s on s.id = k.staff_id where k.manage_token = $1 and k.kind = 'booking'`, [token])
  if (!row) return null
  const { bookingId, status, startsAt, endsAt, service, bookingLocale, staffId, staff, serviceIds, customer, email, rebookOk, ...business } = row
  const state: 'open' | 'cancelled' | 'late' =
    status === 'cancelled' ? 'cancelled' : status === 'confirmed' && startsAt.getTime() - business.cancelNotice * 60_000 > Date.now() ? 'open' : 'late'
  return { business, booking: { id: bookingId, startsAt, endsAt, service, locale: bookingLocale, state, staffId, staff, serviceIds, customer, email, rebookOk, over: endsAt.getTime() < Date.now(), minutes: (endsAt.getTime() - startsAt.getTime()) / 60_000 } }
}

/** What the link to book again fills in. Without the phone, because emails get forwarded. */
export async function visitToRepeat(token: string, page: PublicPage) {
  const found = await bookingByToken(token)
  if (found?.business.slug !== page.business.slug) return null
  const { serviceIds, staffId, customer, email, rebookOk } = found.booking
  const still = serviceIds.filter((id) => page.services.some((s) => s.id === id))
  const person = page.staff.find((s) => s.id === staffId && !still.some((id) => s.skips.includes(id)))
  return { serviceIds: still, staffId: person?.id ?? '', name: customer, email, rebook: rebookOk }
}
export type Repeat = Awaited<ReturnType<typeof visitToRepeat>>

import 'server-only'
import { randomBytes, randomUUID } from 'node:crypto'
import { daysOffOf, isClosed, hasHolidays, nationalHolidays } from './closures'
import { one, pgCode, pool, rows, transaction, type Db } from './db'
import { ApiError } from './http'
import { sendBookingEmail } from './mail'
import { freeSlots } from './slots'
import { listStaff } from './staff'
import { addDays, localDate, localMinute, zonedToUtc } from './time'
import { MAX_SERVICES, PRIVACY_VERSION } from './rules'
import type { Basket, Booking, Business, Closures, Hours, Service, TimeOff } from './types'

export const SERVICE_COLUMNS = 'id, name, duration_minutes as "durationMinutes", price_cents as "priceCents", active'
/** Expects the bookings table to be aliased as k. */
export const BOOKING_COLUMNS = `k.id, k.kind, k.service_name as "serviceName", k.price_cents as "priceCents", k.customer_name as "customerName",
  k.customer_email as "customerEmail", k.customer_phone as "customerPhone", k.note, k.starts_at as "startsAt", k.ends_at as "endsAt", k.status, k.source, k.staff_id as "staffId", k.series_id as "seriesId"`

export const listHours = (businessId: string, db?: Db) =>
  rows<Hours>('select weekday, open_minute as open, close_minute as close from hours where business_id = $1 order by weekday, open_minute', [businessId], db)

export async function closuresOf(business: Business, db?: Db): Promise<Closures> {
  const timeOff = await rows<TimeOff>(
    `select id, starts_on::text as "startsOn", ends_on::text as "endsOn", note, staff_id as "staffId" from time_off where business_id = $1 order by starts_on`, [business.id], db)
  const year = Number(localDate(new Date(), business.timezone).slice(0, 4))
  const closed = business.closeHolidays && hasHolidays(business.timezone)
  return { timeOff, holidays: closed ? [year - 1, year, year + 1].flatMap(nationalHolidays) : [] }
}

export const listServices = (businessId: string, onlyActive = false) =>
  rows<Service>(`select ${SERVICE_COLUMNS} from services where business_id = $1 ${onlyActive ? 'and active' : ''} order by created_at`, [businessId])

type Wanted = {
  date: string; duration: number
  /** Only people who do all these services and take online bookings. */
  serviceIds?: string[]
  /** Only this person. */
  staffId?: string | null
  /** A booking being moved does not get in its own way. */
  moving?: string
  /** Not offered, such as the time a booking already has. */
  skip?: Date
}

/** Times a client can pick, for each person who could take the booking. */
const LOOK_AHEAD = 60
/** Reads everything once and answers for any day from `want.date` to `until`. */
async function calendar(business: Business, want: Wanted, until: string, db: Db = pool()): Promise<(date: string) => Map<string, Date[]>> {
  const { duration, serviceIds, staffId, moving } = want
  const now = new Date()
  const today = localDate(now, business.timezone)
  const last = addDays(today, business.maxDays)
  if (until < today || want.date > last) return () => new Map()
  const { timeOff, holidays } = await closuresOf(business, db)
  const team = (await listStaff(business.id, db)).filter((s) => (!staffId || s.id === staffId) && (!serviceIds || (s.active && !serviceIds.some((id) => s.skips.includes(id)))))
  const hours = await listHours(business.id, db)
  // The plain limits on starts_at let the index skip years of history: blocked time lasts at most 31 days.
  // Preparation time goes around bookings, not around blocked time.
  const busy = await rows<{ staffId: string; start: Date; end: Date }>(
    `select staff_id as "staffId", starts_at - gap as start, ends_at + gap as "end"
     from (select *, case when kind = 'booking' then make_interval(mins => $4) else interval '0' end as gap from bookings) k
     where business_id = $1 and status <> 'cancelled' and starts_at > $2::timestamptz - interval '32 days' and starts_at < $3::timestamptz + interval '1 day'
       and starts_at - gap < $3 and ends_at + gap > $2 and ($5::uuid is null or id <> $5)`,
    [business.id, zonedToUtc(want.date, 0, business.timezone), zonedToUtc(addDays(until, 1), 0, business.timezone), business.buffer, moving ?? null], db)
  const from = new Date(now.getTime() + business.minNotice * 60_000)
  return (date) => new Map(date < today || date > last ? [] : team.filter((s) => !isClosed(date, daysOffOf(timeOff, s.id), holidays)).map((s) => [
    s.id, freeSlots({ date, timeZone: business.timezone, duration, hours: s.hours ?? hours, busy: busy.filter((b) => b.staffId === s.id), now: from }),
  ]))
}

export async function slotsFor(business: Business, want: Wanted): Promise<{ slots: Date[]; next: string | null }> {
  const times = (day: Map<string, Date[]>) => [...new Set([...day.values()].flat().map(Number))].filter((t) => t !== want.skip?.getTime()).sort((a, b) => a - b).map((t) => new Date(t))
  const slots = times((await calendar(business, want, want.date))(want.date))
  if (slots.length) return { slots, next: null }
  // Nothing on this day: also say which is the next one with free times.
  const until = addDays(want.date, LOOK_AHEAD)
  const on = await calendar(business, want, until)
  let next = addDays(want.date, 1)
  while (next <= until && !times(on(next)).length) next = addDays(next, 1)
  return { slots, next: next <= until ? next : null }
}

/** One client at a time per business, so that the preparation time is respected even when two people book together. */
const lock = (business: Business, db: Db) => db.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [business.id])

/** Who is free at that time. With several people free, the one with fewer bookings that day. */
async function whoIsFree(business: Business, startsAt: Date, want: Omit<Wanted, 'date'>, db: Db): Promise<string> {
  const date = localDate(startsAt, business.timezone)
  const slots = (await calendar(business, { ...want, date }, date, db))(date)
  const free = [...slots].filter(([, times]) => times.some((s) => s.getTime() === startsAt.getTime())).map(([id]) => id)
  if (!free.length) throw new ApiError(409, 'slot_taken')
  const pick = await one<{ id: string }>(
    `select s.id from staff s left join bookings k on k.staff_id = s.id and k.kind = 'booking' and k.status <> 'cancelled' and k.starts_at >= $2 and k.starts_at < $3
     where s.id = any($1::uuid[]) group by s.id order by count(k.id), s.created_at limit 1`,
    [free, zonedToUtc(date, 0, business.timezone), zonedToUtc(addDays(date, 1), 0, business.timezone)], db)
  return pick!.id
}

/** Adds up the chosen services, in the order they were chosen. */
export async function findServices(businessId: string, wanted: string[], onlyActive = false): Promise<Basket> {
  const ids = [...new Set(wanted)]
  if (!ids.length || ids.length > MAX_SERVICES) throw new ApiError(400, 'invalid')
  const found = await rows<Service>(
    `select ${SERVICE_COLUMNS} from services where business_id = $1 and id = any($2::uuid[]) ${onlyActive ? 'and active' : ''} order by array_position($2::uuid[], id)`, [businessId, ids])
  if (found.length !== ids.length) throw new ApiError(404, 'not_found')
  return { ids, names: found.map((s) => s.name), durationMinutes: found.reduce((sum, s) => sum + s.durationMinutes, 0), priceCents: found.reduce((sum, s) => sum + s.priceCents, 0) }
}

type NewBooking = {
  services: Basket | null; startsAt: Date; endsAt: Date; name: string; email: string; phone: string; note: string
  source: 'online' | 'manual'; locale: string; staffId: string; requestId?: string
  /** The client accepts the email after the visit. */
  rebook?: boolean
  seriesId?: string
}

async function insertBooking(business: Business, input: NewBooking, db?: Db): Promise<{ booking: Booking; manageToken: string }> {
  const manageToken = randomBytes(24).toString('base64url')
  const online = input.source === 'online'
  const booking = (await one<Booking>(
    `insert into bookings as k (business_id, kind, service_ids, service_name, price_cents, customer_name, customer_email, customer_phone, note,
       starts_at, ends_at, source, locale, manage_token, consent_at, consent_version, staff_id, request_id, service_names, rebook_ok, series_id)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21) returning ${BOOKING_COLUMNS}`,
    [business.id, input.services ? 'booking' : 'block', input.services?.ids ?? [], input.services?.names.join(' + ') ?? '', input.services?.priceCents ?? 0,
      input.name, input.email, input.phone, input.note, input.startsAt, input.endsAt, input.source, input.locale, manageToken,
      online ? new Date() : null, online ? PRIVACY_VERSION : null, input.staffId, input.requestId ?? null, input.services?.names ?? [], input.rebook ?? false, input.seriesId ?? null], db,
  ))!
  return { booking, manageToken }
}

/** Added by the owner, who may book outside opening hours and rules. */
export async function createBooking(business: Business, input: NewBooking, repeat?: { weeks: number; times: number }) {
  const [first, minute] = [localDate(input.startsAt, business.timezone), localMinute(input.startsAt, business.timezone)]
  const length = input.endsAt.getTime() - input.startsAt.getTime()
  const seriesId = repeat && randomUUID()
  const closures = repeat && await closuresOf(business)
  const daysOff = closures && daysOffOf(closures.timeOff, input.staffId)
  const skipped: string[] = []
  const later: Date[] = []
  // All or none, except for the days that are taken or off, which are told to the owner.
  const booking = await transaction(async (db) => {
    const { booking } = await insertBooking(business, { ...input, seriesId }, db)
    for (let i = 1; i < (repeat?.times ?? 1); i++) {
      const date = addDays(first, i * 7 * repeat!.weeks)
      // The same time on the clock, also after the clock changes.
      const startsAt = zonedToUtc(date, minute, business.timezone)
      if (input.services && isClosed(date, daysOff!, closures!.holidays)) { skipped.push(date); continue }
      await db.query('savepoint next')
      try {
        await insertBooking(business, { ...input, startsAt, endsAt: new Date(startsAt.getTime() + length), seriesId }, db)
        later.push(startsAt)
      } catch (error) {
        if (pgCode(error) !== '23P01') throw error
        await db.query('rollback to savepoint next')
        skipped.push(date)
      }
    }
    return booking
  })
  if (booking.kind === 'booking') await sendBookingEmail('confirmed', booking.id, later)
  return { booking, skipped }
}

/** The ones after this in the same series that are still to happen. */
export async function cancelFollowing(businessId: string, booking: Booking): Promise<Date[]> {
  const gone = await rows<{ startsAt: Date }>(
    `update bookings set status = 'cancelled' where business_id = $1 and series_id = $2 and starts_at > $3 and status = 'confirmed' returning starts_at as "startsAt"`,
    [businessId, booking.seriesId, booking.startsAt])
  return gone.map((b) => b.startsAt).sort((a, b) => a.getTime() - b.getTime())
}

type OnlineBooking = Omit<NewBooking, 'services' | 'endsAt' | 'source' | 'staffId'> & { staffId?: string }

export async function bookOnline(business: Business, services: Basket, input: OnlineBooking) {
  const endsAt = new Date(input.startsAt.getTime() + services.durationMinutes * 60_000)
  const result = await transaction(async (db) => {
    await lock(business, db)
    // The same request again, for example after a lost connection: answer with the booking already made.
    const again = input.requestId && await one<Booking & { manageToken: string; serviceIds: string[] }>(
      `select ${BOOKING_COLUMNS}, k.manage_token as "manageToken", k.service_ids as "serviceIds" from bookings k where k.business_id = $1 and k.request_id = $2`, [business.id, input.requestId], db)
    if (again) {
      const { manageToken, serviceIds, ...booking } = again
      if (serviceIds.join() !== services.ids.join() || new Date(booking.startsAt).getTime() !== input.startsAt.getTime()) throw new ApiError(409, 'invalid')
      return { booking, manageToken, repeated: true }
    }
    const staffId = await whoIsFree(business, input.startsAt, { duration: services.durationMinutes, serviceIds: services.ids, staffId: input.staffId }, db)
    return { ...(await insertBooking(business, { ...input, services, endsAt, source: 'online', staffId }, db)), repeated: false }
  })
  if (!result.repeated) await sendBookingEmail('confirmed', result.booking.id)
  return result
}

/** Moved by the client. The duration and the person stay the same, even if the service has changed since. */
export async function moveOnline(business: Business, booking: { id: string; minutes: number; staffId: string | null }, startsAt: Date) {
  await transaction(async (db) => {
    await lock(business, db)
    const staffId = await whoIsFree(business, startsAt, { duration: booking.minutes, staffId: booking.staffId, moving: booking.id }, db)
    const moved = await one(
      `update bookings set ends_at = $2::timestamptz + (ends_at - starts_at), starts_at = $2, reminder_sent_at = null, hour_reminder_sent_at = null, scheduled_at = now(), staff_id = $4
       where id = $1 and status = 'confirmed' and starts_at > now() + make_interval(mins => $3) returning id`, [booking.id, startsAt, business.cancelNotice, staffId], db)
    if (!moved) throw new ApiError(409, 'cannot_cancel')
  })
}

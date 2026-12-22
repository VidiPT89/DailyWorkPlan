import 'server-only'
import { closuresOf, listHours } from './bookings'
import { daysOffOf, isClosed } from './closures'
import { one, rows } from './db'
import { listStaff } from './staff'
import { addDays, localDate, weekday, zonedToUtc } from './time'
import type { Business, Stats, Status } from './types'

const top = (names: string[]) => {
  const counts = new Map<string, number>()
  for (const n of names) counts.set(n, (counts.get(n) ?? 0) + 1)
  return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count)
}

/** The last days, today included. A new business starts counting on its first day. */
export async function statsFor(business: Business, length: number): Promise<Stats> {
  const tz = business.timezone
  const today = localDate(new Date(), tz)
  const { first } = (await one<{ first: Date }>(
    'select least(b.created_at, (select min(starts_at) from bookings where business_id = b.id)) as first from businesses b where id = $1', [business.id]))!
  const from = [addDays(today, 1 - length), localDate(first, tz)].sort()[1]
  const tomorrow = zonedToUtc(addDays(today, 1), 0, tz)
  const [list, team, hours, { timeOff, holidays }, next] = await Promise.all([
    rows<{ startsAt: Date; minutes: number; status: Status; cents: number; services: string[]; staffId: string | null }>(
      `select starts_at as "startsAt", (extract(epoch from ends_at - starts_at) / 60)::int as minutes, status, price_cents as cents, service_names as services, staff_id as "staffId"
       from bookings where business_id = $1 and kind = 'booking' and starts_at >= $2 and starts_at < $3`, [business.id, zonedToUtc(from, 0, tz), tomorrow]),
    listStaff(business.id), listHours(business.id), closuresOf(business),
    one<{ count: number }>(
      `select count(*)::int as count from bookings where business_id = $1 and kind = 'booking' and status = 'confirmed' and starts_at >= $2 and starts_at < $3`,
      [business.id, tomorrow, zonedToUtc(addDays(today, 8), 0, tz)]),
  ])
  const kept = list.filter((b) => b.status !== 'cancelled')
  const perDay = new Map<string, number>()
  for (const b of kept) { const d = localDate(b.startsAt, tz); perDay.set(d, (perDay.get(d) ?? 0) + 1) }
  const days: Stats['days'] = []
  let open = 0
  for (let date = from; date <= today; date = addDays(date, 1)) {
    days.push({ date, count: perDay.get(date) ?? 0 })
    for (const s of team) {
      if (!s.active || isClosed(date, daysOffOf(timeOff, s.id), holidays)) continue
      for (const h of s.hours ?? hours) if (h.weekday === weekday(date)) open += h.close - h.open
    }
  }
  const names = new Map(team.map((s) => [s.id, s.name]))
  return {
    from, days, bookings: kept.length, next7: next!.count,
    valueCents: kept.filter((b) => b.status !== 'no_show').reduce((sum, b) => sum + b.cents, 0),
    noShows: kept.filter((b) => b.status === 'no_show').length, cancelled: list.length - kept.length,
    occupancy: open ? Math.min(100, Math.round((kept.reduce((sum, b) => sum + b.minutes, 0) / open) * 100)) : null,
    services: top(kept.flatMap((b) => b.services)).slice(0, 5),
    staff: team.length > 1 ? top(kept.flatMap((b) => names.get(b.staffId ?? '') ?? [])) : [],
  }
}

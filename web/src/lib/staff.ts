import 'server-only'
import { one, rows, transaction, type Db } from './db'
import { ApiError } from './http'
import type { Hours, Staff } from './types'

const MAX_STAFF = 30

export async function listStaff(businessId: string, db?: Db): Promise<Staff[]> {
  const people = await rows<Staff & { ownHours: boolean }>(
    `select s.id, s.name, s.active, s.own_hours as "ownHours",
       coalesce((select json_agg(x.service_id) from staff_skips x where x.staff_id = s.id), '[]') as skips,
       coalesce((select json_agg(json_build_object('weekday', h.weekday, 'open', h.open_minute, 'close', h.close_minute) order by h.weekday, h.open_minute)
         from staff_hours h where h.staff_id = s.id), '[]') as hours
     from staff s where s.business_id = $1 order by s.created_at`, [businessId], db)
  return people.map(({ ownHours, ...s }) => ({ ...s, hours: ownHours ? s.hours : null }))
}

type Input = { name: string; active: boolean; skips: string[]; hours: Hours[] | null }

export async function saveStaff(businessId: string, id: string | null, input: Input) {
  await transaction(async (db) => {
    await db.query('select 1 from businesses where id = $1 for update', [businessId])
    const saved = id
      ? await one<{ id: string }>('update staff set name = $3, active = $4, own_hours = $5 where business_id = $1 and id = $2 returning id', [businessId, id, input.name, input.active, input.hours !== null], db)
      : await one<{ id: string }>(
        'insert into staff (business_id, name, active, own_hours) select $1, $2, $3, $4 where (select count(*) from staff where business_id = $1) < $5 returning id',
        [businessId, input.name, input.active, input.hours !== null, MAX_STAFF], db)
    if (!saved) throw id ? new ApiError(404, 'not_found') : new ApiError(409, 'team_full')
    await db.query('delete from staff_skips where staff_id = $1', [saved.id])
    await db.query('insert into staff_skips select $1, id from services where business_id = $2 and id = any($3::uuid[])', [saved.id, businessId, input.skips])
    await db.query('delete from staff_hours where staff_id = $1', [saved.id])
    for (const h of input.hours ?? []) await db.query('insert into staff_hours values ($1,$2,$3,$4)', [saved.id, h.weekday, h.open, h.close])
  })
}

/** Past bookings stay in the history, without a person. */
export async function removeStaff(businessId: string, id: string) {
  await transaction(async (db) => {
    // The same lock as online bookings, so nobody books with this person in the meantime.
    await db.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [businessId])
    const team = await rows<{ id: string }>('select id from staff where business_id = $1 for update', [businessId], db)
    if (!team.some((s) => s.id === id)) throw new ApiError(404, 'not_found')
    if (team.length === 1) throw new ApiError(409, 'last_staff')
    if (await one(`select 1 from bookings where staff_id = $1 and kind = 'booking' and status = 'confirmed' and ends_at > now() limit 1`, [id], db)) throw new ApiError(409, 'staff_has_bookings')
    await db.query(`delete from bookings where staff_id = $1 and kind = 'block'`, [id])
    await db.query('delete from staff where id = $1', [id])
  })
}

/** Someone from this business. Without a choice, the first person of the team. */
export async function findStaff(businessId: string, id?: string): Promise<string> {
  const found = await one<{ id: string }>('select id from staff where business_id = $1 and ($2::uuid is null or id = $2) order by created_at limit 1', [businessId, id ?? null])
  if (!found) throw new ApiError(404, 'not_found')
  return found.id
}

import { requireBusiness } from '@/lib/auth'
import { listHours } from '@/lib/bookings'
import { transaction } from '@/lib/db'
import { body, route } from '@/lib/http'
import { hoursSchema } from '@/lib/schemas'

export const GET = route(async (request) => ({ hours: await listHours((await requireBusiness(request)).id) }))

export const PUT = route(async (request) => {
  const { id } = await requireBusiness(request)
  const hours = await body(request, hoursSchema)
  await transaction(async (db) => {
    await db.query('select 1 from businesses where id = $1 for update', [id])
    await db.query('delete from hours where business_id = $1', [id])
    for (const h of hours) await db.query('insert into hours values ($1,$2,$3,$4)', [id, h.weekday, h.open, h.close])
  })
  return { hours: await listHours(id) }
})

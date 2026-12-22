import { requireBusiness } from '@/lib/auth'
import { listServices, SERVICE_COLUMNS } from '@/lib/bookings'
import { one } from '@/lib/db'
import { body, route } from '@/lib/http'
import { serviceSchema } from '@/lib/schemas'

export const GET = route(async (request) => ({ services: await listServices((await requireBusiness(request)).id) }))

export const POST = route(async (request) => {
  const { id } = await requireBusiness(request)
  const s = await body(request, serviceSchema)
  return {
    service: await one(
      `insert into services (business_id, name, duration_minutes, price_cents, active) values ($1,$2,$3,$4,$5) returning ${SERVICE_COLUMNS}`,
      [id, s.name, s.durationMinutes, s.priceCents, s.active]),
  }
})

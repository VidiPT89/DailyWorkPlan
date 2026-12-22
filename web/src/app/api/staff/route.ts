import { requireBusiness } from '@/lib/auth'
import { body, route } from '@/lib/http'
import { staffSchema } from '@/lib/schemas'
import { listStaff, saveStaff } from '@/lib/staff'

export const GET = route(async (request) => ({ staff: await listStaff((await requireBusiness(request)).id) }))

export const POST = route(async (request) => {
  const { id } = await requireBusiness(request)
  await saveStaff(id, null, await body(request, staffSchema))
  return { staff: await listStaff(id) }
})

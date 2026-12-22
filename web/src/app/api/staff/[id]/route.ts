import { requireBusiness } from '@/lib/auth'
import { body, route, uuid } from '@/lib/http'
import { staffSchema } from '@/lib/schemas'
import { listStaff, removeStaff, saveStaff } from '@/lib/staff'

export const PUT = route<{ id: string }>(async (request, { id }) => {
  const business = await requireBusiness(request)
  await saveStaff(business.id, uuid(id), await body(request, staffSchema))
  return { staff: await listStaff(business.id) }
})

export const DELETE = route<{ id: string }>(async (request, { id }) => {
  const business = await requireBusiness(request)
  await removeStaff(business.id, uuid(id))
  return { staff: await listStaff(business.id) }
})

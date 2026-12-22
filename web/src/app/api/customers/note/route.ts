import { requireBusiness } from '@/lib/auth'
import { saveCustomerNote } from '@/lib/customers'
import { body, route } from '@/lib/http'
import { customerNoteSchema } from '@/lib/schemas'

export const PUT = route(async (request) => {
  const { id } = await requireBusiness(request)
  const { note, ...who } = await body(request, customerNoteSchema)
  await saveCustomerNote(id, who, note)
})

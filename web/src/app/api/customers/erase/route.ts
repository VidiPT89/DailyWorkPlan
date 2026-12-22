import { requireBusiness } from '@/lib/auth'
import { eraseCustomer } from '@/lib/customers'
import { body, route } from '@/lib/http'
import { customerSchema } from '@/lib/schemas'

export const POST = route(async (request) => {
  const { id } = await requireBusiness(request)
  await eraseCustomer(id, await body(request, customerSchema))
})

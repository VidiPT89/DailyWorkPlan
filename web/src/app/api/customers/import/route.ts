import { requireBusiness } from '@/lib/auth'
import { importCustomers } from '@/lib/customers'
import { body, limit, route } from '@/lib/http'
import { importSchema } from '@/lib/schemas'

export const POST = route(async (request) => {
  const { id } = await requireBusiness(request)
  await limit(`import:${id}`, 30, 60)
  const { clients } = await body(request, importSchema, 1_000_000)
  return { added: await importCustomers(id, clients) }
})

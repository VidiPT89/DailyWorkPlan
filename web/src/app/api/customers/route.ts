import { z } from 'zod'
import { requireBusiness } from '@/lib/auth'
import { searchCustomers } from '@/lib/customers'
import { body, route } from '@/lib/http'

/** POST, not GET, so that names and emails never end up in addresses and logs. */
export const POST = route(async (request) => {
  const { id } = await requireBusiness(request)
  const { query } = await body(request, z.object({ query: z.string().trim().max(200).default('') }))
  return searchCustomers(id, query)
})

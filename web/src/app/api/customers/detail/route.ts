import { requireBusiness } from '@/lib/auth'
import { customerDetail } from '@/lib/customers'
import { body, route } from '@/lib/http'
import { customerSchema } from '@/lib/schemas'

export const POST = route(async (request) => customerDetail((await requireBusiness(request)).id, await body(request, customerSchema)))

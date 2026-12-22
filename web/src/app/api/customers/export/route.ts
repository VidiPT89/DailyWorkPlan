import { requireBusiness } from '@/lib/auth'
import { exportCustomer } from '@/lib/customers'
import { body, route } from '@/lib/http'
import { customerSchema } from '@/lib/schemas'

export const POST = route(async (request) => exportCustomer(await requireBusiness(request), await body(request, customerSchema)))

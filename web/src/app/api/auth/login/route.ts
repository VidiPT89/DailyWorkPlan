import { BUSINESS_COLUMNS, checkPassword, startSession } from '@/lib/auth'
import { one } from '@/lib/db'
import { ApiError, body, clientIp, limit, route } from '@/lib/http'
import { loginSchema } from '@/lib/schemas'
import type { Business } from '@/lib/types'

export const POST = route(async (request) => {
  await limit(`login:${clientIp(request)}`, 50, 15)
  const input = await body(request, loginSchema)
  await limit(`login:${clientIp(request)}:${input.email}`, 10, 15)
  await limit(`login:${input.email}`, 100, 60)
  const user = await one<{ id: string; password_hash: string }>('select id, password_hash from users where email = $1', [input.email])
  if (!(await checkPassword(input.password, user?.password_hash))) throw new ApiError(401, 'wrong_login')
  const business = await one<Business>(`select ${BUSINESS_COLUMNS} from businesses b where owner_id = $1`, [user!.id])
  return { business, ...(await startSession(request, user!.id)) }
})

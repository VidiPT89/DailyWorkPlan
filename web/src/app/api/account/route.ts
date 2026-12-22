import { z } from 'zod'
import { checkPassword, endSession, requireBusiness } from '@/lib/auth'
import { one, pool } from '@/lib/db'
import { ApiError, body, limit, route } from '@/lib/http'

/** Deletes the account and everything that belongs to it. */
export const DELETE = route(async (request) => {
  const business = await requireBusiness(request)
  const { password } = await body(request, z.object({ password: z.string().max(200) }))
  await limit(`delete:${business.ownerId}`, 10, 15)
  const user = await one<{ password_hash: string }>('select password_hash from users where id = $1', [business.ownerId])
  if (!(await checkPassword(password, user?.password_hash))) throw new ApiError(403, 'wrong_password')
  await endSession(request)
  await pool().query('delete from users where id = $1', [business.ownerId])
})

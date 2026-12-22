import { digest, hashPassword, startSession } from '@/lib/auth'
import { one, transaction } from '@/lib/db'
import { ApiError, body, clientIp, limit, route } from '@/lib/http'
import { resetSchema } from '@/lib/schemas'

/** Works once. Every device that was logged in has to log in again. */
export const POST = route(async (request) => {
  await limit(`reset:${clientIp(request)}`, 20, 60)
  const { token, password } = await body(request, resetSchema)
  const hash = await hashPassword(password)
  return transaction(async (db) => {
    const found = await one<{ user_id: string }>('delete from password_resets where token_hash = $1 and expires_at > now() returning user_id', [digest(token)], db)
    if (!found) throw new ApiError(410, 'link_expired')
    await db.query('update users set password_hash = $2 where id = $1', [found.user_id, hash])
    await db.query('delete from password_resets where user_id = $1', [found.user_id])
    await db.query('delete from sessions where user_id = $1', [found.user_id])
    return startSession(request, found.user_id, db)
  })
})

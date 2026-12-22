import { randomBytes } from 'node:crypto'
import { after } from 'next/server'
import { digest } from '@/lib/auth'
import { one, pool } from '@/lib/db'
import { body, clientIp, limit, route } from '@/lib/http'
import { sendResetEmail } from '@/lib/mail'
import { forgotSchema } from '@/lib/schemas'

/** Always answers the same, and as fast, so nobody learns which emails have an account. */
export const POST = route(async (request) => {
  await limit(`forgot:${clientIp(request)}`, 10, 60)
  const { email, locale } = await body(request, forgotSchema)
  await limit(`forgot:${email}`, 3, 60)
  after(async () => {
    const user = await one<{ id: string; businessId: string }>('select u.id, b.id as "businessId" from users u join businesses b on b.owner_id = u.id where u.email = $1', [email])
    if (!user) return
    const token = randomBytes(32).toString('base64url')
    await pool().query("insert into password_resets (token_hash, user_id, expires_at) values ($1, $2, now() + interval '1 hour')", [digest(token), user.id])
    await sendResetEmail({ businessId: user.businessId, email }, token, locale)
  })
})

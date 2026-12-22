import { randomInt } from 'node:crypto'
import { area } from '@/lib/areas'
import { BUSINESS_COLUMNS, hashPassword, startSession } from '@/lib/auth'
import { one, pgCode, transaction } from '@/lib/db'
import { ApiError, body, clientIp, limit, route } from '@/lib/http'
import { signupSchema } from '@/lib/schemas'
import { slugify } from '@/lib/slug'
import type { Business } from '@/lib/types'

export const POST = route(async (request) => {
  await limit(`signup:${clientIp(request)}`, 10, 60)
  const input = await body(request, signupSchema)
  const password = await hashPassword(input.password)
  const base = slugify(input.businessName)
  try {
    return await transaction(async (db) => {
      const user = (await one<{ id: string }>('insert into users (email, password_hash) values ($1, $2) returning id', [input.email, password], db))!
      const taken = await one('select 1 from businesses where slug = $1', [base], db)
      const slug = taken || base.length < 3 ? `${base || 'agenda'}-${randomInt(1000, 1_000_000)}` : base
      const business = (await one<Business>(
        `insert into businesses as b (owner_id, name, slug, area, timezone, locale) values ($1,$2,$3,$4,$5,$6) returning ${BUSINESS_COLUMNS}`,
        [user.id, input.businessName, slug, input.area, input.timezone, input.locale], db))!
      await db.query('insert into staff (business_id, name) values ($1, $2)', [business.id, input.businessName])
      for (const s of area(input.area).services) {
        await db.query('insert into services (business_id, name, duration_minutes, price_cents) values ($1,$2,$3,$4)', [business.id, s.name[input.locale], s.minutes, s.cents])
      }
      for (const weekday of [1, 2, 3, 4, 5]) {
        await db.query('insert into hours values ($1,$2,540,780), ($1,$2,840,1080)', [business.id, weekday])
      }
      return { business, ...(await startSession(request, user.id, db)) }
    })
  } catch (error) {
    if (pgCode(error) === '23505') throw new ApiError(409, (error as { constraint?: string }).constraint?.includes('email') ? 'email_taken' : 'try_again')
    throw error
  }
})

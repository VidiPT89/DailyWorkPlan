import 'server-only'
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { cookies } from 'next/headers'
import { one, pool, type Db } from './db'
import { ApiError } from './http'
import type { Business } from './types'

const scrypt = promisify(scryptCb) as (p: string, s: Buffer, n: number, o: object) => Promise<Buffer>
const COST = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }
const COOKIE = 'dwp_session'
const DAYS = 60

export async function hashPassword(password: string) {
  const salt = randomBytes(16)
  return `${salt.toString('base64')}.${(await scrypt(password, salt, 32, COST)).toString('base64')}`
}

export async function checkPassword(password: string, stored: string | undefined) {
  // Unknown accounts take as long as known ones.
  const [salt, hash] = (stored ?? `${Buffer.alloc(16).toString('base64')}.${Buffer.alloc(32).toString('base64')}`).split('.')
  const actual = await scrypt(password, Buffer.from(salt, 'base64'), 32, COST)
  return timingSafeEqual(actual, Buffer.from(hash, 'base64')) && Boolean(stored)
}

export const digest = (token: string) => createHash('sha256').update(token).digest('hex')

/** The browser gets an HttpOnly cookie. The iOS app asks for the token and keeps it in the Keychain. */
export async function startSession(request: Request, userId: string, db: Db = pool()): Promise<{ token?: string }> {
  const token = randomBytes(32).toString('base64url')
  await db.query('delete from sessions where expires_at < now()')
  await db.query("insert into sessions (token_hash, user_id, expires_at) values ($1, $2, now() + make_interval(days => $3))", [digest(token), userId, DAYS])
  if (request.headers.get('x-client') === 'ios') return { token }
  ;(await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: 'lax', secure: (process.env.APP_URL ?? '').startsWith('https'), path: '/', maxAge: DAYS * 86400,
  })
  return {}
}

async function currentToken(request?: Request) {
  const header = request?.headers.get('authorization')
  if (header?.startsWith('Bearer ')) return header.slice(7)
  return (await cookies()).get(COOKIE)?.value
}

export async function endSession(request: Request) {
  const token = await currentToken(request)
  if (token) await pool().query('delete from sessions where token_hash = $1', [digest(token)])
  ;(await cookies()).delete(COOKIE)
}

export const BUSINESS_COLUMNS = `b.id, b.owner_id as "ownerId", b.name, b.slug, b.area, b.timezone, b.locale, b.phone, b.address, b.contact_email as "contactEmail",
  b.about, b.accent, b.min_notice as "minNotice", b.cancel_notice as "cancelNotice", b.buffer, b.max_days as "maxDays", b.close_holidays as "closeHolidays",
  b.reminder_day as "reminderDay", b.reminder_hour as "reminderHour", b.rebook_email as "rebookEmail", b.is_demo as "isDemo"`

export async function currentBusiness(request?: Request): Promise<Business | null> {
  const token = await currentToken(request)
  if (!token) return null
  return one<Business>(
    `select ${BUSINESS_COLUMNS} from sessions s join businesses b on b.owner_id = s.user_id
     where s.token_hash = $1 and s.expires_at > now()`,
    [digest(token)],
  )
}

export async function requireBusiness(request: Request): Promise<Business> {
  const business = await currentBusiness(request)
  if (!business) throw new ApiError(401, 'signed_out')
  return business
}

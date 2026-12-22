import 'server-only'
import { createHash } from 'node:crypto'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { one, pgCode } from './db'

/** Errors carry a code. The website and the iOS app translate it. */
export class ApiError extends Error {
  constructor(public status: number, public code: string) {
    super(code)
  }
}

type Handler<P> = (request: Request, params: P) => Promise<unknown>

export function route<P = Record<string, never>>(handler: Handler<P>) {
  return async (request: Request, context: { params: Promise<P> }) => {
    try {
      const origin = request.headers.get('origin')
      if (request.method !== 'GET' && origin) {
        const host = request.headers.get('host')
        if (!URL.canParse(origin) || new URL(origin).host !== host) throw new ApiError(403, 'forbidden')
      }
      const result = await handler(request, await context.params)
      return result instanceof Response ? result : NextResponse.json(result ?? { ok: true }, { headers: { 'Cache-Control': 'no-store' } })
    } catch (error) {
      if (error instanceof ApiError) return NextResponse.json({ error: error.code }, { status: error.status })
      if (error instanceof z.ZodError) return NextResponse.json({ error: 'invalid', field: error.issues[0]?.path.join('.') }, { status: 400 })
      if (pgCode(error) === '23P01') return NextResponse.json({ error: 'slot_taken' }, { status: 409 })
      console.error(error)
      return NextResponse.json({ error: 'server' }, { status: 500 })
    }
  }
}

/** Counts what really arrives, because the announced size may be missing or wrong. */
export async function readBytes(request: Request, max: number, code = 'invalid'): Promise<Buffer> {
  const parts: Uint8Array[] = []
  let size = 0
  if (request.body) for await (const part of request.body as unknown as AsyncIterable<Uint8Array>) {
    size += part.length
    if (size > max) throw new ApiError(413, code)
    parts.push(part)
  }
  return Buffer.concat(parts)
}

export async function body<T extends z.ZodType>(request: Request, schema: T, max = 50_000): Promise<z.infer<T>> {
  const text = (await readBytes(request, max)).toString('utf8')
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    throw new ApiError(400, 'invalid')
  }
  return schema.parse(json)
}

/** Each proxy adds the address it saw at the end of the list. Anything before that was written by the caller and proves nothing. */
export function clientIp(request: Request): string {
  const seen = (request.headers.get('x-forwarded-for') ?? '').split(',').map((v) => v.trim()).filter(Boolean)
  return seen.at(-Number(process.env.PROXY_COUNT || 1)) ?? seen[0] ?? 'local'
}

/** The key may have an address or an email, so only its digest is stored. */
export async function limit(key: string, max: number, minutes: number) {
  const row = await one<{ count: number }>(
    `insert into rate_limits (key, window_start, count) values ($1, now(), 1)
     on conflict (key) do update set
       count = case when rate_limits.window_start < now() - make_interval(mins => $2) then 1 else rate_limits.count + 1 end,
       window_start = case when rate_limits.window_start < now() - make_interval(mins => $2) then now() else rate_limits.window_start end
     returning count`,
    [createHash('sha256').update(key).digest('hex'), minutes],
  )
  if (row!.count > max) throw new ApiError(429, 'too_many')
}

export const uuid = (value: string) => {
  if (!z.uuid().safeParse(value).success) throw new ApiError(404, 'not_found')
  return value
}

import 'server-only'
import pg from 'pg'

const store = globalThis as unknown as { dwpPool?: pg.Pool }

export function pool(): pg.Pool {
  if (!store.dwpPool) {
    const url = process.env.DATABASE_URL
    if (!url && process.env.NODE_ENV === 'production' && !process.env.ALLOW_LOCAL_DB) throw new Error('DATABASE_URL is required')
    store.dwpPool = new pg.Pool({ connectionString: url || 'postgres://dailyworkplan@127.0.0.1:54329/dailyworkplan', max: 10 })
  }
  return store.dwpPool
}

export type Db = Pick<pg.PoolClient, 'query'>

export async function rows<T>(sql: string, params: unknown[] = [], db: Db = pool()): Promise<T[]> {
  return (await db.query(sql, params)).rows as T[]
}

export async function one<T>(sql: string, params: unknown[] = [], db: Db = pool()): Promise<T | null> {
  return (await rows<T>(sql, params, db))[0] ?? null
}

export async function transaction<T>(run: (db: Db) => Promise<T>): Promise<T> {
  const client = await pool().connect()
  try {
    await client.query('begin')
    const result = await run(client)
    await client.query('commit')
    return result
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}

export const pgCode = (error: unknown) => (error as { code?: string })?.code

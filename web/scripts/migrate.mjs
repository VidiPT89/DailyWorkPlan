import { readdir, readFile } from 'node:fs/promises'
import pg from 'pg'

const url = process.env.DATABASE_URL || 'postgres://dailyworkplan@127.0.0.1:54329/dailyworkplan'
const dir = new URL('../migrations/', import.meta.url)
const client = new pg.Client({ connectionString: url })
await client.connect()
try {
  await client.query('select pg_advisory_lock(734201)')
  await client.query('create table if not exists migrations (name text primary key, applied_at timestamptz not null default now())')
  const done = new Set((await client.query('select name from migrations')).rows.map((r) => r.name))
  for (const name of (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()) {
    if (done.has(name)) continue
    await client.query('begin')
    try {
      await client.query(await readFile(new URL(name, dir), 'utf8'))
      await client.query('insert into migrations (name) values ($1)', [name])
      await client.query('commit')
      console.log('applied', name)
    } catch (error) {
      await client.query('rollback')
      throw error
    }
  }
} finally {
  await client.end()
}

// Saves a copy of the whole database and deletes the copies older than two weeks. Run it every day on a real server.
import { spawnSync } from 'node:child_process'
import { chmod, mkdir, readdir, rename, rm, stat } from 'node:fs/promises'
import { join } from 'node:path'

const DAYS = 14
const dir = process.env.BACKUP_DIR || '.data/backups'
await mkdir(dir, { recursive: true, mode: 0o700 })
const name = `dailyworkplan-${new Date().toISOString().replace(/[:.]/g, '-')}.dump`
const file = join(dir, name)
// Only gets its name when it is complete.
// The address goes in the environment, not on the command line, where any user of the server could read the password.
const url = new URL(process.env.DATABASE_URL || 'postgres://dailyworkplan@127.0.0.1:54329/dailyworkplan')
const env = { ...process.env, PGHOST: url.hostname, PGPORT: url.port || '5432', PGUSER: decodeURIComponent(url.username), PGPASSWORD: decodeURIComponent(url.password), PGDATABASE: decodeURIComponent(url.pathname.slice(1)), ...(url.searchParams.get('sslmode') && { PGSSLMODE: url.searchParams.get('sslmode') }) }
const { status, error } = spawnSync('pg_dump', ['--format=custom', '--no-owner', '--file', `${file}.part`], { stdio: 'inherit', env })
if (status !== 0) {
  await rm(`${file}.part`, { force: true })
  console.error('backup failed', error?.message ?? '')
  process.exit(1)
}
await chmod(`${file}.part`, 0o600)
await rename(`${file}.part`, file)
for (const old of (await readdir(dir)).filter((f) => /^dailyworkplan-.+\.dump$/.test(f)))
  if ((await stat(join(dir, old))).mtimeMs < Date.now() - DAYS * 86_400_000) await rm(join(dir, old))
console.log('saved', file)

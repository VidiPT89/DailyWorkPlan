import { pool } from '@/lib/db'
import { route } from '@/lib/http'

/** For a service that watches the website. Fails when the database does not answer. */
export const GET = route(async () => void (await pool().query('select 1')))

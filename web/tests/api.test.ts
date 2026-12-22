import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createServer } from 'node:net'
import { after, test } from 'node:test'
import pg from 'pg'
import sharp from 'sharp'
import { nationalHolidays } from '../src/lib/closures.ts'
import { addDays, localDate, weekday, zonedToUtc } from '../src/lib/time.ts'

const BASE = process.env.TEST_URL ?? 'http://127.0.0.1:3499'
const TZ = 'Europe/Lisbon'
type Json = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

async function call(path: string, method = 'GET', data?: unknown, headers: Record<string, string> = {}) {
  const r = await fetch(`${BASE}/api${path}`, {
    method, headers: { 'x-client': 'ios', 'x-forwarded-for': randomUUID(), 'content-type': 'application/json', ...headers }, body: data === undefined ? undefined : JSON.stringify(data),
  })
  return { status: r.status, json: (await r.json()) as Json, headers: r.headers }
}
/** A mail server that only listens. While `refusing`, it answers like one that is having problems. */
const inbox: { to: string; text: string }[] = []
let refusing = false
const mailServer = createServer((socket) => {
  let to = '', data = '', reading = false
  socket.on('error', () => {})
  socket.write('220 test\r\n')
  socket.on('data', (chunk) => {
    if (reading) {
      data += chunk
      if (!data.endsWith('\r\n.\r\n')) return
      const bytes = data.replace(/=\r\n/g, '').replace(/=([0-9A-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
      inbox.push({ to, text: Buffer.from(bytes, 'latin1').toString('utf8') })
      ;[reading, data] = [false, '']
      return void socket.write('250 ok\r\n')
    }
    for (const line of String(chunk).split('\r\n').filter(Boolean)) {
      if (line.startsWith('RCPT')) to = line.match(/<(.+)>/)![1]
      if (line === 'DATA') reading = true
      socket.write(line.startsWith('MAIL') && refusing ? '451 later\r\n' : line === 'DATA' ? '354 go\r\n' : line === 'QUIT' ? '221 bye\r\n' : '250 ok\r\n')
    }
  })
}).listen(3498, '127.0.0.1')
after(() => { mailServer.close() })
async function arrived(to: string, count = 1) {
  for (let i = 0; i < 100; i++) {
    const found = inbox.filter((m) => m.to === to)
    if (found.length >= count) return found.at(-1)!.text
    await new Promise((r) => setTimeout(r, 50))
  }
  throw new Error(`no email for ${to}`)
}

async function owner(extra: Json = {}) {
  const email = `${randomUUID()}@example.com`
  const r = await call('/auth/signup', 'POST', { email, password: 'correct-horse', businessName: `Barbearia do Zé ${randomUUID().slice(0, 8)}`, area: 'barber', locale: 'pt', timezone: TZ, ...extra })
  assert.equal(r.status, 200, JSON.stringify(r.json))
  const auth = { authorization: `Bearer ${r.json.token}` }
  const { json } = await call('/services', 'GET', undefined, auth)
  return { email, auth, business: r.json.business as Json, services: json.services as Json[] }
}
function nextMonday() {
  let d = addDays(localDate(new Date(), TZ), 2)
  while (weekday(d) !== 1) d = addDays(d, 1)
  return d
}
const monday = nextMonday()
const at = (minute: number, date = monday) => zonedToUtc(date, minute, TZ).toISOString()
const customer = (o: Json) => ({ name: 'Ana Silva', email: `ana-${randomUUID()}@example.com`, locale: 'pt', consent: true, ...o })

test('signup fills in the area template and login works', async () => {
  const o = await owner()
  assert.match(o.business.slug, /^barbearia-do-ze-/)
  assert.deepEqual(o.services.map((s) => s.name), ['Corte de cabelo', 'Barba', 'Corte e barba'])
  assert.equal((await call('/auth/login', 'POST', { email: o.email.toUpperCase(), password: 'correct-horse' })).status, 200)
  assert.equal((await call('/auth/login', 'POST', { email: o.email, password: 'wrong' })).json.error, 'wrong_login')
  assert.equal((await call('/auth/signup', 'POST', { email: o.email, password: 'correct-horse', businessName: 'Other', area: 'other', locale: 'en' })).json.error, 'email_taken')
})

test('browser sessions never expose the token and cookies are HttpOnly', async () => {
  const o = await owner()
  const r = await call('/auth/login', 'POST', { email: o.email, password: 'correct-horse' }, { 'x-client': 'web' })
  assert.equal(r.json.token, undefined)
  assert.match(r.headers.get('set-cookie') ?? '', /dwp_session=.+HttpOnly/i)
})

test('a customer books, the time disappears and cancelling frees it', async () => {
  const o = await owner()
  const s = o.services[0]
  const slots = async () => (await call(`/public/${o.business.slug}/slots?service=${s.id}&date=${monday}`)).json.slots as string[]
  assert.ok((await slots()).includes(at(600)))
  const r = await call(`/public/${o.business.slug}/bookings`, 'POST', customer({ serviceId: s.id, startsAt: at(600) }))
  assert.equal(r.status, 200, JSON.stringify(r.json))
  assert.ok(!(await slots()).includes(at(600)))
  const list = (await call(`/bookings?from=${monday}`, 'GET', undefined, o.auth)).json.bookings
  assert.equal(list.length, 1)
  assert.equal(list[0].customerName, 'Ana Silva')
  assert.equal(list[0].manageToken, undefined)
  assert.equal((await call(`/public/manage/${r.json.manageToken}`, 'POST', { action: 'cancel' })).status, 200)
  assert.equal((await call(`/public/manage/${r.json.manageToken}`, 'POST', { action: 'cancel' })).json.error, 'cannot_cancel')
  assert.ok((await slots()).includes(at(600)))
})

test('twenty people asking for the same time: only one gets it', async () => {
  const o = await owner()
  const all = await Promise.all(Array.from({ length: 20 }, () => call(`/public/${o.business.slug}/bookings`, 'POST', customer({ serviceId: o.services[0].id, startsAt: at(660) }))))
  assert.equal(all.filter((r) => r.status === 200).length, 1)
  assert.ok(all.filter((r) => r.status !== 200).every((r) => r.status === 409 && r.json.error === 'slot_taken'))
})

test('customers cannot book outside hours, in the past or hidden services', async () => {
  const o = await owner()
  const book = (x: Json) => call(`/public/${o.business.slug}/bookings`, 'POST', customer({ serviceId: o.services[0].id, ...x }))
  assert.equal((await book({ startsAt: at(800) })).status, 409) // lunch
  assert.equal((await book({ startsAt: at(607) })).status, 409) // off the grid
  assert.equal((await book({ startsAt: '2020-01-06T10:00:00Z' })).status, 409)
  assert.equal((await book({ startsAt: at(600, addDays(monday, 364)) })).status, 409)
  await call(`/services/${o.services[0].id}`, 'PUT', { name: 'x', durationMinutes: 30, priceCents: 0, active: false }, o.auth)
  assert.equal((await book({ startsAt: at(600) })).status, 404)
})

test('blocked time closes the public page and refuses overlaps', async () => {
  const o = await owner()
  assert.equal((await call('/bookings', 'POST', { kind: 'block', startsAt: at(540), endsAt: at(780) }, o.auth)).status, 200)
  const slots = (await call(`/public/${o.business.slug}/slots?service=${o.services[0].id}&date=${monday}`)).json.slots
  assert.equal(slots[0], at(840))
  assert.equal((await call('/bookings', 'POST', { kind: 'booking', serviceId: o.services[0].id, startsAt: at(600), name: 'Rui' }, o.auth)).json.error, 'slot_taken')
})

test('moving keeps the duration and refuses a taken time', async () => {
  const o = await owner()
  const add = async (m: number) => (await call('/bookings', 'POST', { kind: 'booking', serviceId: o.services[0].id, startsAt: at(m), name: 'Rui' }, o.auth)).json.booking
  const a = await add(540)
  await add(600)
  assert.equal((await call(`/bookings/${a.id}`, 'PATCH', { startsAt: at(600) }, o.auth)).status, 409)
  const moved = (await call(`/bookings/${a.id}`, 'PATCH', { startsAt: at(660) }, o.auth)).json.booking
  assert.equal(moved.startsAt, at(660))
  assert.equal(moved.endsAt, at(690))
  assert.equal((await call(`/bookings/${a.id}`, 'PATCH', { status: 'done' }, o.auth)).json.booking.status, 'done')
})

test('one business can never touch another', async () => {
  const a = await owner()
  const b = await owner()
  const booking = (await call('/bookings', 'POST', { kind: 'booking', serviceId: a.services[0].id, startsAt: at(540), name: 'Rui' }, a.auth)).json.booking
  assert.equal((await call(`/bookings/${booking.id}`, 'PATCH', { status: 'cancelled' }, b.auth)).status, 404)
  assert.equal((await call(`/services/${a.services[0].id}`, 'DELETE', undefined, b.auth)).status, 404)
  assert.equal((await call('/bookings', 'POST', { kind: 'booking', serviceId: a.services[0].id, startsAt: at(540), name: 'x' }, b.auth)).status, 404)
  assert.equal((await call(`/public/${b.business.slug}/bookings`, 'POST', customer({ serviceId: a.services[0].id, startsAt: at(660) }))).status, 404)
  assert.deepEqual((await call(`/bookings?from=${monday}`, 'GET', undefined, b.auth)).json.bookings, [])
})

test('private routes need a session and foreign origins are refused', async () => {
  for (const p of ['/business', '/services', '/hours', '/images', '/time-off', '/staff', '/stats?days=7', `/bookings?from=${monday}`]) assert.equal((await call(p)).status, 401)
  const o = await owner()
  assert.equal((await call('/business', 'PATCH', { name: 'Hacked' }, { ...o.auth, origin: 'https://evil.example' })).status, 403)
  assert.equal((await call('/cron/reminders')).status, 401)
  const page = (await call(`/public/${o.business.slug}`)).json
  assert.ok(!JSON.stringify(page).includes(o.email))
  assert.equal(page.business.ownerId, undefined)
})

test('hours can be replaced and overlapping periods are refused', async () => {
  const o = await owner()
  assert.equal((await call('/hours', 'PUT', [{ weekday: 1, open: 600, close: 660 }, { weekday: 1, open: 630, close: 700 }], o.auth)).status, 400)
  assert.equal((await call('/hours', 'PUT', [{ weekday: 1, open: 600, close: 1440 }], o.auth)).json.hours.length, 1)
  const slots = (await call(`/public/${o.business.slug}/slots?service=${o.services[0].id}&date=${monday}`)).json.slots
  assert.equal(slots[0], at(600))
  assert.equal(slots.at(-1), at(1410))
})

test('reminders are sent once, only for bookings in the next 24 hours', async () => {
  const o = await owner()
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL })
  await db.connect()
  try {
    const add = (hours: number, minutes: number) =>
      db.query(
        `insert into bookings (business_id, service_name, customer_name, customer_email, starts_at, ends_at, manage_token, scheduled_at, locale)
         values ($1, 'Corte', 'Ana', 'ana@example.com', now() + make_interval(hours => $2), now() + make_interval(hours => $2, mins => 30), $3, now() - make_interval(mins => $4), 'pt')`,
        [o.business.id, hours, randomUUID(), minutes])
    await add(5, 600)
    await add(48, 600)
    await add(7, 10) // just booked, the confirmation is enough
    const cron = { authorization: 'Bearer test-secret' }
    await Promise.all([call('/cron/reminders', 'GET', undefined, cron), call('/cron/reminders', 'GET', undefined, cron)])
    const sent = (await db.query('select subject, body from emails where business_id = $1', [o.business.id])).rows
    assert.equal(sent.length, 1)
    assert.match(sent[0].subject, /^Lembrete: /)
    assert.match(sent[0].body, /\/manage\//)
  } finally {
    await db.end()
  }
})

const book = (o: Json, minute: number, extra: Json = {}) =>
  call(`/public/${o.business.slug}/bookings`, 'POST', customer({ serviceId: o.services[0].id, startsAt: at(minute), ...extra }))
const slotsOf = async (o: Json, date = monday) =>
  (await call(`/public/${o.business.slug}/slots?service=${o.services[0].id}&date=${date}`)).json.slots as string[]

test('a client moves the booking with the private link', async () => {
  const o = await owner()
  const token = (await book(o, 600)).json.manageToken
  await book(o, 660, { email: 'other@example.com' })
  const link = `/public/manage/${token}`
  const offered = (await call(`${link}/slots?date=${monday}`)).json.slots as string[]
  assert.ok(offered.includes(at(615)), 'may overlap its own old time')
  assert.ok(!offered.includes(at(600)) && !offered.includes(at(645)))
  assert.equal((await call(link, 'POST', { action: 'move', startsAt: at(660) })).json.error, 'slot_taken')
  assert.equal((await call(link, 'POST', { action: 'move', startsAt: at(800) })).json.error, 'slot_taken')
  assert.equal((await call(link, 'POST', { action: 'move', startsAt: at(615) })).status, 200)
  const list = (await call(`/bookings?from=${monday}`, 'GET', undefined, o.auth)).json.bookings as Json[]
  assert.deepEqual(list.map((b) => [b.startsAt, b.endsAt]), [[at(615), at(645)], [at(660), at(690)]])
  const file = await fetch(`${BASE}/api${link}/calendar`)
  assert.match(file.headers.get('content-type') ?? '', /text\/calendar/)
  assert.ok((await file.text()).includes(`DTSTART:${at(615).replace(/[-:]|\.000/g, '')}`))
  assert.equal((await call('/public/manage/nope', 'POST', { action: 'cancel' })).status, 409)
})

test('moving a booking from a full day points to the next day with free times', async () => {
  const o = await owner()
  const token = (await book(o, 600)).json.manageToken
  for (const [start, end] of [[0, 600], [630, 1439]]) assert.equal((await call('/bookings', 'POST', { kind: 'block', startsAt: at(start), endsAt: at(end) }, o.auth)).status, 200)
  const day = (await call(`/public/manage/${token}/slots?date=${monday}`)).json
  assert.deepEqual(day.slots, [])
  assert.equal(day.next, addDays(monday, 1))
})

test('booking rules: notice, preparation time, limit of days and late changes', async () => {
  const o = await owner()
  const rule = async (r: Json) => assert.equal((await call('/business', 'PATCH', r, o.auth)).status, 200)
  assert.equal((await call('/business', 'PATCH', { buffer: 7 }, o.auth)).status, 400)
  await book(o, 600)
  await rule({ buffer: 15 })
  const s = await slotsOf(o)
  assert.ok(s.includes(at(555)) && !s.includes(at(570)) && !s.includes(at(630)) && s.includes(at(645)))
  assert.equal((await call('/bookings', 'POST', { kind: 'booking', serviceId: o.services[0].id, startsAt: at(630), name: 'Rui' }, o.auth)).status, 200, 'the owner may ignore it')
  await rule({ maxDays: 14 })
  assert.deepEqual(await slotsOf(o, addDays(monday, 14)), [])
  // Every hour of the day is open, so the first free time only depends on the notice.
  await call('/hours', 'PUT', [0, 1, 2, 3, 4, 5, 6].map((d) => ({ weekday: d, open: 0, close: 1440 })), o.auth)
  await rule({ minNotice: 1440 })
  const tomorrow = await slotsOf(o, addDays(localDate(new Date(), TZ), 1))
  assert.ok(tomorrow.every((x) => Date.parse(x) > Date.now() + 86_400_000 - 5000))
  assert.deepEqual(await slotsOf(o, localDate(new Date(), TZ)), [])
  await rule({ minNotice: 0, cancelNotice: 2880 })
  const soon = (await book(o, 0, { startsAt: (await slotsOf(o, addDays(localDate(new Date(), TZ), 1)))[0] })).json.manageToken
  assert.equal((await call(`/public/manage/${soon}`, 'POST', { action: 'cancel' })).json.error, 'cannot_cancel')
})

test('preparation time holds when people book side by side at once', async () => {
  const o = await owner()
  await call('/business', 'PATCH', { buffer: 30 }, o.auth)
  const all = await Promise.all([540, 570, 600, 630, 660].flatMap((m) => [book(o, m), book(o, m)]))
  const starts = all.filter((r) => r.status === 200).map((r) => Date.parse(r.json.startsAt)).sort((a, b) => a - b)
  assert.ok(starts.length >= 2)
  for (let i = 1; i < starts.length; i++) assert.ok(starts[i] - starts[i - 1] >= 60 * 60_000)
})

test('days off and holidays close the page, and the reason stays private', async () => {
  const o = await owner()
  await book(o, 600)
  const added = (await call('/time-off', 'POST', { startsOn: monday, endsOn: addDays(monday, 1), note: 'Cirurgia' }, o.auth)).json
  assert.equal(added.conflicts, 1)
  assert.deepEqual(await slotsOf(o), [])
  assert.equal((await book(o, 660)).json.error, 'slot_taken')
  const page = (await call(`/public/${o.business.slug}`)).json
  assert.deepEqual(page.timeOff, [{ startsOn: monday, endsOn: addDays(monday, 1) }])
  assert.ok(!JSON.stringify(page).includes('Cirurgia'))
  const other = await owner()
  assert.equal((await call(`/time-off/${added.timeOff[0].id}`, 'DELETE', undefined, other.auth)).status, 404)
  assert.deepEqual((await call(`/time-off/${added.timeOff[0].id}`, 'DELETE', undefined, o.auth)).json.timeOff, [])
  assert.ok((await slotsOf(o)).length > 0)
  assert.equal((await call('/time-off', 'POST', { startsOn: monday, endsOn: addDays(monday, -1) }, o.auth)).status, 400)

  const today = localDate(new Date(), TZ)
  const year = Number(today.slice(0, 4))
  const holiday = [year, year + 1].flatMap(nationalHolidays).find((d) => d > today)!
  await call('/business', 'PATCH', { maxDays: 180 }, o.auth)
  await call('/hours', 'PUT', [0, 1, 2, 3, 4, 5, 6].map((d) => ({ weekday: d, open: 540, close: 1080 })), o.auth)
  assert.ok((await slotsOf(o, holiday)).length > 0)
  await call('/business', 'PATCH', { closeHolidays: true }, o.auth)
  assert.deepEqual(await slotsOf(o, holiday), [])
})

test('photos are resized, lose their location and belong to one business', async () => {
  const a = await owner()
  const b = await owner()
  const photo = await sharp({ create: { width: 3000, height: 1500, channels: 3, background: '#884422' } })
    .withExif({ IFD0: { Copyright: 'secret-place' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '38/1 41/1 0/1' } }).jpeg().toBuffer()
  const send = async (kind: string, auth: Record<string, string>, data: Buffer = photo) => {
    const r = await fetch(`${BASE}/api/images?kind=${kind}`, { method: 'POST', headers: { ...auth, 'content-type': 'image/jpeg' }, body: new Uint8Array(data) })
    return { status: r.status, json: (await r.json()) as Json }
  }
  assert.equal((await send('cover', {})).status, 401)
  assert.equal((await send('cover', a.auth, Buffer.from('<svg onload=alert(1)>'))).json.error, 'image_invalid')
  await send('cover', a.auth)
  const { images } = (await send('cover', a.auth)).json
  assert.equal(images.length, 1, 'a new cover replaces the old one')
  assert.equal(images[0].width, 2000)
  const served = await fetch(`${BASE}/api/images/${images[0].id}`)
  assert.equal(served.headers.get('content-type'), 'image/webp')
  const meta = await sharp(Buffer.from(await served.arrayBuffer())).metadata()
  assert.equal(meta.exif, undefined)
  await send('gallery', a.auth)
  const gallery = ((await send('gallery', a.auth)).json.images as Json[]).filter((i) => i.kind === 'gallery').map((i) => i.id)
  const turned = [...gallery].reverse()
  await call('/images/order', 'PUT', turned, b.auth)
  const order = async () => ((await call('/images', 'GET', undefined, a.auth)).json.images as Json[]).filter((i) => i.kind === 'gallery').map((i) => i.id)
  assert.deepEqual(await order(), gallery, 'another business changes nothing')
  await call('/images/order', 'PUT', turned, a.auth)
  assert.deepEqual(await order(), turned)
  assert.equal((await call(`/images/${gallery[0]}`, 'DELETE', undefined, b.auth)).status, 404)
  assert.equal((await call(`/images/${gallery[0]}`, 'DELETE', undefined, a.auth)).status, 200)
  assert.equal((await fetch(`${BASE}/api/images/${gallery[0]}`)).status, 404)
})

test('a client can get a copy of their data and have it deleted', async () => {
  const o = await owner()
  const other = await owner()
  assert.equal((await book(o, 600, { consent: false })).status, 400)
  const email = `${randomUUID()}@example.com`
  const token = (await book(o, 600, { email, name: 'Marta Lopes', note: 'segredo' })).json.manageToken
  await book(o, 660, { name: 'Ana Silva' })
  await book(other, 600, { email, name: 'Marta Lopes' })
  const who = { name: 'Marta Lopes', email, phone: '' }
  const found = (await call('/customers', 'POST', { query: 'marta' }, o.auth)).json.customers
  assert.deepEqual(found, [{ ...who, bookings: 1 }])
  assert.deepEqual((await call('/customers', 'POST', { query: '%%' }, o.auth)).json.customers, [])
  const copy = (await call('/customers/export', 'POST', who, o.auth)).json
  assert.equal(copy.bookings.length, 1)
  assert.ok(copy.bookings[0].privacyAcceptedAt)
  assert.ok(copy.emails.length >= 1)
  assert.equal((await call('/customers/erase', 'POST', who, o.auth)).json.error, 'has_upcoming')
  await call(`/public/manage/${token}`, 'POST', { action: 'cancel' })
  assert.equal((await call('/customers/erase', 'POST', who, o.auth)).status, 200)
  assert.equal((await call('/customers/export', 'POST', who, o.auth)).status, 404)
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL })
  await db.connect()
  try {
    const left = async (id: string) => (await db.query(`select (select count(*) from bookings k where business_id = $1 and k::text ilike any($2))::int + (select count(*) from emails e where business_id = $1 and e::text ilike any($2))::int as n`,
      [id, ['%marta%', `%${email}%`, '%segredo%']])).rows[0].n
    assert.equal(await left(o.business.id), 0)
    assert.ok((await left(other.business.id)) > 0, 'other businesses keep theirs')
  } finally { await db.end() }
  assert.equal((await call('/customers', 'POST', { query: 'ana' }, o.auth)).json.customers.length, 1)
})

test('deleting the account needs the password and removes everything', async () => {
  const o = await owner()
  assert.equal((await call('/account', 'DELETE', { password: 'nope' }, o.auth)).status, 403)
  assert.equal((await call('/account', 'DELETE', { password: 'correct-horse' }, o.auth)).status, 200)
  assert.equal((await call('/business', 'GET', undefined, o.auth)).status, 401)
  assert.equal((await call(`/public/${o.business.slug}`)).status, 404)
})

const ALL_DAY = [0, 1, 2, 3, 4, 5, 6].map((d) => ({ weekday: d, open: 540, close: 1080 }))
async function addPerson(o: Json, name: string, extra: Json = {}) {
  const r = await call('/staff', 'POST', { name, active: true, skips: [], hours: null, ...extra }, o.auth)
  assert.equal(r.status, 200, JSON.stringify(r.json))
  return (r.json.staff as Json[]).find((s) => s.name === name)!
}
async function database<T>(run: (db: pg.Client) => Promise<T>): Promise<T> {
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL })
  await db.connect()
  try { return await run(db) } finally { await db.end() }
}

test('two people can work at the same time, each with their own agenda', async () => {
  const o = await owner()
  const [first] = (await call('/staff', 'GET', undefined, o.auth)).json.staff
  const rita = await addPerson(o, 'Rita')
  const all = await Promise.all(Array.from({ length: 10 }, () => book(o, 600)))
  assert.equal(all.filter((r) => r.status === 200).length, 2, 'one for each person, however many ask at once')
  assert.deepEqual(all.filter((r) => r.status === 200).map((r) => r.json.staffName).sort(), [first.name, 'Rita'].sort())
  assert.ok(!(await slotsOf(o)).includes(at(600)))
  assert.equal((await book(o, 660, { staffId: rita.id })).json.staffName, 'Rita')
  assert.equal((await book(o, 660, { staffId: rita.id })).json.error, 'slot_taken')
  assert.equal((await book(o, 660)).json.staffName, first.name, 'the other one is still free')
  const page = (await call(`/public/${o.business.slug}`)).json
  assert.deepEqual(page.staff.map((s: Json) => Object.keys(s).sort()), [['id', 'name', 'skips'], ['id', 'name', 'skips']])
  const sent = await database(async (db) => (await db.query(`select body from emails where business_id = $1 and body like '%Com Rita%'`, [o.business.id])).rowCount)
  assert.equal(sent, 2)
})

test('each person has their own services, hours and days off', async () => {
  const o = await owner()
  const [cut, beard] = o.services
  const rita = await addPerson(o, 'Rita', { skips: [beard.id], hours: [{ weekday: 1, open: 1200, close: 1260 }] })
  const times = async (service: Json, staff: Json) => (await call(`/public/${o.business.slug}/slots?service=${service.id}&date=${monday}&staff=${staff.id}`)).json.slots as string[]
  assert.deepEqual(await times(cut, rita), [at(1200), at(1215), at(1230)])
  assert.deepEqual(await times(beard, rita), [])
  assert.equal((await book(o, 1200, { serviceId: beard.id })).json.error, 'slot_taken')
  assert.equal((await book(o, 1200)).json.staffName, 'Rita')
  const off = (await call('/time-off', 'POST', { startsOn: monday, endsOn: monday, staffId: rita.id }, o.auth)).json
  assert.equal(off.conflicts, 1)
  assert.deepEqual(await times(cut, rita), [])
  assert.ok((await slotsOf(o)).includes(at(600)), 'the others keep working')
  assert.deepEqual((await call(`/public/${o.business.slug}`)).json.timeOff, [], 'the page does not say who is away')
  await call(`/staff/${rita.id}`, 'PUT', { name: 'Rita', active: false, skips: [], hours: ALL_DAY }, o.auth)
  assert.deepEqual((await call(`/public/${o.business.slug}`)).json.staff.length, 1)
})

test('removing a person keeps the history and never the last one', async () => {
  const o = await owner()
  const other = await owner()
  const [first] = (await call('/staff', 'GET', undefined, o.auth)).json.staff
  assert.equal((await call(`/staff/${first.id}`, 'DELETE', undefined, o.auth)).json.error, 'last_staff')
  const rita = await addPerson(o, 'Rita')
  const { manageToken } = (await book(o, 600, { staffId: rita.id })).json
  assert.equal((await call(`/staff/${rita.id}`, 'DELETE', undefined, o.auth)).json.error, 'staff_has_bookings')
  assert.equal((await call(`/staff/${rita.id}`, 'DELETE', undefined, other.auth)).status, 404)
  assert.equal((await call(`/staff/${rita.id}`, 'PUT', { name: 'x', active: true, skips: [], hours: null }, other.auth)).status, 404)
  assert.equal((await call('/bookings', 'POST', { kind: 'booking', serviceId: other.services[0].id, staffId: rita.id, startsAt: at(540), name: 'x' }, other.auth)).status, 404)
  assert.equal((await call('/time-off', 'POST', { startsOn: monday, endsOn: monday, staffId: rita.id }, other.auth)).status, 404)
  const [b] = (await call(`/bookings?from=${monday}`, 'GET', undefined, o.auth)).json.bookings
  assert.equal((await call(`/bookings/${b.id}`, 'PATCH', { staffId: first.id }, o.auth)).json.booking.staffId, first.id)
  assert.equal((await call(`/staff/${rita.id}`, 'DELETE', undefined, o.auth)).status, 200)
  assert.equal((await call(`/public/manage/${manageToken}`, 'POST', { action: 'move', startsAt: at(660) })).status, 200)
})

test('sending the same request twice books once', async () => {
  const o = await owner()
  await addPerson(o, 'Rita')
  const requestId = randomUUID()
  const twice = await Promise.all([book(o, 600, { requestId }), book(o, 600, { requestId })])
  assert.deepEqual(twice.map((r) => r.status), [200, 200])
  assert.equal(twice[0].json.manageToken, twice[1].json.manageToken)
  assert.equal((await book(o, 660, { requestId })).status, 409)
  assert.equal((await call(`/bookings?from=${monday}`, 'GET', undefined, o.auth)).json.bookings.length, 1)
  assert.equal(await database(async (db) => (await db.query('select 1 from emails where business_id = $1', [o.business.id])).rowCount), 2, 'one to the client, one to the owner')
})

test('a private note belongs to a client and is deleted with them', async () => {
  const o = await owner()
  const who = { name: 'Rui', email: '', phone: '910000000' }
  assert.equal((await call('/customers/note', 'PUT', { ...who, note: 'x' }, o.auth)).status, 404)
  const { booking } = (await call('/bookings', 'POST', { kind: 'booking', serviceId: o.services[0].id, startsAt: at(600), ...who }, o.auth)).json
  await call('/customers/note', 'PUT', { ...who, note: 'Prefere tesoura' }, o.auth)
  const detail = (await call('/customers/detail', 'POST', who, o.auth)).json
  assert.equal(detail.note, 'Prefere tesoura')
  assert.equal(detail.bookings.length, 1)
  assert.equal((await call('/customers/export', 'POST', who, o.auth)).json.ownerNote, 'Prefere tesoura')
  assert.equal((await call('/customers', 'POST', {}, o.auth)).json.customers.length, 1, 'without a search, everybody')
  assert.equal((await call('/customers/detail', 'POST', who, (await owner()).auth)).status, 404)
  await call(`/bookings/${booking.id}`, 'PATCH', { status: 'cancelled' }, o.auth)
  assert.equal((await call('/customers/erase', 'POST', who, o.auth)).status, 200)
  assert.equal(await database(async (db) => (await db.query('select 1 from customer_notes where business_id = $1', [o.business.id])).rowCount), 0)
})

test('the summary counts what happened in the period', async () => {
  const o = await owner()
  await call('/hours', 'PUT', [0, 1, 2, 3, 4, 5, 6].map((d) => ({ weekday: d, open: 0, close: 600 })), o.auth)
  const today = localDate(new Date(), TZ)
  const add = async (days: number, minute: number, status?: string) => {
    const r = await call('/bookings', 'POST', { kind: 'booking', serviceId: o.services[0].id, startsAt: at(minute, addDays(today, days)), name: 'Rui' }, o.auth)
    if (status) await call(`/bookings/${r.json.booking.id}`, 'PATCH', { status }, o.auth)
  }
  await add(-1, 60, 'done'); await add(-1, 120, 'no_show'); await add(-1, 180, 'cancelled'); await add(0, 60); await add(3, 60); await add(9, 60)
  const s = (await call('/stats?days=7', 'GET', undefined, o.auth)).json
  assert.deepEqual([s.bookings, s.valueCents, s.noShows, s.cancelled, s.next7], [3, 2400, 1, 1, 1])
  assert.deepEqual(s.days, [{ date: addDays(today, -1), count: 2 }, { date: today, count: 1 }])
  assert.equal(s.occupancy, 8) // 90 of 1200 minutes
  assert.deepEqual(s.services, [{ name: 'Corte de cabelo', count: 3 }])
  assert.equal((await call('/stats?days=8', 'GET', undefined, o.auth)).status, 400)
})

test('a forgotten password can be replaced once, with a link sent by email', async () => {
  const o = await owner()
  const ask = (email: string) => call('/auth/forgot', 'POST', { email, locale: 'pt' })
  const [known, unknown] = [await ask(o.email), await ask(`${randomUUID()}@example.com`)]
  assert.deepEqual([known.status, known.json], [unknown.status, unknown.json])
  const body = await arrived(o.email)
  assert.equal(await database(async (db) => (await db.query('select 1 from emails where recipient = $1', [o.email])).rowCount), 0, 'the link is not kept')
  const token = body.match(/\/reset\/([\w-]+)/)![1]
  assert.equal((await call('/auth/reset', 'POST', { token: 'nope', password: 'new-password' })).json.error, 'link_expired')
  assert.equal((await call('/auth/reset', 'POST', { token, password: 'short' })).status, 400)
  assert.equal((await call('/auth/reset', 'POST', { token, password: 'new-password' })).status, 200)
  assert.equal((await call('/auth/reset', 'POST', { token, password: 'other-password' })).json.error, 'link_expired')
  assert.equal((await call('/business', 'GET', undefined, o.auth)).status, 401, 'old sessions end')
  assert.equal((await call('/auth/login', 'POST', { email: o.email, password: 'correct-horse' })).status, 401)
  assert.equal((await call('/auth/login', 'POST', { email: o.email, password: 'new-password' })).status, 200)
})

test('the reminder of the last hour is a choice and never comes with the other one', async () => {
  const [day, hour, none] = [await owner(), await owner(), await owner()]
  await call('/business', 'PATCH', { reminderHour: true }, hour.auth)
  await call('/business', 'PATCH', { reminderDay: false }, none.auth)
  await database(async (db) => {
    for (const o of [day, hour, none]) {
      await db.query(`insert into bookings (business_id, service_name, customer_name, customer_email, starts_at, ends_at, manage_token, scheduled_at, locale)
        values ($1, 'Corte', 'Ana', 'ana@example.com', now() + interval '40 minutes', now() + interval '70 minutes', $2, now() - interval '1 day', 'pt')`, [o.business.id, randomUUID()])
    }
    for (let i = 0; i < 2; i++) await call('/cron/reminders', 'GET', undefined, { authorization: 'Bearer test-secret' })
    const count = async (o: Json) => (await db.query('select 1 from emails where business_id = $1', [o.business.id])).rowCount
    assert.deepEqual([await count(day), await count(hour), await count(none)], [1, 1, 0])
    await db.query('update bookings set reminder_sent_at = now(), hour_reminder_sent_at = null where business_id = $1', [hour.business.id])
    await call('/cron/reminders', 'GET', undefined, { authorization: 'Bearer test-secret' })
    assert.equal(await count(hour), 2, 'the day before does not replace the last hour')
  })
})

test('the QR code opens the page of the business', async () => {
  const o = await owner()
  const r = await fetch(`${BASE}/api/public/${o.business.slug}/qr`)
  assert.equal(r.headers.get('content-type'), 'image/png')
  assert.equal((await sharp(Buffer.from(await r.arrayBuffer())).metadata()).width, 1024)
})

test('several services make one booking, with the time and the price added up', async () => {
  const o = await owner()
  const [cut, beard] = o.services
  const ids = [cut.id, beard.id]
  const slots = async (list: string[]) => (await call(`/public/${o.business.slug}/slots?service=${list.join()}&date=${monday}`)).json.slots as string[]
  assert.ok((await slots([cut.id])).includes(at(750)))
  assert.ok(!(await slots(ids)).includes(at(750)), '50 minutes do not fit before lunch')
  assert.ok((await slots(ids)).includes(at(720)))
  const requestId = randomUUID()
  const r = await book(o, 720, { serviceId: undefined, serviceIds: ids, requestId })
  assert.equal(r.json.serviceName, `${cut.name} + ${beard.name}`)
  assert.equal((await book(o, 720, { serviceId: undefined, serviceIds: ids, requestId })).json.manageToken, r.json.manageToken)
  assert.equal((await book(o, 720, { serviceId: undefined, serviceIds: [cut.id], requestId })).status, 409, 'the same request cannot ask for something else')
  const [b] = (await call(`/bookings?from=${monday}`, 'GET', undefined, o.auth)).json.bookings
  assert.equal(b.priceCents, cut.priceCents + beard.priceCents)
  assert.equal(new Date(b.endsAt).getTime() - new Date(b.startsAt).getTime(), (cut.durationMinutes + beard.durationMinutes) * 60_000)
  assert.equal((await book(o, 600, { serviceId: undefined, serviceIds: [] })).status, 400)
  assert.equal((await book(o, 600, { serviceId: undefined, serviceIds: [cut.id, randomUUID()] })).status, 404)
  // Only someone who does both can take it.
  const rita = await addPerson(o, 'Rita', { skips: [beard.id] })
  assert.equal((await book(o, 540, { serviceId: undefined, serviceIds: ids, staffId: rita.id })).json.error, 'slot_taken')
  assert.equal((await call('/bookings', 'POST', { kind: 'booking', serviceIds: ids, startsAt: at(1200), name: 'Rui' }, o.auth)).json.booking.serviceName, `${cut.name} + ${beard.name}`)
})

test('search engines find real pages, and sample pages stay out and never send email', async () => {
  const [real, sample] = [await owner(), await owner()]
  await database((db) => db.query('update businesses set is_demo = true where id = $1', [sample.business.id]))
  const map = await (await fetch(`${BASE}/sitemap.xml`)).text()
  assert.ok(map.includes(`/${real.business.slug}<`) && !map.includes(sample.business.slug))
  assert.match(await (await fetch(`${BASE}/robots.txt`)).text(), /Sitemap: .+\/sitemap\.xml/)
  assert.match(await (await fetch(`${BASE}/${sample.business.slug}`)).text(), /name="robots" content="noindex"/)
  assert.equal((await book(sample, 600)).status, 200)
  await database(async (db) => {
    assert.equal((await db.query('select 1 from emails where business_id = $1', [sample.business.id])).rowCount, 0)
    await db.query("update bookings set created_at = now() - interval '2 days' where business_id = $1", [sample.business.id])
    await call('/cron/reminders', 'GET', undefined, { authorization: 'Bearer test-secret' })
    assert.equal((await db.query('select 1 from bookings where business_id = $1', [sample.business.id])).rowCount, 0, 'details left by visitors are deleted')
  })
})

test('a shared link has a picture, with or without a cover photo', async () => {
  const o = await owner()
  const card = async () => {
    const r = await fetch(`${BASE}/api/public/${o.business.slug}/card`)
    const { width, height, format } = await sharp(Buffer.from(await r.arrayBuffer())).metadata()
    return [width, height, format]
  }
  assert.deepEqual(await card(), [1200, 630, 'png'])
  const photo = await sharp({ create: { width: 1600, height: 1200, channels: 3, background: '#884422' } }).jpeg().toBuffer()
  const up = await fetch(`${BASE}/api/images?kind=cover`, { method: 'POST', headers: { ...o.auth, 'x-client': 'ios', 'content-type': 'image/jpeg' }, body: new Uint8Array(photo) })
  assert.equal(up.status, 200)
  assert.deepEqual(await card(), [1200, 630, 'jpeg'])
})

test('emails really leave, answers go to the business, and a failing mail server loses nothing', async () => {
  const o = await owner()
  await call('/business', 'PATCH', { contactEmail: 'ola@example.com' }, o.auth)
  const first = customer({ serviceId: o.services[0].id, startsAt: at(600) })
  await call(`/public/${o.business.slug}/bookings`, 'POST', first)
  assert.match(await arrived(first.email), /Reply-To: ola@example\.com[\s\S]+Marcação confirmada/)
  assert.match(await arrived(o.email), new RegExp(`Reply-To: ${first.email}`))
  refusing = true
  const second = customer({ serviceId: o.services[0].id, startsAt: at(660) })
  assert.equal((await call(`/public/${o.business.slug}/bookings`, 'POST', second)).status, 200, 'the booking does not depend on the email')
  await new Promise((r) => setTimeout(r, 300))
  refusing = false
  assert.ok(!inbox.some((m) => m.to === second.email))
  await database(async (db) => {
    await db.query("update emails set tried_at = now() - interval '11 minutes' where recipient = $1", [second.email])
    for (let i = 0; i < 2; i++) await call('/cron/reminders', 'GET', undefined, { authorization: 'Bearer test-secret' })
    assert.equal((await db.query('select delivered from emails where recipient = $1', [second.email])).rows[0].delivered, true)
  })
  assert.equal(inbox.filter((m) => m.to === second.email).length, 1)
})

test('a visit written down later sends nothing, and a booking moved to tomorrow gets no reminder right away', async () => {
  const o = await owner()
  const count = (email: string) => database(async (db) => (await db.query('select 1 from emails where recipient = $1', [email])).rowCount)
  const email = `${randomUUID()}@example.com`
  const add = (startsAt: string) => call('/bookings', 'POST', { kind: 'booking', serviceId: o.services[0].id, startsAt, name: 'Rui', email }, o.auth)
  assert.equal((await add(at(600, addDays(localDate(new Date(), TZ), -3)))).status, 200)
  assert.equal(await count(email), 0)
  const { booking } = (await add(at(600))).json
  await database((db) => db.query("update bookings set scheduled_at = now() - interval '7 days' where id = $1", [booking.id]))
  await call(`/bookings/${booking.id}`, 'PATCH', { startsAt: new Date(Date.now() + 5 * 3_600_000).toISOString() }, o.auth)
  await call('/cron/reminders', 'GET', undefined, { authorization: 'Bearer test-secret' })
  assert.equal(await count(email), 2, 'confirmed and moved')
})

test('nobody can hide behind an invented address, flood a stranger or put links in an email', async () => {
  const o = await owner()
  const victim = `${randomUUID()}@example.com`
  const tries = []
  // The last address is the one seen by the proxy. What comes before was written by the caller.
  for (let i = 0; i < 52; i++) tries.push((await call('/auth/login', 'POST', { email: `${randomUUID()}@example.com`, password: 'x' }, { 'x-forwarded-for': `${randomUUID()}, 9.9.9.9` })).status)
  assert.ok(tries.includes(429))
  const all = []
  for (let i = 0; i < 12; i++) all.push((await book(o, 540, { email: victim })).status)
  assert.equal(all.at(-1), 429)
  assert.equal((await book(o, 600, { name: 'Ana http://example.com' })).status, 400)
  assert.equal((await book(o, 600, { name: 'Ana\nSilva' })).status, 400)
  const endless = await fetch(`${BASE}/api/auth/login`, { method: 'POST', headers: { 'x-forwarded-for': randomUUID() }, body: new Blob(['x'.repeat(60_000)]).stream(), duplex: 'half' } as RequestInit)
  assert.equal(endless.status, 413)
  const stored = await database(async (db) => (await db.query('select key from rate_limits')).rows.map((r) => r.key as string))
  assert.ok(stored.every((k) => /^[0-9a-f]{64}$/.test(k)), 'no addresses or emails')
})

test('the time zone can be corrected, clients are found without accents and pages say their language', async () => {
  const o = await owner({ timezone: 'UTC' })
  assert.equal((await call('/business', 'PATCH', { timezone: 'Mars/Base' }, o.auth)).status, 400)
  assert.equal((await call('/business', 'PATCH', { timezone: TZ, phone: '910000000' }, o.auth)).json.business.timezone, TZ)
  await call('/bookings', 'POST', { kind: 'booking', serviceId: o.services[0].id, startsAt: at(600), name: 'João Conceição' }, o.auth)
  const found = (await call('/customers', 'POST', { query: 'joao conceicao' }, o.auth)).json
  assert.deepEqual([found.customers.length, found.more], [1, false])
  const html = async (path: string, language: string) => (await fetch(`${BASE}${path}`, { headers: { 'accept-language': language } })).text()
  assert.match(await html('/', 'pt-PT,pt;q=0.9'), /<html lang="pt"/)
  assert.match(await html('/', 'de'), /<html lang="en"/)
  assert.match(await html(`/${o.business.slug}`, 'en'), /<div lang="pt" class="brand"/)
})

test('a day without free times points to the next one that has them', async () => {
  const o = await owner()
  const day = localDate(new Date(at(600)), TZ)
  const ask = async (date: string) => (await call(`/public/${o.business.slug}/slots?service=${o.services[0].id}&date=${date}`)).json
  assert.equal((await ask(day)).next, null)
  assert.equal((await call('/time-off', 'POST', { startsOn: day, endsOn: addDays(day, 2), note: '' }, o.auth)).status, 200)
  const closed = await ask(day)
  assert.deepEqual(closed.slots, [])
  assert.ok(closed.next > addDays(day, 2))
  assert.ok((await ask(closed.next)).slots.length > 0)
  assert.deepEqual(await ask(addDays(day, 400)), { slots: [], next: null })
})

test('after a visit the client gets one link to book the same again, and can refuse it', async () => {
  // Emails only leave during the day, so the business is wherever it is noon now.
  const offset = 12 - new Date().getUTCHours()
  const o = await owner({ timezone: offset === 0 ? 'UTC' : `Etc/GMT${offset > 0 ? '-' : '+'}${Math.abs(offset)}` })
  const cron = async () => (await call('/cron/reminders', 'GET', undefined, { authorization: 'Bearer test-secret' })).status
  const subjects = (email: string) => database(async (db) => (await db.query("select subject from emails where recipient = $1 and subject like 'Marcar outra vez%'", [email])).rowCount)
  const day = addDays(localDate(new Date(), o.business.timezone), 9)
  const { slots } = (await call(`/public/${o.business.slug}/slots?service=${o.services[0].id}&date=${day}`)).json
  const next = slots.length ? slots : (await call(`/public/${o.business.slug}/slots?service=${o.services[0].id}&date=${addDays(day, 1)}`)).json.slots
  const book = async (index: number, extra: Json) => {
    const input = customer({ serviceId: o.services[0].id, startsAt: next[index], ...extra })
    const r = await call(`/public/${o.business.slug}/bookings`, 'POST', input)
    assert.equal(r.status, 200, JSON.stringify(r.json))
    return { email: input.email as string, token: r.json.manageToken as string }
  }
  const [yes, no, missed, back] = [await book(0, { rebook: true }), await book(3, { rebook: false }), await book(6, { rebook: true }), await book(9, { rebook: true })]
  await database(async (db) => {
    for (const [i, b] of [yes, no, missed, back].entries()) await db.query('update bookings set starts_at = now() - make_interval(hours => $2 + 1), ends_at = now() - make_interval(hours => $2) where manage_token = $1', [b.token, 3 + i * 2])
    await db.query("update bookings set status = 'no_show' where manage_token = $1", [missed.token])
  })
  await call(`/public/${o.business.slug}/bookings`, 'POST', customer({ serviceId: o.services[0].id, startsAt: next[12], email: back.email }))
  await Promise.all([cron(), cron()])
  const text = await arrived(yes.email, 2)
  assert.ok(text.includes(`/${o.business.slug}?again=${yes.token}`))
  assert.deepEqual([await subjects(yes.email), await subjects(no.email), await subjects(missed.email), await subjects(back.email)], [1, 0, 0, 0])
  // The link brings the same service, name and email. The one of another business brings nothing.
  const other = await owner()
  const page = async (slug: string) => (await fetch(`${BASE}/${slug}?again=${yes.token}`)).text()
  assert.ok((await page(o.business.slug)).includes(yes.email))
  assert.ok(!(await page(other.business.slug)).includes(yes.email))
  assert.equal((await call(`/public/manage/${yes.token}`, 'POST', { action: 'stop' })).status, 200)
  await database(async (db) => assert.equal((await db.query('select rebook_ok from bookings where manage_token = $1', [yes.token])).rows[0].rebook_ok, false))
})

test('a booking repeats at the same time, leaves out taken days and the rest can be cancelled', async () => {
  const o = await owner()
  const email = `repete-${randomUUID()}@example.com`
  const base = { kind: 'booking', serviceId: o.services[0].id, startsAt: at(600), name: 'Rita', email }
  const third = addDays(monday, 14)
  assert.equal((await call('/bookings', 'POST', { ...base, name: 'Outro', email: '', startsAt: at(600, third) }, o.auth)).status, 200)
  const r = await call('/bookings', 'POST', { ...base, repeat: { weeks: 1, times: 26 } }, o.auth)
  assert.equal(r.status, 200, JSON.stringify(r.json))
  assert.ok(r.json.skipped.includes(third))
  const all = async () => database(async (db) => (await db.query("select id, starts_at, status from bookings where customer_email = $1 order by starts_at", [email])).rows as Json[])
  const made = await all()
  assert.equal(made.length + r.json.skipped.length, 26)
  // Half a year always crosses a clock change.
  assert.ok(made.every((b) => b.starts_at.toISOString() === at(600, localDate(b.starts_at, TZ))))
  assert.match(await arrived(email), /E também:/)
  // The first one taken: nothing is made.
  assert.equal((await call('/bookings', 'POST', { ...base, repeat: { weeks: 1, times: 3 } }, o.auth)).json.error, 'slot_taken')
  assert.equal((await call('/bookings', 'POST', { ...base, startsAt: at(900), repeat: { weeks: 3, times: 3 } }, o.auth)).status, 400)
  assert.equal((await call('/bookings', 'POST', { ...base, startsAt: at(900), repeat: { weeks: 1, times: 27 } }, o.auth)).status, 400)
  const other = await owner()
  assert.equal((await call(`/bookings/${made[1].id}`, 'PATCH', { status: 'cancelled', following: true }, other.auth)).status, 404)
  assert.equal((await call(`/bookings/${made[1].id}`, 'PATCH', { status: 'cancelled', following: true }, o.auth)).status, 200)
  assert.deepEqual((await all()).map((b) => b.status === 'confirmed'), made.map((_, i) => i === 0))
  await arrived(email, 2)
  assert.equal(inbox.filter((m) => m.to === email).length, 2)
})

test('holidays and days off are left out of a booking that repeats, but not of blocked time', async () => {
  const o = await owner()
  const off = addDays(monday, 7)
  assert.equal((await call('/time-off', 'POST', { startsOn: off, endsOn: off }, o.auth)).status, 200)
  const repeat = { weeks: 1, times: 2 }
  assert.deepEqual((await call('/bookings', 'POST', { kind: 'booking', serviceId: o.services[0].id, startsAt: at(600), name: 'Rita', repeat }, o.auth)).json.skipped, [off])
  assert.deepEqual((await call('/bookings', 'POST', { kind: 'block', startsAt: at(780), endsAt: at(840), repeat }, o.auth)).json.skipped, [])
})

test('imported clients can be found, noted, booked and deleted', async () => {
  const o = await owner()
  const find = async (query: string, auth = o.auth) => (await call('/customers', 'POST', { query }, auth)).json.customers as Json[]
  const known = `conhecido-${randomUUID()}@example.com`
  assert.equal((await call('/bookings', 'POST', { kind: 'booking', serviceId: o.services[0].id, startsAt: at(600), name: 'Conhecido', email: known }, o.auth)).status, 200)
  const clients = [{ name: 'Zélia Pó', email: 'Zelia@Example.com', phone: '912345678' }, { name: 'Sem Email', email: 'errado', phone: '913' }, { name: 'Conhecido', email: known, phone: '' }]
  assert.equal((await call('/customers/import', 'POST', { clients }, o.auth)).json.added, 2)
  assert.equal((await call('/customers/import', 'POST', { clients }, o.auth)).json.added, 0)
  assert.deepEqual(await find('zelia'), [{ name: 'Zélia Pó', email: 'zelia@example.com', phone: '912345678', bookings: 0 }])
  assert.equal((await find('')).length, 3)
  const other = await owner()
  assert.deepEqual(await find('', other.auth), [])
  const who = { name: 'Zélia Pó', email: 'zelia@example.com', phone: '912345678' }
  assert.equal((await call('/customers/detail', 'POST', who, other.auth)).status, 404)
  assert.equal((await call('/customers/note', 'PUT', { ...who, note: 'Alérgica' }, o.auth)).status, 200)
  assert.equal((await call('/customers/detail', 'POST', who, o.auth)).json.note, 'Alérgica')
  assert.equal((await call('/customers/export', 'POST', who, o.auth)).json.addedByBusiness.phone, '912345678')
  // A booking without the phone does not make a second client or lose the number.
  assert.equal((await call('/bookings', 'POST', { kind: 'booking', serviceId: o.services[0].id, startsAt: at(660), name: 'Zélia', email: who.email }, o.auth)).status, 200)
  assert.deepEqual(await find('912345678'), [{ name: 'Zélia', email: who.email, phone: '912345678', bookings: 1 }])
  const lonely = { name: 'Sem Email', email: '', phone: '913' }
  assert.equal((await call('/customers/erase', 'POST', lonely, o.auth)).status, 200)
  assert.deepEqual(await find('sem email'), [])
  assert.equal((await call('/customers/import', 'POST', { clients }, {})).status, 401)
})

test('the health check answers without an account', async () => {
  assert.equal((await call('/health')).status, 200)
})

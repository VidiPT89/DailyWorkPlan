// Creates the sample pages, or refreshes their bookings. Safe to run again: it only touches businesses marked as samples.
import { randomBytes } from 'node:crypto'
import pg from 'pg'
import sharp from 'sharp'

const url = process.env.DATABASE_URL || 'postgres://dailyworkplan@127.0.0.1:54329/dailyworkplan'
const db = new pg.Client({ connectionString: url })
const TZ = 'Europe/Lisbon'
const weekdays = (from, to, ...periods) => Array.from({ length: to - from + 1 }, (_, i) => from + i).flatMap((d) => periods.map(([a, b]) => [d, a * 60, b * 60]))

const SAMPLES = [
  {
    slug: 'exemplo-barbearia-farol', name: 'Barbearia Farol', area: 'barber', accent: 'brick', colours: ['#3b1a10', '#9c3f22', '#f0b48a'],
    about: 'Cortes clássicos, barba à navalha e conversa boa, a dois passos da baía de Cascais.', address: 'Centro, Cascais',
    services: [['Corte de cabelo', 30, 1400], ['Barba à navalha', 30, 1000], ['Lavagem', 15, 400], ['Corte de criança', 25, 1100]],
    staff: ['Duarte', 'Tomás'], hours: weekdays(2, 6, [9, 13], [14, 19]),
  },
  {
    slug: 'exemplo-atelier-olival', name: 'Atelier Olival', area: 'beauty', accent: 'plum', colours: ['#2c1026', '#7a3069', '#eabfe0'],
    about: 'Um espaço calmo no Estoril para cuidar das mãos, da pele e do tempo.', address: 'Estoril',
    services: [['Manicure', 45, 1800], ['Pedicure', 50, 2500], ['Limpeza de pele', 60, 4200], ['Sobrancelhas', 20, 900]],
    staff: ['Leonor', 'Beatriz'], hours: weekdays(1, 5, [10, 14], [15, 19]),
  },
  {
    slug: 'exemplo-casa-das-contas', name: 'Casa das Contas', area: 'tutoring', accent: 'navy', colours: ['#10182f', '#2b3f73', '#b9c7f2'],
    about: 'Explicações de Matemática e Física, do 7.º ao 12.º ano. Um aluno de cada vez.', address: 'São João do Estoril',
    services: [['Aula de 60 minutos', 60, 2000], ['Aula de 90 minutos', 90, 2800], ['Preparação para exame', 120, 3600]],
    staff: ['Henrique'], hours: weekdays(1, 5, [14, 20]),
  },
  {
    slug: 'exemplo-estudio-mare', name: 'Estúdio Maré', area: 'studio', accent: 'blue', colours: ['#0b2440', '#1a5fa8', '#a9d3f7'],
    about: 'Estúdio de fotografia com luz natural, perto do Guincho. Retrato, família e produto.', address: 'Guincho, Cascais',
    services: [['Retrato', 60, 9000], ['Sessão de família', 90, 15000], ['Fotografia de produto', 120, 18000]],
    staff: ['Marta'], hours: weekdays(1, 6, [10, 13], [14, 18]),
  },
]
const CLIENTS = ['Rui Costa', 'Inês Prata', 'André Melo', 'Joana Reis', 'Pedro Vaz', 'Sofia Dias', 'Hugo Pinto', 'Clara Nunes']

/** Drawn, not photographed: shapes in the colour of the business, to be replaced by real photos. */
const picture = (w, h, [dark, main, light], n) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${main}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs>
  <rect width="100%" height="100%" fill="url(#g)"/><circle cx="${w * (0.78 - n * 0.17)}" cy="${h * 0.34}" r="${h * 0.19}" fill="${light}"/>
  ${[0.62, 0.74, 0.86].map((top, i) => `<path d="M0 ${h * top} C ${w * 0.25} ${h * (top - 0.13 + n * 0.04)}, ${w * (0.45 + n * 0.06)} ${h * (top + 0.12)}, ${w} ${h * (top - 0.05)} V ${h} H 0 Z" fill="${i === 1 ? light : dark}" opacity="${[0.45, 0.16, 0.6][i]}"/>`).join('')}
</svg>`)).webp({ quality: 86 }).toBuffer()

await db.connect()
try {
  for (const s of SAMPLES) {
    await db.query('begin')
    let id = (await db.query('select id from businesses where slug = $1 and is_demo', [s.slug])).rows[0]?.id
    if (!id) {
      // Nobody can log in: the hash belongs to no password and the address does not exist.
      const user = (await db.query('insert into users (email, password_hash) values ($1, $2) returning id', [`${s.slug}@sample.invalid`, `${randomBytes(16).toString('base64')}.${randomBytes(32).toString('base64')}`])).rows[0].id
      id = (await db.query(
        `insert into businesses (owner_id, name, slug, area, timezone, locale, address, about, accent, is_demo) values ($1,$2,$3,$4,$5,'pt',$6,$7,$8,true) returning id`,
        [user, s.name, s.slug, s.area, TZ, s.address, s.about, s.accent])).rows[0].id
      for (const [name, minutes, cents] of s.services) await db.query('insert into services (business_id, name, duration_minutes, price_cents) values ($1,$2,$3,$4)', [id, name, minutes, cents])
      for (const name of s.staff) await db.query('insert into staff (business_id, name) values ($1,$2)', [id, name])
      for (const h of s.hours) await db.query('insert into hours values ($1,$2,$3,$4)', [id, ...h])
      for (const [i, [kind, w, h]] of [['cover', 1800, 900], ['gallery', 1200, 800], ['gallery', 1200, 800], ['gallery', 1200, 800]].entries()) {
        await db.query('insert into images (business_id, kind, position, width, height, data) values ($1,$2,$3,$4,$5,$6)', [id, kind, i, w, h, await picture(w, h, s.colours, i)])
      }
    }
    await db.query('delete from bookings where business_id = $1', [id])
    const services = (await db.query('select id, name, duration_minutes as minutes, price_cents as cents from services where business_id = $1 order by created_at', [id])).rows
    const staff = (await db.query('select id from staff where business_id = $1 order by created_at', [id])).rows
    let n = 0
    for (let day = 0; day < 14; day++) for (const [p, person] of staff.entries()) for (const [weekday, open, close] of s.hours) {
      for (let minute = open + ((day + p) % 3) * 30; minute < close; minute += 90 + ((n + day) % 3) * 30) {
        const v = services[(n + day) % services.length], client = CLIENTS[(n * 3 + day) % CLIENTS.length]
        n++
        if (minute + v.minutes > close) continue
        await db.query(
          `insert into bookings (business_id, staff_id, service_ids, service_names, service_name, price_cents, customer_name, starts_at, ends_at, source, locale, manage_token)
           select $1, $2, array[$3::uuid], array[$4::text], $4, $5, $6, t, t + make_interval(mins => $7), 'online', 'pt', $8
           from (select (current_date + $9::int + make_interval(mins => $10)) at time zone '${TZ}' as t) x
           where extract(dow from current_date + $9::int) = $11
             and not exists (select 1 from bookings k where k.staff_id = $2 and tstzrange(k.starts_at, k.ends_at) && tstzrange(t, t + make_interval(mins => $7)))`,
          [id, person.id, v.id, v.name, v.cents, client, v.minutes, randomBytes(24).toString('base64url'), day, minute, weekday])
      }
    }
    await db.query('commit')
    console.log(`/${s.slug}`)
  }
} catch (error) {
  await db.query('rollback')
  throw error
} finally {
  await db.end()
}

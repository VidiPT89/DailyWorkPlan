import 'server-only'
import { one, rows, transaction } from './db'
import { ApiError } from './http'
import { BOOKING_COLUMNS } from './bookings'
import type { Booking, Business, Customer, CustomerDetail } from './types'

type Who = { name: string; email: string; phone: string }

/** Expects $1 business, $2 email, $3 name, $4 phone and the bookings table aliased as k. */
const SAME = `k.business_id = $1 and k.kind = 'booking' and k.customer_name <> '' and
  case when $2 <> '' then k.customer_email = $2 else k.customer_email = '' and lower(k.customer_name) = lower($3) and k.customer_phone = $4 end`
const params = (businessId: string, who: Who) => [businessId, who.email, who.name, who.phone]

/** Same parameters. How a private note finds its client. */
const KEY = `case when $2 <> '' then $2 else lower($3) || '|' || $4 end`

/** Also with the same parameters. A client who came from the owner's own list. */
const CONTACT = `business_id = $1 and customer = ${KEY}`

const PAGE = 100
/** Without a search, the most recent clients. */
export async function searchCustomers(businessId: string, query: string): Promise<{ customers: Customer[]; more: boolean }> {
  const found = await rows<Customer>(
    `with people as (
       select customer_name as name, customer_email as email, customer_phone as phone, starts_at as visit from bookings where business_id = $1 and kind = 'booking' and customer_name <> ''
       union all select name, email, phone, null from contacts where business_id = $1)
     select (array_agg(name order by visit desc nulls last))[1] as name, email, (array_agg(phone order by phone = '', visit desc nulls last))[1] as phone, count(visit)::int as bookings
     from people group by email, case when email = '' then lower(name) || '|' || phone end
     having bool_or(unaccent(name) ilike unaccent($2) or email ilike $2 or phone ilike $2)
     order by max(visit) desc nulls last, lower(min(name)) limit ${PAGE + 1}`, [businessId, `%${query.replace(/[\\%_]/g, '\\$&')}%`])
  return { customers: found.slice(0, PAGE), more: found.length > PAGE }
}

/** Clients who are already here stay as they are. Returns how many are new. */
export async function importCustomers(businessId: string, clients: Who[]): Promise<number> {
  const added = await rows(
    `insert into contacts (business_id, customer, name, email, phone)
     select $1, n.customer, n.name, n.email, n.phone
     from (select *, case when email <> '' then email else lower(name) || '|' || phone end as customer from unnest($2::text[], $3::text[], $4::text[]) as x (name, email, phone)) n
     where n.customer not in (select case when customer_email <> '' then customer_email else lower(customer_name) || '|' || customer_phone end from bookings where business_id = $1 and kind = 'booking')
     on conflict do nothing returning 1`, [businessId, clients.map((c) => c.name), clients.map((c) => c.email), clients.map((c) => c.phone)])
  return added.length
}

const contactOf = (businessId: string, who: Who) =>
  one<{ name: string; email: string; phone: string; createdAt: Date }>(`select name, email, phone, created_at as "createdAt" from contacts where ${CONTACT}`, params(businessId, who))

/** Everything kept about one client of this business. */
export async function exportCustomer(business: Business, who: Who) {
  const bookings = await rows<{ id: string }>(
    `select k.id, k.service_name as service, k.price_cents as "priceCents", k.customer_name as name, k.customer_email as email, k.customer_phone as phone, k.note, k.starts_at as "startsAt",
       k.ends_at as "endsAt", k.status, k.source, k.locale as language, k.created_at as "createdAt", k.consent_at as "privacyAcceptedAt", k.consent_version as "privacyVersion", k.rebook_ok as "acceptsBookAgainEmail"
     from bookings k where ${SAME} order by k.starts_at`, params(business.id, who))
  const contact = await contactOf(business.id, who)
  if (!bookings.length && !contact) throw new ApiError(404, 'not_found')
  const emails = await rows(
    `select recipient, subject, body, created_at as "createdAt" from emails where business_id = $1 and (booking_id = any($2::uuid[]) or ($3 <> '' and recipient = $3)) order by created_at`,
    [business.id, bookings.map((b) => b.id), who.email])
  return { exportedAt: new Date(), business: business.name, ownerNote: await noteOf(business.id, who), addedByBusiness: contact, bookings, emails }
}

async function noteOf(businessId: string, who: Who) {
  return (await one<{ note: string }>(`select note from customer_notes where business_id = $1 and customer = ${KEY}`, params(businessId, who)))?.note ?? ''
}

export async function customerDetail(businessId: string, who: Who): Promise<CustomerDetail> {
  const bookings = await rows<Booking>(`select ${BOOKING_COLUMNS} from bookings k where ${SAME} order by k.starts_at desc limit 200`, params(businessId, who))
  if (!bookings.length && !(await contactOf(businessId, who))) throw new ApiError(404, 'not_found')
  return { bookings, note: await noteOf(businessId, who) }
}

export async function saveCustomerNote(businessId: string, who: Who, note: string) {
  if (!note) return void (await one(`delete from customer_notes where business_id = $1 and customer = ${KEY}`, params(businessId, who)))
  // Only for clients who exist, so that deleting a client always deletes the note.
  const saved = await one(
    `insert into customer_notes (business_id, customer, note) select $1::uuid, ${KEY}, $5 where exists (select 1 from bookings k where ${SAME}) or exists (select 1 from contacts where ${CONTACT})
     on conflict (business_id, customer) do update set note = excluded.note returning 1`, [...params(businessId, who), note])
  if (!saved) throw new ApiError(404, 'not_found')
}

/** Past bookings stay in the owner's history, without anything that identifies the client. */
export async function eraseCustomer(businessId: string, who: Who) {
  await transaction(async (db) => {
    const found = await rows<{ id: string; upcoming: boolean }>(
      `select k.id, k.status = 'confirmed' and k.ends_at > now() as upcoming from bookings k where ${SAME} for update`, params(businessId, who), db)
    const contact = await one(`select 1 from contacts where ${CONTACT} for update`, params(businessId, who), db)
    if (!found.length && !contact) throw new ApiError(404, 'not_found')
    if (found.some((b) => b.upcoming)) throw new ApiError(409, 'has_upcoming')
    const ids = found.map((b) => b.id)
    await db.query(`delete from customer_notes where business_id = $1 and customer = ${KEY}`, params(businessId, who))
    await db.query(`delete from contacts where ${CONTACT}`, params(businessId, who))
    await one(`delete from emails where business_id = $1 and (booking_id = any($2::uuid[]) or ($3 <> '' and recipient = $3))`, [businessId, ids, who.email], db)
    await one(
      `update bookings set customer_name = '', customer_email = '', customer_phone = '', note = '',
         manage_token = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') where id = any($1::uuid[])`, [ids], db)
  })
}

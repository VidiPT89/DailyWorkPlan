import { createHash, timingSafeEqual } from 'node:crypto'
import { pool, rows } from '@/lib/db'
import { ApiError, route } from '@/lib/http'
import { deliverMail, sendBookAgain, sendBookingEmail } from '@/lib/mail'

const digest = (v: string) => createHash('sha256').update(v).digest()

/** One email that fails never stops the others, nor the cleaning below. */
async function safely(send: () => Promise<unknown>) {
  try { await send() } catch (error) { console.error('cron', (error as { code?: string }).code ?? 'failed') }
}

/** Call every 15 minutes. Each business chooses a reminder in the day before, in the hour before, both or none. */
export const GET = route(async (request) => {
  const secret = process.env.CRON_SECRET
  if (!secret || !timingSafeEqual(digest(request.headers.get('authorization') ?? ''), digest(`Bearer ${secret}`))) throw new ApiError(401, 'signed_out')
  // Marking first means two calls at the same time never send the same reminder twice.
  // The one for the last hour goes first and replaces the other, so nobody gets both together.
  const due = async (choice: string, sent: string, before: string, booked: string) => rows<{ id: string }>(
    `update bookings k set ${sent} from businesses b
     where b.id = k.business_id and b.${choice} and k.kind = 'booking' and k.status = 'confirmed' and k.customer_email <> ''
       and k.${sent.split(' ')[0]} is null and k.starts_at between now() and now() + $1::interval and k.scheduled_at < now() - $2::interval
     returning k.id`, [before, booked])
  const hour = await due('reminder_hour', 'hour_reminder_sent_at = now(), reminder_sent_at = coalesce(reminder_sent_at, now())', '1 hour', '1 hour')
  const day = await due('reminder_day', 'reminder_sent_at = now()', '24 hours', '2 hours')
  for (const { id } of [...hour, ...day]) await safely(() => sendBookingEmail('reminder', id))
  // After the visit, during the day, and never to someone who did not come or who has already booked the next one.
  const visits = await rows<{ id: string; client: string }>(
    `with due as (
       select k.id from bookings k join businesses b on b.id = k.business_id
       where k.rebook_ok and k.rebook_sent_at is null and k.kind = 'booking' and k.status in ('confirmed', 'done') and k.customer_email <> '' and b.rebook_email and not b.is_demo
         and k.ends_at between now() - interval '3 days' and now() - interval '2 hours' and extract(hour from now() at time zone b.timezone) between 9 and 19
         and not exists (select 1 from bookings n where n.business_id = k.business_id and n.customer_email = k.customer_email and n.status = 'confirmed' and n.starts_at > now())
       for update of k skip locked)
     update bookings k set rebook_sent_at = now() from due where k.id = due.id returning k.id, k.business_id || k.customer_email as client`)
  // Two visits on the same day are worth one email.
  const again = [...new Map(visits.map((v) => [v.client, v.id])).values()]
  for (const id of again) await safely(() => sendBookAgain(id))
  // Also tries again what the mail server refused before.
  const sent = await deliverMail()
  await pool().query("delete from emails where created_at < now() - interval '90 days'")
  // Attempt counters may hold an IP address, so they do not stay around.
  await pool().query("delete from rate_limits where window_start < now() - interval '1 day'")
  await pool().query('delete from password_resets where expires_at < now()')
  // Visitors try the sample pages with their own details, so those go within a day.
  await pool().query("delete from bookings k using businesses b where b.id = k.business_id and b.is_demo and k.consent_at is not null and k.created_at < now() - interval '1 day'")
  return { reminders: hour.length + day.length, again: again.length, sent }
})

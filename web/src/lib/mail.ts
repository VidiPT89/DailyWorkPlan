import 'server-only'
import { after } from 'next/server'
import nodemailer, { type Transporter } from 'nodemailer'
import { one, pool, rows } from './db'

type Kind = 'confirmed' | 'moved' | 'cancelled' | 'reminder' | 'again'
type Row = {
  businessId: string; business: string; slug: string; phone: string; address: string; timezone: string; owner: string; contact: string; businessLocale: string
  service: string; name: string; email: string; startsAt: Date; locale: string; token: string; source: string; staff: string | null; isDemo: boolean
}

const SUBJECT: Record<string, Record<Kind, string>> = {
  en: { confirmed: 'Booking confirmed', moved: 'Booking moved', cancelled: 'Booking cancelled', reminder: 'Reminder', again: 'Book again' },
  pt: { confirmed: 'Marcação confirmada', moved: 'Marcação alterada', cancelled: 'Marcação cancelada', reminder: 'Lembrete', again: 'Marcar outra vez' },
}
const FOR_OWNER: Record<string, Record<'confirmed' | 'moved' | 'cancelled', string>> = {
  en: { confirmed: 'New booking', moved: 'Moved by the client', cancelled: 'Cancelled by the client' },
  pt: { confirmed: 'Nova marcação', moved: 'Alterada pelo cliente', cancelled: 'Cancelada pelo cliente' },
}

export const siteUrl = () => process.env.APP_URL || 'http://localhost:3400'
const oneLine = (value: string) => value.replace(/[\r\n]+/g, ' ')

type Mail = { to: string; subject: string; text: string; replyTo?: string }

let transport: Transporter | undefined
function smtp() {
  if (!process.env.SMTP_HOST) return null
  const port = Number(process.env.SMTP_PORT || 587)
  return (transport ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST, port, secure: port === 465, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  }))
}
async function sendNow(mail: Mail): Promise<boolean> {
  try {
    await smtp()!.sendMail({ from: process.env.SMTP_FROM || process.env.SMTP_USER, to: mail.to, replyTo: mail.replyTo || undefined, subject: mail.subject, text: mail.text })
    return true
  } catch (error) {
    // Without the address, which would stay in the logs.
    console.error('mail', (error as { code?: string }).code ?? 'failed')
    return false
  }
}

/** Sends what is waiting. Two calls at the same time never take the same email, even with a slow mail server. */
export async function deliverMail(): Promise<number> {
  if (!smtp()) return 0
  const waiting = await rows<Mail & { id: string }>(
    `update emails set attempts = attempts + 1, tried_at = now() where id in (
       select id from emails where not delivered and attempts < 8 and retry_until > now() and (tried_at is null or tried_at < now() - interval '10 minutes')
       order by created_at limit 50 for update skip locked)
     returning id, recipient as "to", subject, body as text, reply_to as "replyTo"`)
  let sent = 0
  for (const mail of waiting) {
    if (!(await sendNow(mail))) continue
    await pool().query('update emails set delivered = true where id = $1', [mail.id])
    sent++
  }
  return sent
}

/** Saved first and sent after the answer, so that a slow mail server never keeps anyone waiting. */
async function queue(b: Row, bookingId: string, mail: Mail, until?: Date) {
  await pool().query(
    `insert into emails (business_id, booking_id, recipient, subject, body, reply_to, retry_until) values ($1,$2,$3,$4,$5,$6, coalesce($7, now() + interval '6 hours'))`,
    [b.businessId, bookingId, mail.to, oneLine(mail.subject), mail.text, mail.replyTo ?? '', until ?? null])
  after(deliverMail)
}

const load = (bookingId: string) => one<Row>(
  `select b.id as "businessId", b.name as business, b.slug, b.is_demo as "isDemo", b.phone, b.address, b.timezone, b.locale as "businessLocale", u.email as owner, b.contact_email as contact,
     k.service_name as service, k.customer_name as name, k.customer_email as email, k.starts_at as "startsAt", k.locale, k.manage_token as token, k.source,
     case when (select count(*) from staff x where x.business_id = b.id) > 1 then s.name end as staff
   from bookings k join businesses b on b.id = k.business_id join users u on u.id = b.owner_id left join staff s on s.id = k.staff_id where k.id = $1`, [bookingId])

const when = (b: Row, locale: string, at = b.startsAt) =>
  new Intl.DateTimeFormat(locale === 'pt' ? 'pt-PT' : 'en-GB', { dateStyle: 'full', timeStyle: 'short', timeZone: b.timezone }).format(at)

/** `later` are the other days of a booking that repeats. One email for all of them. */
export async function sendBookingEmail(kind: Exclude<Kind, 'again'>, bookingId: string, later: Date[] = []) {
  const b = await load(bookingId)
  if (!b || b.isDemo) return
  // Nobody needs an email about a visit that the owner is only writing down.
  if (b.email && [b.startsAt, ...later].some((d) => d > new Date())) {
    const pt = b.locale === 'pt'
    const details = [`${SUBJECT[b.locale][kind]}: ${b.service}`, when(b, b.locale), b.staff && `${pt ? 'Com' : 'With'} ${b.staff}`, b.business, b.address, b.phone, b.contact].filter(Boolean)
    const paragraphs = [pt ? `Olá ${b.name},` : `Hi ${b.name},`, details.join('\n')]
    if (later.length) paragraphs.push([pt ? 'E também:' : 'And also:', ...later.map((d) => when(b, b.locale, d))].join('\n'))
    if (kind !== 'cancelled') {
      paragraphs.push(`${pt ? (later.length ? 'Mudar a hora ou cancelar a primeira' : 'Mudar a hora ou cancelar') : later.length ? 'Change the time or cancel the first one' : 'Change the time or cancel'}: ${siteUrl()}/manage/${b.token}`)
      paragraphs.push(`${pt ? 'Adicionar ao calendário' : 'Add to calendar'}: ${siteUrl()}/api/public/manage/${b.token}/calendar`)
    }
    await queue(b, bookingId, { to: b.email, subject: `${SUBJECT[b.locale][kind]}: ${b.business}`, text: paragraphs.join('\n\n'), replyTo: b.contact }, kind === 'reminder' ? b.startsAt : undefined)
  }
  if (b.source === 'online' && kind === 'confirmed') await notifyOwner(kind, bookingId)
}

/** After the visit: one link opens the page with the same services and person already chosen. */
export async function sendBookAgain(bookingId: string) {
  const b = await load(bookingId)
  if (!b || b.isDemo) return
  const [link, stop] = [`${siteUrl()}/${b.slug}?again=${b.token}`, `${siteUrl()}/manage/${b.token}`]
  const text = b.locale === 'pt'
    ? [`Olá ${b.name},`, `Obrigado pela visita. Quando quiser voltar, já deixámos tudo escolhido (${b.service}${b.staff ? `, com ${b.staff}` : ''}). Só falta a hora:`, link, [b.business, b.phone, b.contact].filter(Boolean).join('\n'), `Não quer receber estes emails? ${stop}`]
    : [`Hi ${b.name},`, `Thank you for your visit. When you want to come back, everything is already chosen (${b.service}${b.staff ? `, with ${b.staff}` : ''}). Just pick a time:`, link, [b.business, b.phone, b.contact].filter(Boolean).join('\n'), `Do not want these emails? ${stop}`]
  await queue(b, bookingId, { to: b.email, subject: `${SUBJECT[b.locale].again}: ${b.business}`, text: text.join('\n\n'), replyTo: b.contact })
}

/** Tells the owner about something the client did. */
export async function notifyOwner(kind: 'confirmed' | 'moved' | 'cancelled', bookingId: string) {
  const b = await load(bookingId)
  if (b && !b.isDemo) await queue(b, bookingId, { to: b.owner, subject: `${FOR_OWNER[b.businessLocale][kind]}: ${b.name}`, text: [b.name, b.service, when(b, b.businessLocale), b.staff].filter(Boolean).join('\n'), replyTo: b.email })
}

/** Never kept once there is a mail server, because the link gives access to the account. */
export async function sendResetEmail(user: { businessId: string; email: string }, token: string, locale: string) {
  const link = `${siteUrl()}/reset/${token}`
  const mail = {
    to: user.email, subject: locale === 'pt' ? 'Nova palavra-passe' : 'New password',
    text: locale === 'pt'
      ? `Para escolheres uma nova palavra-passe do DailyWorkPlan, abre este link na próxima hora:\n\n${link}\n\nSe não foste tu a pedir, ignora este email.`
      : `To choose a new DailyWorkPlan password, open this link within the next hour:\n\n${link}\n\nIf you did not ask for this, ignore this email.`,
  }
  if (smtp()) await sendNow(mail)
  else await pool().query('insert into emails (business_id, recipient, subject, body) values ($1,$2,$3,$4)', [user.businessId, mail.to, mail.subject, mail.text])
}

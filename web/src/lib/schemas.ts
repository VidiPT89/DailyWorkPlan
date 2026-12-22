import { z } from 'zod'
import { AREAS } from './areas'
import { PALETTE } from './palette'
import { BUFFER, MAX_DAYS, MAX_IMPORT, MAX_REPEAT, MAX_SERVICES, NOTICE, REPEAT_WEEKS } from './rules'
import { isDate } from './time'

const text = (max: number) => z.string().trim().max(max)
const localeSchema = z.enum(['en', 'pt'])
const email = z.string().trim().toLowerCase().max(200).pipe(z.email())
const timezone = z.string().max(60).refine((tz) => {
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true } catch { return false }
})
/** It goes into emails, so it cannot carry links or extra lines. */
const personName = text(80).min(2).refine((v) => !/[\r\n]|:\/\/|www\./i.test(v))
export const signupSchema = z.object({
  email, password: z.string().min(8).max(200), businessName: text(80).min(2),
  area: z.enum(AREAS.map((a) => a.id) as [string, ...string[]]), locale: localeSchema,
  timezone: timezone.default('Europe/Lisbon'),
})
export const loginSchema = z.object({ email, password: z.string().max(200) })
export const businessSchema = z.object({ name: text(80).min(2), phone: text(40), address: text(200), locale: localeSchema, timezone, contactEmail: z.union([z.literal(''), email]),
  about: text(1000), accent: z.enum(PALETTE.map((c) => c.id) as [string, ...string[]]),
  minNotice: z.literal(NOTICE), cancelNotice: z.literal(NOTICE), buffer: z.literal(BUFFER), maxDays: z.literal(MAX_DAYS), closeHolidays: z.boolean(), reminderDay: z.boolean(), reminderHour: z.boolean(), rebookEmail: z.boolean(),
}).partial()
const day = z.string().refine(isDate)
export const timeOffSchema = z.object({ startsOn: day, endsOn: day, note: text(100).default(''), staffId: z.union([z.uuid(), z.literal('')]).nullish().transform((v) => v || null) }).refine((r) => r.startsOn <= r.endsOn)
export const imageKind = z.enum(['cover', 'logo', 'gallery'])
/** A client is known by email. Without one, by name and phone. */
export const customerSchema = z.object({ name: text(80), email: text(200), phone: text(40) })
export const serviceSchema = z.object({
  name: text(80).min(1), durationMinutes: z.int().min(5).max(720), priceCents: z.int().min(0).max(1_000_000), active: z.boolean().default(true),
})
export const hoursSchema = z.array(z.object({
  weekday: z.int().min(0).max(6), open: z.int().min(0).max(1439), close: z.int().min(1).max(1440),
}).refine((h) => h.open < h.close)).max(28).refine((all) =>
  all.every((a, i) => all.every((b, j) => i === j || a.weekday !== b.weekday || a.close <= b.open || b.close <= a.open)))
export const staffSchema = z.object({ name: text(80).min(1), active: z.boolean(), skips: z.array(z.uuid()).max(500), hours: hoursSchema.nullable() })
export const customerNoteSchema = customerSchema.extend({ note: text(1000) })
/** An email with a mistake is left out, so that one bad line does not stop the whole list. */
export const importSchema = z.object({ clients: z.array(z.object({ name: text(80).min(1), email: email.catch(''), phone: text(40).default('') })).min(1).max(MAX_IMPORT) })
export const forgotSchema = z.object({ email, locale: localeSchema })
export const resetSchema = z.object({ token: z.string().max(200), password: z.string().min(8).max(200) })
/** One service, or several done one after the other. */
const services = { serviceId: z.uuid().optional(), serviceIds: z.array(z.uuid()).max(MAX_SERVICES).optional() }
export const chosenServices = (input: { serviceId?: string; serviceIds?: string[] }) => input.serviceIds ?? (input.serviceId ? [input.serviceId] : [])
const instant = z.iso.datetime({ offset: true }).transform((v) => new Date(v))
export const publicBookingSchema = z.object({
  ...services, staffId: z.uuid().optional(), requestId: z.uuid().optional(), startsAt: instant, name: personName, email, phone: text(40).default(''), note: text(500).default(''), locale: localeSchema, consent: z.literal(true),
  /** The email after the visit. */
  rebook: z.boolean().default(false),
})
export const manageSchema = z.discriminatedUnion('action', [z.object({ action: z.literal('cancel') }), z.object({ action: z.literal('stop') }), z.object({ action: z.literal('move'), startsAt: instant })])
const repeat = z.object({ weeks: z.literal(REPEAT_WEEKS), times: z.int().min(2).max(MAX_REPEAT) }).optional()
export const ownerBookingSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('booking'), ...services, staffId: z.uuid().optional(), startsAt: instant, name: text(80).min(1),
    email: z.union([z.literal(''), email]).default(''), phone: text(40).default(''), note: text(500).default(''), repeat,
  }),
  z.object({ kind: z.literal('block'), staffId: z.uuid().optional(), startsAt: instant, endsAt: instant, note: text(500).default(''), repeat }),
])
export const bookingPatchSchema = z.object({ status: z.enum(['confirmed', 'done', 'no_show', 'cancelled']), startsAt: instant, staffId: z.uuid(),
  /** With a cancellation: also the ones after it in the same series. */
  following: z.boolean(),
}).partial()

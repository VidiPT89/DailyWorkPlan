import type { Locale } from './i18n'

export type Business = {
  id: string; ownerId: string; name: string; slug: string; area: string
  timezone: string; locale: Locale; phone: string; address: string
  about: string; accent: string
  minNotice: number; cancelNotice: number; buffer: number; maxDays: number; closeHolidays: boolean
  reminderDay: boolean; reminderHour: boolean
  /** An email after the visit, with a link to book the same again. */
  rebookEmail: boolean
  /** Shown to clients. The email of the account never is. */
  contactEmail: string
  /** An invented business that shows how a page looks. */
  isDemo: boolean
}
export type Picture = { id: string; kind: 'cover' | 'logo' | 'gallery'; width: number; height: number }
/** Without a person, the whole business is closed. */
export type TimeOff = { id: string; startsOn: string; endsOn: string; note: string; staffId: string | null }
export type Closures = { timeOff: TimeOff[]; holidays: string[] }
export type Customer = { name: string; email: string; phone: string; bookings: number }
export type CustomerDetail = { bookings: Booking[]; note: string }
export type Service = { id: string; name: string; durationMinutes: number; priceCents: number; active: boolean }
/** The services of one booking, done one after the other. */
export type Basket = { ids: string[]; names: string[]; durationMinutes: number; priceCents: number }
export type Hours = { weekday: number; open: number; close: number }
/** `skips` are the services this person does not do. Without own hours, the ones of the business apply. */
export type Staff = { id: string; name: string; active: boolean; skips: string[]; hours: Hours[] | null }
export type Stats = {
  from: string; days: { date: string; count: number }[]; bookings: number; valueCents: number; noShows: number; cancelled: number
  /** Booked share of the open time, 0 to 100. Null when there was no open time. */
  occupancy: number | null; next7: number
  services: { name: string; count: number }[]; staff: { name: string; count: number }[]
}
export type Status = 'confirmed' | 'done' | 'no_show' | 'cancelled'
export type Booking = {
  id: string; kind: 'booking' | 'block'; serviceName: string; priceCents: number
  customerName: string; customerEmail: string; customerPhone: string; note: string
  startsAt: string; endsAt: string; status: Status; source: 'online' | 'manual'; staffId: string | null
  /** The same in all the bookings that were made together to repeat. */
  seriesId: string | null
}

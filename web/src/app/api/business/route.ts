import { BUSINESS_COLUMNS, requireBusiness } from '@/lib/auth'
import { one } from '@/lib/db'
import { body, route } from '@/lib/http'
import { businessSchema } from '@/lib/schemas'

export const GET = route(async (request) => ({ business: await requireBusiness(request) }))

export const PATCH = route(async (request) => {
  const business = await requireBusiness(request)
  const next = { ...business, ...(await body(request, businessSchema)) }
  return {
    business: await one(
      `update businesses b set name = $2, phone = $3, address = $4, locale = $5, about = $6, accent = $7,
         min_notice = $8, cancel_notice = $9, buffer = $10, max_days = $11, close_holidays = $12, reminder_day = $13, reminder_hour = $14, timezone = $15, contact_email = $16, rebook_email = $17 where id = $1 returning ${BUSINESS_COLUMNS}`,
      [business.id, next.name, next.phone, next.address, next.locale, next.about, next.accent, next.minNotice, next.cancelNotice, next.buffer, next.maxDays, next.closeHolidays, next.reminderDay, next.reminderHour, next.timezone, next.contactEmail, next.rebookEmail]),
  }
})

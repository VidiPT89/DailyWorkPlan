import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ManageBooking } from '@/components/ManageBooking'
import { bookingByToken } from '@/lib/public'
import { addDays, localDate } from '@/lib/time'

export const metadata: Metadata = { robots: { index: false }, referrer: 'no-referrer' }

export default async function Page({ params }: PageProps<'/manage/[token]'>) {
  const { token } = await params
  const found = await bookingByToken(token)
  if (!found) notFound()
  const { business: b, booking } = found
  const today = localDate(new Date(), b.timezone)
  return <ManageBooking token={token} state={booking.state} startsAt={booking.startsAt.toISOString()} service={booking.service} staff={booking.staff} locale={booking.locale} over={booking.over} rebookOk={booking.rebookOk && b.rebookEmail} today={today} last={addDays(today, b.maxDays)}
    business={{ name: b.name, slug: b.slug, timezone: b.timezone, accent: b.accent, cancelNotice: b.cancelNotice }} />
}

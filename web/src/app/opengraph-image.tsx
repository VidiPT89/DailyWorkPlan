import { CARD, drawCard } from '@/lib/card'

export const alt = 'DailyWorkPlan'
export const size = CARD
export const contentType = 'image/png'
export default function Image() { return drawCard('DailyWorkPlan', 'Bookings and clients, day by day.', '#12384a') }

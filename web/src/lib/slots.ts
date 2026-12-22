import { localDate, localMinute, weekday, zonedToUtc } from './time.ts'

const GRID_MINUTES = 15

type Interval = { weekday: number; open: number; close: number }
type Busy = { start: Date; end: Date }

/** Free start times for one local day. */
export function freeSlots(input: {
  date: string
  timeZone: string
  duration: number
  hours: Interval[]
  busy: Busy[]
  now: Date
}): Date[] {
  const { date, timeZone, duration, hours, busy, now } = input
  const day = weekday(date)
  const slots: Date[] = []
  for (const interval of hours.filter((h) => h.weekday === day).sort((a, b) => a.open - b.open)) {
    for (let minute = interval.open; minute + duration <= interval.close; minute += GRID_MINUTES) {
      const start = zonedToUtc(date, minute, timeZone)
      // Skip local times that do not exist on the day the clock goes forward.
      if (localMinute(start, timeZone) !== minute || localDate(start, timeZone) !== date) continue
      const end = new Date(start.getTime() + duration * 60_000)
      if (start <= now) continue
      if (busy.some((b) => start < b.end && b.start < end)) continue
      slots.push(start)
    }
  }
  return slots
}

import { addDays, localDate, localMinute, weekday } from './time.ts'

type Range = { startsOn: string; endsOn: string }
type Hours = { weekday: number; open: number; close: number }

const PORTUGAL = ['Europe/Lisbon', 'Atlantic/Madeira', 'Atlantic/Azores']
export const hasHolidays = (timeZone: string) => PORTUGAL.includes(timeZone)

function easter(year: number): string {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const n = h + l - 7 * m + 114
  return `${year}-${String(Math.floor(n / 31)).padStart(2, '0')}-${String((n % 31) + 1).padStart(2, '0')}`
}

/** Portuguese national holidays. Local ones are added by the owner as a day off. */
export function nationalHolidays(year: number): string[] {
  const sunday = easter(year)
  return [
    ...['01-01', '04-25', '05-01', '06-10', '08-15', '10-05', '11-01', '12-01', '12-08', '12-25'].map((d) => `${year}-${d}`),
    addDays(sunday, -2), sunday, addDays(sunday, 60),
  ].sort()
}

/** Days off that apply to one person or, without one, to the whole business. */
export const daysOffOf = <T extends { staffId: string | null }>(timeOff: T[], staffId: string | null) =>
  timeOff.filter((r) => r.staffId === null || r.staffId === staffId)

export const isClosed = (date: string, timeOff: Range[], holidays: string[]) =>
  holidays.includes(date) || timeOff.some((r) => r.startsOn <= date && date <= r.endsOn)

type OpenStatus = { open: true; until: number } | { open: false; date: string; minute: number } | null

/** Is the business open right now, and when does that change? Null when nothing opens in the next two months. */
export function openStatus(input: { hours: Hours[]; timeOff: Range[]; holidays: string[]; now: Date; timeZone: string }): OpenStatus {
  const { hours, timeOff, holidays, now, timeZone } = input
  const today = localDate(now, timeZone)
  const minute = localMinute(now, timeZone)
  for (let i = 0; i <= 60; i++) {
    const date = addDays(today, i)
    if (isClosed(date, timeOff, holidays)) continue
    const day = hours.filter((h) => h.weekday === weekday(date)).sort((a, b) => a.open - b.open)
    if (i === 0) {
      const current = day.find((h) => h.open <= minute && minute < h.close)
      if (current) {
        let until = current.close
        for (const h of day) if (h.open === until) until = h.close
        return { open: true, until }
      }
    }
    const next = day.find((h) => i > 0 || h.open > minute)
    if (next) return { open: false, date, minute: next.open }
  }
  return null
}

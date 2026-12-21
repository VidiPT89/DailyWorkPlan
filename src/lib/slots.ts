import type { Business, DayHours, Service } from "@/lib/catalog";

export type BusyBlock = { startsAt: Date; endsAt: Date };

const LISBON = "Europe/Lisbon";

export function lisbonParts(date: Date): { year: number; month: number; day: number; weekday: number; hour: number; minute: number } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: LISBON,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const read = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  const weekdayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return {
    year: Number(read("year")),
    month: Number(read("month")),
    day: Number(read("day")),
    weekday: weekdayMap[read("weekday")] ?? 0,
    hour: Number(read("hour")),
    minute: Number(read("minute")),
  };
}

export function lisbonDateKey(date: Date): string {
  const parts = lisbonParts(date);
  return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

export function zonedTime(dayKey: string, hhmm: string): Date {
  const [year, month, day] = dayKey.split("-").map(Number);
  const [hour, minute] = hhmm.split(":").map(Number);
  const guess = new Date(Date.UTC(year, month - 1, day, hour, minute, 0));
  const parts = lisbonParts(guess);
  const wanted = hour * 60 + minute;
  const got = parts.hour * 60 + parts.minute;
  const dayDelta = parts.day - day;
  const adjust = (wanted - got - dayDelta * 24 * 60) * 60_000;
  return new Date(guess.getTime() + adjust);
}

function minutesOf(hhmm: string): number {
  const [hour, minute] = hhmm.split(":").map(Number);
  return hour * 60 + minute;
}

function overlaps(start: Date, end: Date, busy: BusyBlock[]): boolean {
  return busy.some((block) => start < block.endsAt && end > block.startsAt);
}

export function hoursForDay(business: Business, dayKey: string): DayHours {
  const noon = zonedTime(dayKey, "12:00");
  return business.hours[lisbonParts(noon).weekday] ?? null;
}

export function buildSlots(options: {
  business: Business;
  service: Service;
  dayKey: string;
  busy: BusyBlock[];
  now?: Date;
}): { startsAt: string; endsAt: string; label: string; available: boolean }[] {
  const hours = hoursForDay(options.business, options.dayKey);
  if (!hours) return [];
  const now = options.now ?? new Date();
  const open = minutesOf(hours.open);
  const close = minutesOf(hours.close);
  const step = options.service.durationMinutes;
  const slots = [];
  for (let minute = open; minute + step <= close; minute += step) {
    const hh = String(Math.floor(minute / 60)).padStart(2, "0");
    const mm = String(minute % 60).padStart(2, "0");
    const startsAt = zonedTime(options.dayKey, `${hh}:${mm}`);
    const endsAt = new Date(startsAt.getTime() + step * 60_000);
    const available = startsAt.getTime() > now.getTime() && !overlaps(startsAt, endsAt, options.busy);
    slots.push({
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
      label: `${hh}:${mm}`,
      available,
    });
  }
  return slots;
}

export function reminderDue(startsAt: Date, now: Date, alreadySent: boolean): boolean {
  if (alreadySent) return false;
  const delta = startsAt.getTime() - now.getTime();
  return delta > 0 && delta <= 60 * 60_000;
}

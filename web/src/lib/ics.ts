const escape = (v: string) => v.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1')
const stamp = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, '')

/** Lines longer than 75 bytes must be folded, without cutting a character in half. */
function fold(line: string): string {
  let out = '', size = 0
  for (const char of line) {
    const bytes = new TextEncoder().encode(char).length
    if (size + bytes > 74) { out += '\r\n '; size = 1 }
    out += char
    size += bytes
  }
  return out
}

export function calendarFile(e: { id: string; start: Date; end: Date; title: string; location: string; url: string }): string {
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//DailyWorkPlan//EN', 'BEGIN:VEVENT',
    `UID:${e.id}@dailyworkplan`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(e.start)}`, `DTEND:${stamp(e.end)}`,
    `SUMMARY:${escape(e.title)}`, ...(e.location ? [`LOCATION:${escape(e.location)}`] : []), `URL:${e.url}`, `DESCRIPTION:${escape(e.url)}`,
    'END:VEVENT', 'END:VCALENDAR', '',
  ].map(fold).join('\r\n')
}

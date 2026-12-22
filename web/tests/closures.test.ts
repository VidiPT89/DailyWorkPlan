import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { isClosed, nationalHolidays, openStatus } from '../src/lib/closures.ts'
import { calendarFile } from '../src/lib/ics.ts'
import { PALETTE } from '../src/lib/palette.ts'
import { zonedToUtc } from '../src/lib/time.ts'

const timeZone = 'Europe/Lisbon'
// 2027-01-11 is a Monday.
const hours = [{ weekday: 1, open: 840, close: 1080 }, { weekday: 1, open: 540, close: 780 }]
const at = (date: string, minute: number, o: object = {}) => openStatus({ hours, timeOff: [], holidays: [], timeZone, now: zonedToUtc(date, minute, timeZone), ...o })

test('Portuguese national holidays, including the ones that move with Easter', () => {
  const y = nationalHolidays(2027)
  assert.equal(y.length, 13)
  for (const d of ['2027-03-26', '2027-03-28', '2027-05-27', '2027-04-25', '2027-12-25']) assert.ok(y.includes(d), d)
  assert.ok(nationalHolidays(2026).includes('2026-04-05'))
  assert.ok(nationalHolidays(2038).includes('2038-04-25'))
})

test('days off include the first and the last day', () => {
  const off = [{ startsOn: '2027-08-02', endsOn: '2027-08-04' }]
  assert.deepEqual(['2027-08-01', '2027-08-02', '2027-08-04', '2027-08-05'].map((d) => isClosed(d, off, [])), [false, true, true, false])
})

test('open now, lunch break, after closing and days off', () => {
  assert.deepEqual(at('2027-01-11', 600), { open: true, until: 780 })
  assert.deepEqual(at('2027-01-11', 780), { open: false, date: '2027-01-11', minute: 840 })
  assert.deepEqual(at('2027-01-11', 1080), { open: false, date: '2027-01-18', minute: 540 })
  assert.deepEqual(at('2027-01-11', 600, { holidays: ['2027-01-11'] }), { open: false, date: '2027-01-18', minute: 540 })
  assert.deepEqual(at('2027-01-11', 600, { hours: [{ weekday: 1, open: 540, close: 780 }, { weekday: 1, open: 780, close: 1080 }] }), { open: true, until: 1080 })
  assert.equal(at('2027-01-11', 600, { hours: [] }), null)
})

test('calendar files escape text and fold long lines', () => {
  const file = calendarFile({ id: '1', start: new Date('2027-01-11T09:00:00Z'), end: new Date('2027-01-11T09:30:00Z'), title: 'Corte; barba, etc\nBEGIN:VALARM', location: 'Rua ção '.repeat(20), url: 'https://example.com/x' })
  assert.ok(file.includes('DTSTART:20270111T090000Z\r\nDTEND:20270111T093000Z'))
  assert.ok(file.includes('SUMMARY:Corte\\; barba\\, etc\\nBEGIN:VALARM'))
  assert.ok(file.split('\r\n').every((l) => Buffer.byteLength(l) <= 75))
  assert.ok(file.replace(/\r\n /g, '').includes('Rua ção '.repeat(20)))
})

test('every colour of a business page is readable', () => {
  const light = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const contrast = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05) }
  for (const c of PALETTE) {
    assert.ok(contrast(c.light, '#ffffff') >= 4.5 && contrast(c.light, '#f3f6f7') >= 4.5, `${c.id} light`)
    assert.ok(contrast(c.dark, '#0c151a') >= 4.5 && contrast(c.dark, '#142129') >= 4.5, `${c.id} dark`)
  }
  const css = readFileSync(new URL('../src/app/globals.css', import.meta.url), 'utf8')
  for (const block of css.match(/--page: [^}]+/g)!.slice(0, 3)) {
    const v = (name: string) => block.match(new RegExp(`--${name}: (#\\w+)`))![1]
    for (const text of ['ink', 'soft', 'accent', 'now', 'danger']) for (const on of ['page', 'card']) assert.ok(contrast(v(text), v(on)) >= 4.5, `${text} on ${on}: ${contrast(v(text), v(on))}`)
    assert.ok(contrast(v('field'), v('card')) >= 3 && contrast(v('field'), v('page')) >= 3, 'edge of a field')
  }
})

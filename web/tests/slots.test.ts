import assert from 'node:assert/strict'
import { test } from 'node:test'
import { freeSlots } from '../src/lib/slots.ts'
import { addDays, clock, isDate, localMinute, zonedToUtc } from '../src/lib/time.ts'

const tz = 'Europe/Lisbon'
const past = new Date('2026-01-01T00:00:00Z')
// 2027-01-11 is a Monday.
const hours = [{ weekday: 1, open: 540, close: 780 }, { weekday: 1, open: 840, close: 1080 }]
const run = (o: object = {}) =>
  freeSlots({ date: '2027-01-11', timeZone: tz, duration: 60, hours, busy: [], now: past, ...o })
const labels = (s: Date[]) => s.map((d) => clock(localMinute(d, tz)))

test('respects opening hours and the lunch break', () => {
  const l = labels(run())
  assert.equal(l[0], '09:00')
  assert.ok(l.includes('12:00'))
  assert.ok(!l.includes('12:15'))
  assert.ok(l.includes('14:00'))
  assert.equal(l.at(-1), '17:00')
})

test('closed days have no slots', () => assert.deepEqual(run({ date: '2027-01-12' }), []))

test('busy time is excluded but back-to-back is allowed', () => {
  const busy = [{ start: zonedToUtc('2027-01-11', 600, tz), end: zonedToUtc('2027-01-11', 660, tz) }]
  const l = labels(run({ busy }))
  assert.ok(l.includes('09:00'))
  assert.ok(!l.includes('09:15'))
  assert.ok(!l.includes('10:45'))
  assert.ok(l.includes('11:00'))
})

test('past times are not offered', () => {
  const l = labels(run({ now: zonedToUtc('2027-01-11', 840, tz) }))
  assert.equal(l[0], '14:15')
})

test('summer and winter time keep the same local hour', () => {
  assert.equal(zonedToUtc('2027-01-11', 540, tz).toISOString(), '2027-01-11T09:00:00.000Z')
  assert.equal(zonedToUtc('2027-07-12', 540, tz).toISOString(), '2027-07-12T08:00:00.000Z')
  assert.equal(zonedToUtc('2027-07-12', 540, 'America/New_York').toISOString(), '2027-07-12T13:00:00.000Z')
})

test('the hour skipped by the clock change is not offered', () => {
  // Lisbon jumps from 01:00 to 02:00 on Sunday 2027-03-28.
  const l = labels(freeSlots({ date: '2027-03-28', timeZone: tz, duration: 30, hours: [{ weekday: 0, open: 0, close: 180 }], busy: [], now: past }))
  assert.ok(l.includes('00:45'))
  assert.ok(!l.some((x) => x.startsWith('01:')))
  assert.ok(l.includes('02:00'))
  assert.equal(new Set(l).size, l.length)
})

test('date helpers', () => {
  assert.equal(addDays('2027-02-28', 1), '2027-03-01')
  assert.equal(isDate('2027-02-30'), false)
  assert.equal(isDate('2027-02-28'), true)
})

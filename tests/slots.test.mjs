import assert from "node:assert/strict";
import test from "node:test";

function overlaps(start, end, busy) {
  return busy.some((block) => start < block.endsAt && end > block.startsAt);
}

function reminderDue(startsAt, now, alreadySent) {
  if (alreadySent) return false;
  const delta = startsAt.getTime() - now.getTime();
  return delta > 0 && delta <= 60 * 60_000;
}

test("a slot that touches a booking edge stays free", () => {
  const busy = [{ startsAt: new Date("2026-12-22T10:00:00Z"), endsAt: new Date("2026-12-22T10:30:00Z") }];
  assert.equal(overlaps(new Date("2026-12-22T10:30:00Z"), new Date("2026-12-22T11:00:00Z"), busy), false);
  assert.equal(overlaps(new Date("2026-12-22T09:30:00Z"), new Date("2026-12-22T10:00:00Z"), busy), false);
});

test("a slot inside a booking is taken", () => {
  const busy = [{ startsAt: new Date("2026-12-22T10:00:00Z"), endsAt: new Date("2026-12-22T11:00:00Z") }];
  assert.equal(overlaps(new Date("2026-12-22T10:30:00Z"), new Date("2026-12-22T11:00:00Z"), busy), true);
});

test("reminder fires inside the hour and only once", () => {
  const start = new Date("2026-12-22T11:00:00Z");
  assert.equal(reminderDue(start, new Date("2026-12-22T10:10:00Z"), false), true);
  assert.equal(reminderDue(start, new Date("2026-12-22T09:50:00Z"), false), false);
  assert.equal(reminderDue(start, new Date("2026-12-22T10:10:00Z"), true), false);
  assert.equal(reminderDue(start, new Date("2026-12-22T11:00:00Z"), false), false);
});

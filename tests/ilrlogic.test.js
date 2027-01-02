'use strict';
// 🧮 ILR checker logic (HC 791, in force 27 January 2027)
const test = require('node:test'), assert = require('node:assert/strict');
const L = require('../ilr-logic.js');
const T = s => L.d(s);
const base = { visa: 'sw', absence: 'ok', refused: 'no', expNow: '2030-01-01', exp27: '' };
const run = (x, today = '2027-01-02') => L.assess(Object.assign({}, base, x), T(today));

test('28 December 2022: the expected calendar dates', () => {
  const r = run({ start: '2022-12-28', job: 'other', salary: 'high', exp27: '2027-06-30' });
  assert.deepEqual(r.dates, { start: '2022-12-28', five: '2027-12-28', early5: '2027-11-30', ten: '2032-12-28', early10: '2032-11-30' });
  assert.equal(r.five.route, 'high'); assert.equal(r.five.status, 'likely'); assert.equal(r.five.oneOff, true);
  assert.equal(r.five.latest, '2028-01-25'); assert.equal(r.five.latestWhy, '28days');
});

test('protected permission held on 27 Jan 2027 that runs to 30 June 2028 sets the deadline', () => {
  const r = run({ start: '2022-12-28', job: 'other', salary: 'high', exp27: '2028-06-30' });
  assert.equal(r.five.latest, '2028-06-30'); assert.equal(r.five.latestWhy, 'during27');
});

test('permission renewed after 27 Jan 2027 does not extend the deadline', () => {
  // permission held on 27 Jan ended 30 June 2027, before the 5 years → the 28-day rule applies, even with a later visa to 2030
  const r = run({ start: '2022-12-28', job: 'other', salary: 'high', exp27: '2027-06-30', expNow: '2030-06-30' });
  assert.equal(r.five.latest, '2028-01-25'); assert.equal(r.five.latestWhy, '28days');
});

test('SW 21.3: whole 5 years in Table 3 jobs — no one-off 28-day deadline, just keep the visa valid', () => {
  const r = run({ start: '2022-12-28', job: 'pub', pubAll: 'yes', salary: 'mid', expNow: '2028-09-01' });
  assert.equal(r.five.route, 'pub'); assert.equal(r.five.oneOff, false); assert.equal(r.five.latest, '2028-09-01'); assert.equal(r.five.latestWhy, 'visa');
  const refused = run({ start: '2022-12-28', job: 'pub', pubAll: 'yes', salary: 'mid', refused: 'yes' });
  assert.equal(refused.five.route, 'pub');   // a refusal doesn't bar SW 21.3
  assert.equal(run({ start: '2022-12-28', job: 'pub', pubAll: 'yes', salary: 'lt25' }).five.status, 'no');   // under £25,000
});

test('completing 5 years before 27 Jan 2027: old-rules window, and the permission held on 27 Jan as the new-rules deadline', () => {
  const r = run({ start: '2022-01-20', job: 'other', salary: 'high', exp27: '2027-08-15' });
  assert.deepEqual(r.old, { from: '2027-01-02', to: '2027-01-26' });
  assert.equal(r.five.latest, '2027-08-15'); assert.equal(r.five.latestWhy, 'held27');
  const unsure = run({ start: '2022-01-20', job: 'other', salary: 'high', exp27: 'unsure' });
  assert.ok(unsure.missing.includes('exp27')); assert.equal(unsure.five.status, 'unknown');
});

test('old rules: 5 years by 23 Feb 2027 can still apply by 26 Jan; 24 Feb cannot', () => {
  assert.ok(run({ start: '2022-02-23', job: 'other', salary: 'mid' }).old);
  assert.equal(run({ start: '2022-02-24', job: 'other', salary: 'mid' }).old, undefined);
  assert.equal(run({ start: '2022-02-23', job: 'other', salary: 'mid' }, '2027-01-27').old, undefined);   // too late after 26 Jan
});

test('visa expires before the qualifying period — warned', () => {
  const r = run({ start: '2023-03-10', job: 'other', salary: 'high', expNow: '2027-09-01' });   // 5 years end 10 Mar 2028
  assert.equal(r.five.status, 'likely'); assert.ok(r.warnings.includes('visaBefore'));
  assert.ok(!run({ start: '2023-03-10', job: 'other', salary: 'lt25', expNow: '2027-09-01' }).warnings.includes('visaBefore'));   // 10-year: extensions are normal
  const v = run({ start: '2022-12-28', job: 'other', salary: 'high', exp27: '2027-06-30', expNow: '2028-01-10' });
  assert.equal(v.five.latest, '2028-01-10'); assert.equal(v.five.latestWhy, 'visaFirst');   // visa ends inside the 28 days
});

test('not enough information: no guessing', () => {
  assert.deepEqual(run({ start: 'unsure', job: 'other', salary: 'high' }).missing.slice(0, 1), ['start']);
  assert.equal(run({ start: 'unsure', job: 'other', salary: 'high' }).dates, undefined);
  const s = run({ start: '2022-12-28', job: 'other', salary: 'unsure' }); assert.equal(s.five.status, 'unknown'); assert.ok(s.missing.includes('salary'));
  const c = run({ start: '2022-12-28', job: 'care', appDate: 'unsure', salary: 'mid' }); assert.equal(c.five.status, 'unknown'); assert.ok(c.missing.includes('appDate'));
  const e = run({ start: '2022-12-28', job: 'care', appDate: 'before', salary: 'mid', earn25: 'unsure' }); assert.equal(e.five.status, 'unknown');
  const q = run({ start: '2022-12-28', job: 'other', salary: 'high', refused: 'unsure' }); assert.ok(q.missing.includes('refused'));
});

test('a previous settlement refusal on/after 27 Jan 2027 closes the one-off 5-year route', () => {
  const r = run({ start: '2022-12-28', job: 'other', salary: 'high', refused: 'yes' });
  assert.equal(r.five.route, null); assert.equal(r.barred, 'high'); assert.ok(r.warnings.includes('refusedBarred'));
  const c = run({ start: '2022-12-28', job: 'care', appDate: 'before', salary: 'mid', earn25: 'yes', refused: 'yes' });
  assert.equal(c.barred, 'care');
});

test('care and transitional rows', () => {
  assert.equal(run({ start: '2022-12-28', job: 'care', appDate: 'before', salary: 'mid', earn25: 'yes' }).five.route, 'care');
  assert.equal(run({ start: '2022-12-28', job: 'care', appDate: 'before', salary: 'mid', earn25: 'no' }).five.status, 'no');
  assert.equal(run({ start: '2022-12-28', job: 'care', appDate: 'after', salary: 'mid' }).five.status, 'no');
  assert.equal(run({ start: '2022-12-28', job: 'he', appDate: 'before', salary: 'mid' }).five.route, 'trans');
  assert.equal(run({ start: '2022-12-28', job: 'pub', pubAll: 'no', appDate: 'before', salary: 'mid' }).five.route, 'trans');
  assert.equal(run({ start: '2022-12-28', job: 'care', appDate: 'after', salary: 'high' }).five.route, 'high');
});

test('leap years and month ends', () => {
  const l = run({ start: '2024-02-29', job: 'other', salary: 'high' });
  assert.equal(l.dates.five, '2029-03-01'); assert.equal(l.dates.early5, '2029-02-01'); assert.ok(l.notes.includes('leap'));
  assert.equal(run({ start: '2024-02-29', job: 'other', salary: 'high' }).dates.ten, '2034-03-01');
  assert.equal(run({ start: '2022-03-31', job: 'other', salary: 'high' }).dates.early5, '2027-03-03');   // 28 days before 31 Mar 2027
  assert.equal(run({ start: '2023-01-31', job: 'other', salary: 'high' }).dates.five, '2028-01-31');
  assert.equal(run({ start: '2023-01-31', job: 'other', salary: 'high', exp27: '2027-06-30' }).five.latest, '2028-02-28');   // 28 days after, leap Feb 2028
});

test('partners and other visas are sent to the right guidance', () => {
  assert.equal(L.assess({ visa: 'dep' }).outside, 'dep'); assert.equal(L.assess({ visa: 'other' }).outside, 'other');
});

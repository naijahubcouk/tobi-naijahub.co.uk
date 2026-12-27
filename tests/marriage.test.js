// 💞 My marriage 2027 — private page data: a fresh checklist each day, reflections, answers
'use strict';
process.env.STUDIO_SECRET = process.env.STUDIO_SECRET || 'test-secret-'.padEnd(48, 'x');
const test = require('node:test'), assert = require('node:assert/strict');
const core = require('../netlify/functions/studio-lib/core');
let ST = {}; core.getJson = async k => (k in ST ? JSON.parse(JSON.stringify(ST[k])) : null); core.setJson = async (k, v) => { ST[k] = JSON.parse(JSON.stringify(v)); };
const mr = require('../netlify/functions/studio-lib/marriage');
const who = { email: 'Me@Example.com', isAdmin: true };
test('saves the day’s ticks, reflections and answers; ignores junk', async () => {
  const d = await mr.save(who, { weeks: { '2027-01-04': [false, true], nope: [true] }, days: { '2027-01-03': [true, false, true], bad: [true], '2027-01-04': [false] }, months: { '2027-01': 'He loves breakfast in bed', x: 'no' }, answers: { q1: { his: 'When you listen', mine: 'Hugs' }, q9: { his: 'x' } }, notes: 'Date night ideas' });
  assert.deepEqual(d.days, { '2027-01-03': [true, false, true, false] }, 'empty days dropped, 4 daily habits each');
  assert.deepEqual(d.weeks, { '2027-01-04': [false, true, false, false] }, '4 weekly habits, kept by Monday');
  assert.deepEqual(d.months, { '2027-01': 'He loves breakfast in bed' });
  assert.equal(d.answers.q1.his, 'When you listen'); assert.ok(!d.answers.q9); assert.equal(Object.keys(d.answers).length, 5);
  const again = await mr.load({ email: 'me@example.com' }); assert.equal(again.notes, 'Date night ideas'); assert.match(again.today, /^\d{4}-\d{2}-\d{2}$/);
});

test('🙏🏾 faith page keeps the children / family prayer ticks per day; every day of the month has its own prayers', () => {
  const fa = require('../netlify/functions/studio-lib/faith');
  const d = fa._t.clean({ fam: { '2027-01-06': { c: true, f: false }, '2027-01-07': { c: false, f: false }, bad: { c: true } } });
  assert.deepEqual(d.fam, { '2027-01-06': { c: true, f: false } });
  const src = require('fs').readFileSync(__dirname + '/../hq-prayers.js', 'utf8'), win = {}; new Function('window', src)(win);
  ['husband', 'children', 'family'].forEach(k => { assert.equal(win.HQPrayers.count(k), 31); assert.notEqual(win.HQPrayers.pick(k, '2027-01-01'), win.HQPrayers.pick(k, '2027-01-02')); });
});

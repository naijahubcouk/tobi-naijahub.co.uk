// ✅ My HQ routine — only tick ids kept, by day / Monday / month
'use strict';
process.env.STUDIO_SECRET = process.env.STUDIO_SECRET || 'test-secret-'.padEnd(48, 'x');
const test = require('node:test'), assert = require('node:assert/strict');
const core = require('../netlify/functions/studio-lib/core');
let ST = {}; core.getJson = async k => (k in ST ? JSON.parse(JSON.stringify(ST[k])) : null); core.setJson = async (k, v) => { ST[k] = JSON.parse(JSON.stringify(v)); };
const rt = require('../netlify/functions/studio-lib/routine');
test('keeps ticks per day, week and month; drops junk', async () => {
  const d = await rt.save({ email: 'Me@x.com' }, { days: { '2027-01-06': ['m1', 'm1', 'BAD ID', 'd2'], '2027-01-05': [] }, weeks: { '2027-01-04': ['w1'] }, months: { '2027-01': ['n1'], '2027': ['n2'] } });
  assert.deepEqual(d.days, { '2027-01-06': ['m1', 'd2'] }); assert.deepEqual(d.weeks, { '2027-01-04': ['w1'] }); assert.deepEqual(d.months, { '2027-01': ['n1'] });
  assert.deepEqual((await rt.load({ email: 'me@x.com' })).days, d.days);
});

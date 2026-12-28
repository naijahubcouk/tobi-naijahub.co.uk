// 👋 Business Club welcome series (Dec 2026): new messages, sent by email too, switched on — without re-sending to existing members
'use strict';
process.env.STUDIO_SECRET = process.env.STUDIO_SECRET || 'test-secret-'.padEnd(48, 'x');
const test = require('node:test'), assert = require('node:assert/strict');
const core = require('../netlify/functions/studio-lib/core');
let ST = {}; const cl = v => (v == null ? null : JSON.parse(JSON.stringify(v)));
core.getJson = async k => cl(ST[k]); core.setJson = async (k, v) => { ST[k] = cl(v); }; core.cas = async (k, fn) => { const r = fn(cl(ST[k])); if (r !== undefined) ST[k] = cl(r); return ST[k]; };
const welcome = require('../netlify/functions/studio-lib/welcome');

test('a switched-off series gets the new messages, email on, and starts counting new members from now', async () => {
  ST = { 'msg/welcome': { on: false, since: '2026-01-01T00:00:00.000Z', email: false, steps: [{ id: 'w1', days: 0, on: true, text: 'old', email: false }, { id: 'xabc', days: 30, on: true, text: 'my extra one', email: true }] } };
  const c = await welcome.get('club');
  assert.equal(c.on, true); assert.equal(c.email, true); assert.ok(c.since > '2026-12-01', 'since = now, so older members aren’t sent the series');
  assert.deepEqual(c.steps.map(s => [s.id, s.days]), [['w1', 0], ['w2', 2], ['w3', 4], ['w4', 7], ['w5', 14], ['xabc', 30]]);
  assert.ok(c.steps.every(s => s.email), 'every message goes by email');
  assert.match(c.steps[0].text, /Link your Auntie Tobi listing/); assert.match(c.steps[0].subject, /\{business\}/);
  assert.equal(c.steps[5].text, 'my extra one', 'extra messages kept');
});
test('runs once: later edits in HQ are kept; a series that was already on keeps its start date', async () => {
  ST = { 'msg/welcome': { on: true, since: '2026-06-01T00:00:00.000Z', steps: [] } };
  let c = await welcome.get('club'); assert.equal(c.since, '2026-06-01T00:00:00.000Z');
  await welcome.save({ steps: [{ id: 'w2', days: 3, text: 'Edited by Seun', on: true }] }, 'club');
  c = await welcome.get('club'); assert.equal(c.steps.find(s => s.id === 'w2').text, 'Edited by Seun');
  assert.equal((await welcome.get('free')).steps[0].id, 'f1', 'other series untouched');
});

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

test('message 3 gets its Verify and Marketplace links (unless it was edited), filled in with the Business Studio address', async () => {
  ST = { 'msg/welcome': { v: 'msgs-2612', on: true, since: '2026-12-28T00:00:00.000Z', steps: [{ id: 'w3', days: 4, on: true, email: true, text: 'Two quick wins that help customers trust and find you:\n\nold words' }] } };
  let c = await welcome.get('club'); const w3 = c.steps.find(s => s.id === 'w3');
  assert.match(w3.text, /\{studio\}#verify/); assert.match(w3.text, /app\/website/); assert.doesNotMatch(w3.text, /I’ll let you know/);
  const pv = welcome.welcomeEmailPreview(w3, 'Saami');
  assert.match(pv.html, /href="https:\/\/[^"]+\/studio#verify"/); assert.match(pv.html, /#marketplace"/);
  ST = { 'msg/welcome': { v: 'msgs-2612', on: true, since: 'x', steps: [{ id: 'w3', days: 4, on: true, text: 'My own words' }] } };
  c = await welcome.get('club'); assert.equal(c.steps[0].text, 'My own words', 'an edited message is left alone');
});

test('message 2 says when each benefit happens — swapped in only if it was never edited', async () => {
  const W = require('../netlify/functions/studio-lib/welcome');
  const OLD = 'Here’s how I’ll help people find {business} this year 📣\n\n⭐ Featured Business on the Auntie Tobi app and website\n📣 3 Spotlights or collabs on Instagram + the Blog\n🚀 A place in one paid Instagram group advert\n📲 Story reposts and 🖼️ Post/Reel reposts through the year\n\nTip: tag @auntietobi_uk when you post, so I can see your content and share it 💚';
  await W.get('club'); const key = 'msg/welcome';
  ST[key] = Object.assign({}, ST[key], { v4: undefined, steps: W.DEFAULT_STEPS.map(s => (s.id === 'w2' ? Object.assign({}, s, { text: OLD }) : Object.assign({}, s))) });
  let c = await W.get('club'); let w2 = c.steps.find(s => s.id === 'w2');
  assert.match(w2.text, /website — set up within 3 days/); assert.match(w2.text, /spread across your membership year, the first within a month/); assert.match(w2.text, /group advert — delivered within a month/); assert.match(w2.text, /through the year, when your content fits/);
  ST[key] = Object.assign({}, ST[key], { v4: undefined, steps: ST[key].steps.map(s => (s.id === 'w2' ? Object.assign({}, s, { text: 'My own words' }) : s)) });
  c = await W.get('club'); w2 = c.steps.find(s => s.id === 'w2'); assert.equal(w2.text, 'My own words', 'her edits are kept');
});

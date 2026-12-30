// 🗓️ Weekly posting planner: 21 posts to the pillar mix, 6 ideas per slot, pick → Board at the slot's time, ✅ posted
'use strict';
process.env.STUDIO_SECRET = process.env.STUDIO_SECRET || 'test-secret-'.padEnd(48, 'x');
const test = require('node:test'), assert = require('node:assert/strict');
const core = require('../netlify/functions/studio-lib/core');
let ST = {}; const cl = v => (v == null ? null : JSON.parse(JSON.stringify(v)));
core.getJson = async k => cl(ST[k]); core.setJson = async (k, v) => { ST[k] = cl(v); }; core.cas = async (k, fn) => { const r = fn(cl(ST[k])); if (r !== undefined) ST[k] = cl(r); return ST[k]; };
core.getSettings = async () => ({}); core.alert = async () => {};
const H = require('../netlify/functions/studio-lib/hq'); const CARDS = {};
H.list = async () => Object.values(CARDS); H.load = async () => ({ items: {} });
H.save = async (raw) => { const id = raw.id || 'c' + (Object.keys(CARDS).length + 1); CARDS[id] = Object.assign(CARDS[id] || {}, raw, { id }); return CARDS[id]; };
require('../netlify/functions/studio-lib/bizdir').all = async () => []; require('../netlify/functions/studio-lib/sunday').options = async () => ({ posts: [], events: [], bizes: [], prods: [] });
require('../netlify/functions/studio-lib/apppub').list = async () => [];
const gen = require('../netlify/functions/studio-lib/generate'); const ASKED = []; gen.addGlobal = async () => {};
gen.callModel = async (msgs) => { const u = msgs[msgs.length - 1].content; ASKED.push(u); const ser = [...u.matchAll(/^\d+\. (.+?)(?: — .*)?$/gm)].map(m => m[1]);
  return { text: JSON.stringify({ ideas: ser.map((s, i) => ({ series: s, title: 'Idea ' + Math.random().toString(36).slice(2, 9) + ' ' + Math.random().toString(36).slice(2, 9), format: 'carousel', pillar: 'connect', hook: 'Hook ' + Math.random().toString(36).slice(2, 12), caption: 'c', why: 'w' })) }), inTok: 1, outTok: 1, costUsd: 0 }; };
const pn = require('../netlify/functions/studio-lib/planner'), ideas = require('../netlify/functions/studio-lib/ideas');

test('the plan: 21 posts, 3 a day, Inform 5 · Help 6 · Show 4 · Entertain 3 · Connect 3, series that are on that day', async () => {
  const g = await pn.get(); assert.equal(g.total, 21);
  assert.deepEqual(g.plan, { inform: 5, help: 6, show: 4, entertain: 3, connect: 3 });
  pn.DAYS.forEach(d => { assert.equal(g.days[d].slots.length, 3); });
  const ic = await ideas.cfg(); let named = 0; pn.DAYS.forEach(d => g.days[d].slots.forEach(s => { if (s.series) { named++; assert.ok(ic.days[d].series.includes(s.series), d + ': ' + s.series); } })); assert.ok(named >= 12, 'most slots have a series from that day');
  assert.deepEqual(pn.DAYS.map(d => g.days[d].slots.map(s => s.time).join(' ')), Array(7).fill('08:00 13:00 19:00'));
});

test('a slot: ✨ 6 ideas (its series, pillar and words) → pick one → Board card at that day and time → ✅ posted', async () => {
  ST['hq/ideas/pool'] = { restored: true, days: {} }; ASKED.length = 0;
  const mon = ideas.monday(), r = await pn.ask(mon, 'wed', 1, 'me');
  assert.equal(r.fresh.length, 6); const list = r.week.days.wed.filter(i => r.fresh.includes(i.id));
  assert.ok(list.every(i => /Help Me Find It/.test(i.series) && i.pillar === 'help'), 'its series and pillar ' + JSON.stringify(list.map(i => [i.series, i.pillar])));
  assert.ok(ASKED.every(u => /Every idea must be a 🛠️ Help/.test(u)));
  let g = await pn.pick(mon, 'wed', 1, list[0].id, 'me');
  const s = g.days.wed.slots[1]; assert.equal(s.pick.title, list[0].title); assert.equal(g.filled, 1);
  const card = CARDS[s.pick.cardId]; assert.equal(card.planTime, '13:00'); assert.equal(card.planDate, pn.dateOf('wed')); assert.equal(card.pillar, 'help'); assert.equal(card.status, 'scheduled');
  g = await pn.tick('wed', 1, true, 'me'); assert.equal(g.posted, 1); assert.equal(CARDS[s.pick.cardId].status, 'posted');
  g = await pn.clear('wed', 1); assert.equal(g.days.wed.slots[1].pick, null); assert.ok(CARDS[s.pick.cardId], 'the Board card stays');
});

test('change a slot, add and remove one, and go back to the 21-post plan', async () => {
  let g = await pn.setSlot('mon', 0, { time: '07:30', pillar: 'show', what: 'Business of the morning' });
  assert.equal(g.days.mon.slots[0].time, '07:30'); assert.equal(g.days.mon.slots[0].pillar, 'show'); assert.equal(g.plan.show, 5); assert.ok(g.custom);
  g = await pn.setSlot('mon', 0, { add: true, time: '21:00', pillar: 'entertain', what: 'Late laugh' }); assert.equal(g.days.mon.slots.length, 4); assert.equal(g.days.mon.slots[3].time, '21:00'); assert.equal(g.total, 22);
  g = await pn.setSlot('mon', 3, { remove: true }); assert.equal(g.days.mon.slots.length, 3);
  g = await pn.setSlot('mon', 0, { time: '25:99', pillar: 'nope' }); assert.equal(g.days.mon.slots[0].time, '07:30', 'bad time ignored'); assert.equal(g.days.mon.slots[0].pillar, 'show');
  g = await pn.reset(); assert.equal(g.total, 21); assert.ok(!g.custom); assert.equal(g.days.mon.slots[0].pillar, 'inform');
});

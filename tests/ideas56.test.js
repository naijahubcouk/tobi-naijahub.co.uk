// ✨ Weekly ideas: the 56-series bank by day (+ daily motivation), series on/off, the 6am run
'use strict';
process.env.STUDIO_SECRET = process.env.STUDIO_SECRET || 'test-secret-'.padEnd(48, 'x');
const test = require('node:test'), assert = require('node:assert/strict');
const core = require('../netlify/functions/studio-lib/core');
let ST = {}; const cl = v => (v == null ? null : JSON.parse(JSON.stringify(v)));
core.getJson = async k => cl(ST[k]); core.setJson = async (k, v) => { ST[k] = cl(v); }; core.cas = async (k, fn) => { const r = fn(cl(ST[k])); if (r !== undefined) ST[k] = cl(r); return ST[k]; };
core.getSettings = async () => ({}); const ALERTS = []; core.alert = async (k, m) => { ALERTS.push(m); };
require('../netlify/functions/studio-lib/hq').list = async () => []; require('../netlify/functions/studio-lib/hq').load = async () => ({ items: {} });
require('../netlify/functions/studio-lib/bizdir').all = async () => []; require('../netlify/functions/studio-lib/sunday').options = async () => ({ posts: [], events: [], bizes: [], prods: [] }); core.nowIso = () => new Date(Date.now()).toISOString();
require('../netlify/functions/studio-lib/apppub').list = async () => [];
const gen = require('../netlify/functions/studio-lib/generate'); const ASKED = [];
gen.addGlobal = async () => {};
gen.callModel = async (msgs) => { const u = msgs[1].content; ASKED.push(u); const ser = [...u.matchAll(/^\d+\. (.+?)(?: — .*)?$/gm)].map(m => m[1]);
  return { text: JSON.stringify({ ideas: ser.map((s, i) => ({ series: s, title: 'Idea ' + i + ' ' + s.slice(2, 30) + ' ' + Math.random().toString(36).slice(2, 8), format: 'carousel', pillar: 'help', hook: 'Hook ' + Math.random().toString(36).slice(2, 10) + ' for ' + s, caption: 'Caption?', slides: 'a\nb' })) }), costUsd: 0.002 }; };
const ideas = require('../netlify/functions/studio-lib/ideas');
ST['hq/ideas/cfg'] = { swapTS1: true, promo1: true, days: { mon: { theme: 'Opportunities & New Week', series: ['old'] }, tue: { theme: 'Family & Everyday Life', series: ['old'] }, wed: { theme: 'UK Life & Community Help', series: [] }, thu: { theme: 'Money & Marketplace', series: [] }, fri: { theme: 'Weekend', series: [] }, sat: { theme: 'Opportunities & Community Discovery', series: [] }, sun: { theme: 'Week Update, Kindness, Categories & Reflection', series: [] } } };

test('all 56 series are placed once, on the day whose theme fits (Tue/Sat swap respected), plus a daily motivation slot', async () => {
  const c = await ideas.cfg();
  const all = [].concat(...Object.values(c.days).map(d => d.series));
  assert.equal(all.filter(x => x === ideas.DAILY[0]).length, 7, 'motivation every day');
  const rest = all.filter(x => x !== ideas.DAILY[0]);
  assert.equal(rest.length, 56); assert.equal(new Set(rest).size, 56);
  assert.ok(c.days.tue.series.includes('💬 Parents, Let’s Talk'), 'family series on the Family day (Tuesday)');
  assert.ok(c.days.sat.series.includes('📌 Save This UK Guide'), 'discovery series on Saturday');
  assert.ok(c.days.mon.series.includes('💚 Monday Motivation')); assert.ok(c.days.sun.series.includes('💬 Auntie Tobi Says'));
  assert.equal(c.auto, true); assert.deepEqual(c.off, []); assert.equal(c.perDay, 0);
  assert.ok(ST['hq/ideas/cfg-before-56'], 'old themes backed up');
  assert.match(c.about['🍲 Naija Food Finds'], /Nigerian meals/);
});

test('switched-off series are never written; all off → a clear message', async () => {
  await ideas.setSwitch('series', '💬 Parents, Let’s Talk', false, 'me');
  const mon = ideas.monday(); let r, part = 0; ASKED.length = 0;
  do { r = await ideas.makeDay(mon, 'tue', 'me', part++); } while (!r.done);
  const names = r.days.tue.map(i => i.series);
  assert.ok(!names.includes('💬 Parents, Let’s Talk')); assert.equal(names.length, 7, '7 on (8 minus the one switched off)');
  assert.ok(ASKED.some(u => /Family Finds — Family-friendly/.test(u)), 'each series is sent with what it is for');
  await ideas.setSwitch('all', '', false, 'me');
  await assert.rejects(ideas.makeDay(mon, 'tue', 'me', 0), e => e.code === 'no_series');
  await ideas.setSwitch('all', '', true, 'me');
});

test('6am: off → nothing; on → starts once a day; the background job writes the day and alerts HQ', async () => {
  const realNow = Date.now, FETCH = []; global.fetch = async (u, o) => { FETCH.push(JSON.parse(o.body)); return { ok: true }; };
  try {
    Date.now = () => Date.parse('2027-01-05T05:30:00Z');   // 5:30am UK
    assert.equal(await ideas.autoTick(), null, 'not before 6am');
    Date.now = () => Date.parse('2027-01-05T06:02:00Z');
    await ideas.setSwitch('auto', '', false, 'me'); assert.equal(await ideas.autoTick(), null, 'switched off');
    await ideas.setSwitch('auto', '', true, 'me');
    assert.deepEqual(await ideas.autoTick(), { started: '2027-01-05' }); assert.equal(FETCH.length, 1);
    assert.equal(await ideas.autoTick(), null, 'already running');
    const r = await ideas.autoRun(FETCH[0].t);
    assert.equal(r.ideas, 8, 'Tuesday: one idea per series');
    const st = await ideas.autoState(); assert.equal(st.status, 'done'); assert.ok(st.cost > 0);
    assert.ok(ALERTS.some(m => /ideas are ready/.test(m)));
    assert.equal(await ideas.autoTick(), null, 'once a day'); assert.equal(await ideas.autoRun('f'.repeat(32)), null, 'needs the job secret');
  } finally { Date.now = realNow; }
});

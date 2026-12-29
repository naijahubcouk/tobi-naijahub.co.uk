// ✨ Weekly ideas: the 56-series bank by day (+ daily motivation), series on/off, 6 ideas at a time on request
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
  return { text: JSON.stringify({ ideas: ser.map((s, i) => ({ series: s, title: 'Idea ' + i + ' ' + Math.random().toString(36).slice(2, 8) + ' ' + Math.random().toString(36).slice(2, 8), format: 'carousel', pillar: 'help', hook: 'Hook ' + Math.random().toString(36).slice(2, 10) + ' ' + Math.random().toString(36).slice(2, 10), caption: 'Caption?', slides: 'a\nb' })) }), costUsd: 0.002 }; };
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

test('nothing is written by itself any more — even at 6am with the old switch on', async () => {
  const realNow = Date.now, FETCH = []; global.fetch = async (u, o) => { FETCH.push(o); return { ok: true }; };
  try { Date.now = () => Date.parse('2027-01-05T06:02:00Z'); await ideas.setSwitch('auto', '', true, 'me'); assert.equal(await ideas.autoTick(), null); assert.equal(FETCH.length, 0); }
  finally { Date.now = realNow; }
});

test('✨ 6 at a time on request: a mix of the day’s series, or one series, with a steer; 6 more adds, never clears', async () => {
  const mon = ideas.monday(); ST['hq/ideas/pool'] = { restored: true, days: {} }; ASKED.length = 0;
  let r = await ideas.more(mon, 'tue', 'me', {});
  assert.equal(r.added, 6); assert.equal(r.days.tue.length, 6);
  assert.equal(new Set(r.days.tue.map(i => i.series)).size, 6, 'spread across 6 different series');
  assert.equal(ASKED.length, 2, 'two quick writes of 3');
  r = await ideas.more(mon, 'tue', 'me', { series: '💬 Parents, Let’s Talk', steer: 'Christmas holidays' });
  assert.equal(r.days.tue.length, 12, '6 more added, the first 6 kept');
  const last = r.days.tue.slice(6); assert.ok(last.every(i => i.series === '💬 Parents, Let’s Talk')); assert.ok(last.every(i => i.steer === 'Christmas holidays'));
  assert.ok(ASKED.slice(2).every(u => /HER STEER FOR THESE IDEAS[^\n]*Christmas holidays/.test(u)));
  await assert.rejects(ideas.more(mon, 'tue', 'me', { series: 'not a series' }), e => e.code === 'invalid');
  await ideas.setSwitch('all', '', false, 'me');
  await assert.rejects(ideas.more(mon, 'tue', 'me', {}), e => e.code === 'no_series');
  r = await ideas.more(mon, 'tue', 'me', { series: ideas.DAILY[0] }); assert.equal(r.days.tue.length, 18, 'one series can still be asked for');
  await ideas.setSwitch('all', '', true, 'me');
});

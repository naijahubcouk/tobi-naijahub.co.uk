// 🎯 Daily posting goal: counts live events / news / blogs per UK day, highlights missed days, alerts once at 6pm.
'use strict';
process.env.STUDIO_SECRET = process.env.STUDIO_SECRET || 'test-secret-'.padEnd(48, 'x');
const test = require('node:test'), assert = require('node:assert/strict');
const core = require('../netlify/functions/studio-lib/core');
let ST = {}; const cl = v => (v == null ? null : JSON.parse(JSON.stringify(v)));
core.getJson = async k => cl(ST[k]); core.setJson = async (k, v) => { ST[k] = cl(v); }; core.cas = async (k, fn) => { ST[k] = cl(fn(cl(ST[k]))); return ST[k]; };
const ALERTS = []; core.alert = async (k, m) => { ALERTS.push(m); };
let POSTS = []; require('../netlify/functions/studio-lib/apppub').list = async () => POSTS;
ST['hq/content'] = { items: { k1: { id: 'k1', title: 'Jollof reel', status: 'posted', postedAt: '2026-12-25T18:00:00Z' }, k2: { id: 'k2', title: 'Old', status: 'posted', postedAt: '2026-12-24T18:00:00Z', deletedAt: '2026-12-25' }, k3: { id: 'k3', title: 'Not yet', status: 'scheduled', planDate: '2026-12-26' } } };
const pg = require('../netlify/functions/studio-lib/postgoal');
const NOW = Date.parse('2026-12-26T19:00:00Z');   // Sat 26 Dec, 7pm UK
const P = (kind, category, at, status) => ({ id: Math.random().toString(36).slice(2), kind, category, title: kind + ' ' + at, publishedAt: at, status: status || 'live' });

test('counts what went live each UK day; news = News + Deadlines; drafts and app updates don’t count', async () => {
  POSTS = [P('event', '', '2026-12-26T09:00:00Z'), P('article', 'News', '2026-12-26T10:00:00Z'), P('article', 'Important Deadlines', '2026-12-26T11:00:00Z'),
    P('article', 'Housing', '2026-12-26T12:00:00Z', 'hidden'), P('update', '', '2026-12-26T12:00:00Z'),
    P('event', '', '2026-12-25T08:00:00Z'), P('article', 'News', '2026-12-25T08:00:00Z'), P('article', 'Housing', '2026-12-25T23:30:00Z'),   // 23:30 UTC = still 25 Dec in the UK (winter)
    P('event', '', '2026-12-24T08:00:00Z'), P('article', 'News', '2026-12-24T08:00:00Z'), P('article', 'Food', '2026-12-24T09:00:00Z'), P('article', 'Money', '2026-12-23T09:00:00Z')];
  const s = await pg.stats(14, NOW), d = Object.fromEntries(s.days.map(x => [x.date, x]));
  assert.equal(s.days.length, 14); assert.equal(s.today, '2026-12-26');
  assert.deepEqual(d['2026-12-26'].counts, { event: 1, news: 2, blog: 0, insta: 0 }); assert.deepEqual(d['2026-12-26'].missing, ['blog', 'insta']);
  assert.equal(d['2026-12-25'].counts.insta, 1, 'Board card marked Posted counts as an Instagram post'); assert.equal(d['2026-12-24'].counts.insta, 0, 'deleted cards don’t count');
  assert.equal(d['2026-12-25'].met, true); assert.equal(d['2026-12-24'].met, false);
  assert.deepEqual(d['2026-12-23'].missing, ['event', 'news', 'insta']);
  assert.equal(s.streak, 1, 'today isn’t over yet, so it doesn’t break the streak');
});
test('6pm alert says what’s missing — once a day, never before 6pm', async () => {
  const real = Date.now;
  try {
    Date.now = () => Date.parse('2026-12-26T15:00:00Z'); assert.equal(await pg.tick(), null, 'not before 6pm');
    Date.now = () => NOW; const r = await pg.tick();
    assert.deepEqual(r, { left: '1 blog, 1 Instagram post' }); assert.match(ALERTS[0], /Still to post today: 1 blog, 1 Instagram post/);
    assert.equal(await pg.tick(), null, 'only once a day'); assert.equal(ALERTS.length, 1);
  } finally { Date.now = real; }
});
test('goal can be changed (0 = don’t track that kind)', async () => {
  const s = await pg.setGoals({ event: 1, news: 1, blog: 0, insta: 1 });
  assert.deepEqual(s.goals, { event: 1, news: 1, blog: 0, insta: 1 });
  const t = s.days[s.days.length - 1]; assert.ok(!t.missing.includes('blog'));
});

test('🎠 Carousel Studio carousels marked ✅ Posted count as Instagram posts — once, even if their Board card is posted too', async () => {
  POSTS = [];
  ST['hq/tplcars'] = { items: {
    t1: { id: 't1', title: 'Rent tips', status: 'posted', postedAt: '2026-12-26T10:00:00Z', slides: [{}] },
    t2: { id: 't2', title: 'Draft one', status: 'draft', postedAt: '', slides: [{}] },
    t3: { id: 't3', title: 'Also on the Board', status: 'posted', postedAt: '2026-12-25T12:00:00Z', slides: [{}] } } };
  ST['hq/pub/src/tcar-t3'] = { cardId: 'k1' };   // k1 (Board card) is posted on 25 Dec already
  const s = await pg.stats(14, NOW), d = Object.fromEntries(s.days.map(x => [x.date, x]));
  assert.equal(d['2026-12-26'].counts.insta, 1, 'the posted carousel counts today');
  assert.equal(d['2026-12-25'].counts.insta, 1, 'not counted twice with its own posted Board card');
  delete ST['hq/tplcars']; delete ST['hq/pub/src/tcar-t3'];
});

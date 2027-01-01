'use strict';
// 📅 dated SEO Blog topics: written on their day, ahead of the rest, never before; her January list is added once
const test = require('node:test'), assert = require('node:assert/strict');
const core = require('../netlify/functions/studio-lib/core');
const store = {};
core.getJson = async k => (k in store ? JSON.parse(JSON.stringify(store[k])) : null);
core.setJson = async (k, v) => { store[k] = v; };
core.cas = async (k, fn) => { const v = fn(store[k] ? JSON.parse(JSON.stringify(store[k])) : null); if (v !== undefined) store[k] = v; return v; };
const sb = require('../netlify/functions/studio-lib/seoblog');

test('January list: 8 topics, dated, exact titles, the ILR one that was already an idea gets its date', async () => {
  store['hq/seo/topics'] = { items: [
    { id: 't1', phrase: 'how to renew a nigerian passport in the uk', title: '', status: 'queued', cat: 'Immigration' },
    { id: 't2', phrase: 'when can i apply for ilr uk 5 years', title: 'Old ILR title', status: 'idea', cat: 'Immigration' },
  ] };
  const r = await sb.jan27Once();
  assert.deepEqual(r, { added: 7, dated: 1 });
  const items = store['hq/seo/topics'].items;
  const ilr = items.find(t => t.id === 't2');
  assert.equal(ilr.due, '2027-01-02'); assert.equal(ilr.status, 'queued'); assert.match(ilr.title, /^When Can You Apply for ILR\?/); assert.equal(ilr.exact, true);
  assert.equal(items.filter(t => t.due).length, 8);
  assert.equal(await sb.jan27Once(), null);
});

test('the writer picks a dated topic on (or after) its day first, and never one before its day', async () => {
  assert.equal((await sb.nextQueued('2027-01-01')).title.slice(0, 25), 'January UK Life Admin Res');
  // on 2 Jan with 1 Jan already written: the ILR one
  store['hq/seo/topics'].items.find(t => t.due === '2027-01-01').status = 'published';
  assert.match((await sb.nextQueued('2027-01-02')).title, /ILR/);
  // 5 Jan: nothing dated is due (3 Jan done) → the ordinary queue
  store['hq/seo/topics'].items.forEach(t => { if (t.due && t.due <= '2027-01-03') t.status = 'published'; });
  assert.equal((await sb.nextQueued('2027-01-05')).id, 't1');
  // missed day: 10 Jan's topic on 11 Jan still goes first
  assert.match((await sb.nextQueued('2027-01-11')).title, /Bank Account/);
});

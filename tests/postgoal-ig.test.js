'use strict';
// 📸 Today: "✓ I sent it" for Instagram counts towards the daily goal; ↺ Untick takes one of her own ticks away
const test = require('node:test'), assert = require('node:assert/strict');
const core = require('../netlify/functions/studio-lib/core');
const store = {};
core.getJson = async k => (k in store ? JSON.parse(JSON.stringify(store[k])) : null);
core.setJson = async (k, v) => { store[k] = v; };
core.cas = async (k, fn) => { const v = fn(store[k] ? JSON.parse(JSON.stringify(store[k])) : null); if (v !== undefined) store[k] = v; return v; };
require('../netlify/functions/studio-lib/apppub').list = async () => [];
require('../netlify/functions/studio-lib/hq').load = async () => ({ items: {} });
require('../netlify/functions/studio-lib/tplcarousel').list = async () => [];
require('../netlify/functions/studio-lib/bizdir').all = async () => [];
const pg = require('../netlify/functions/studio-lib/postgoal');

test('ticking Instagram by hand counts for today, and unticking removes it', async () => {
  const now = Date.parse('2027-01-01T12:00:00Z');
  let s = await pg.setIg('2027-01-01', true, now);
  const today = x => (x.days || []).find(d => d.date === '2027-01-01') || x.today || x;
  const t = today(s);
  assert.equal(t.counts.insta, 1); assert.ok(t.items.insta[0].hand);
  s = await pg.setIg('2027-01-01', false, now);
  assert.equal(today(s).counts.insta, 0);
  s = await pg.setIg('2027-01-01', false, now);   // never below zero
  assert.equal(today(s).counts.insta, 0);
});

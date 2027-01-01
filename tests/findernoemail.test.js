'use strict';
// 🧹 Business Finder: businesses without an email leave "To review" (to Skipped, not "never add"); once by itself, then by button
const test = require('node:test'), assert = require('node:assert/strict');
const core = require('../netlify/functions/studio-lib/core');
const store = {};
core.getJson = async k => (k in store ? JSON.parse(JSON.stringify(store[k])) : null);
core.setJson = async (k, v) => { store[k] = v; };
core.cas = async (k, fn) => { const v = fn(store[k] ? JSON.parse(JSON.stringify(store[k])) : null); if (v !== undefined) store[k] = v; return v; };
const finder = require('../netlify/functions/studio-lib/finder');

test('only waiting businesses without a real email are moved to Skipped', async () => {
  store['finder/state'] = { items: [
    { id: 'a', name: 'Has Email', status: 'new', email: 'hello@jollof.co.uk' },
    { id: 'b', name: 'No Email', status: 'new', email: '', siteText: 'x' },
    { id: 'c', name: 'Broken Email', status: 'new', email: 'not an email' },
    { id: 'd', name: 'Approved No Email', status: 'approved', email: '' },
  ], queue: [] };
  assert.deepEqual(await finder.skipNoEmailOnce(), { skipped: 2 });
  const by = Object.fromEntries(store['finder/state'].items.map(x => [x.id, x]));
  assert.equal(by.a.status, 'new'); assert.equal(by.b.status, 'skipped'); assert.equal(by.c.status, 'skipped'); assert.equal(by.d.status, 'approved');
  assert.equal(by.b.skipWhy, 'no email'); assert.equal(by.b.siteText, undefined);
  assert.equal(store['finder/dnl'], undefined);   // not "never add"
  assert.equal(await finder.skipNoEmailOnce(), null);
  store['finder/state'].items.push({ id: 'e', name: 'New No Email', status: 'new' });
  assert.equal(await finder.skipNoEmail(), 1);   // the button
});

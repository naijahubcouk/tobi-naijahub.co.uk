'use strict';
// ➕ Marketplace categories added in HQ
const test = require('node:test'), assert = require('node:assert/strict');
const core = require('../netlify/functions/studio-lib/core');
const store = {};
core.getJson = async k => (k in store ? JSON.parse(JSON.stringify(store[k])) : null);
core.setJson = async (k, v) => { store[k] = v; };
core.cas = async (k, fn) => { const v = fn(store[k] ? JSON.parse(JSON.stringify(store[k])) : null); if (v !== undefined) store[k] = v; return v; };
const market = require('../netlify/functions/studio-lib/market');

test('a new category is added once, in Title Case, and is accepted on listings', async () => {
  let c = await market.addCat('  kids  toys ', '🧸');
  assert.deepEqual(c.filter(x => x.custom), [{ name: 'Kids Toys', emoji: '🧸', custom: true }]);
  c = await market.addCat('KIDS TOYS', '');          // same name again → no copy
  assert.equal(c.filter(x => x.custom).length, 1);
  c = await market.addCat('fashion', '');            // already a built-in category
  assert.equal(c.filter(x => x.name.toLowerCase() === 'fashion').length, 1);
  await assert.rejects(market.addCat('<b>', ''), /short name/);
  await market.loadCats();
  const L = { business: 'Adire Lagos', name: 'Kids set', desc: 'A lovely kids set for parties.', wa: '447700900123', imgs: ['i1'] };
  assert.equal(market.clean(Object.assign({ category: 'Kids Toys' }, L), { allowNoImg: true }).category, 'Kids Toys');
  assert.throws(() => market.clean(Object.assign({ category: 'Made Up' }, L), { allowNoImg: true }), /choose a category/);
});

test('an emoji that is not an emoji gets the default bag', async () => {
  const c = await market.addCat('Books', 'xx');
  assert.equal(c.find(x => x.name === 'Books').emoji, '🛍️');
});

test('a listing keeps its location', async () => {
  const L = { business: 'Adire Lagos', name: 'Kids set', desc: 'A lovely kids set for parties.', wa: '447700900123', imgs: ['i1'], category: 'Fashion' };
  assert.equal(market.clean(Object.assign({ loc: '  Leeds ' }, L), { allowNoImg: true }).loc, 'Leeds');
  assert.equal(market.clean(L, { allowNoImg: true }).loc, '');
});

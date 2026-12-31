// 🔗 Marketplace: add a product from its shop link — the page's own product details only
'use strict';
process.env.STUDIO_SECRET = process.env.STUDIO_SECRET || 'test-secret-'.padEnd(48, 'x');
const test = require('node:test'), assert = require('node:assert/strict');
const core = require('../netlify/functions/studio-lib/core');
core.getJson = async () => null; core.setJson = async () => {}; core.cas = async () => {}; core.rateLimit = async () => {}; core.getSettings = async () => ({}); core.siteBase = () => 'https://auntietobi.co.uk';
const gen = require('../netlify/functions/studio-lib/generate'); gen.addGlobal = async () => {};
gen.callModel = async () => ({ text: JSON.stringify({ name: 'Ankara 2-Piece Set', category: 'Fashion', desc: 'A bold Ankara two-piece in sizes 8–18.', business: 'Adire Lagos' }) });
require('../netlify/functions/studio-lib/bizdir').all = async () => [{ slug: 'adire-lagos', name: 'Adire Lagos Ltd', website: 'https://www.adirelagos.co.uk', wa: '447700900123' }];
const ml = require('../netlify/functions/studio-lib/marketlink');
const SHOP = `<html><head><title>Ankara Set – Adire Lagos</title><meta property="og:site_name" content="Adire Lagos"><meta property="og:image" content="https://cdn.shop/a.jpg">
<script type="application/ld+json">{"@context":"https://schema.org","@type":"Product","name":"ANKARA 2 PIECE SET - SKU 1234","image":["https://cdn.shop/a.jpg","//cdn.shop/b.jpg"],"description":"Bold Ankara two-piece. Sizes 8&ndash;18.","offers":[{"@type":"Offer","price":"45.00","priceCurrency":"GBP"},{"@type":"Offer","price":"55.00","priceCurrency":"GBP"}]}</script></head><body><main><h1>Ankara Set</h1></main></body></html>`;
const OG = `<html><head><meta property="og:title" content="Jollof Spice Mix"><meta property="og:description" content="Our house blend."><meta property="product:price:amount" content="6.5"><meta property="product:price:currency" content="GBP"><meta property="og:image" content="/img/jollof.jpg"></head><body>x</body></html>`;
global.fetch = async (u) => {
  u = String(u); const page = (b, type) => ({ ok: true, status: 200, url: u, headers: { get: () => type || 'text/html; charset=utf-8' }, arrayBuffer: async () => Buffer.from(b) });
  if (u.includes('adirelagos.co.uk/products')) return page(SHOP);
  if (u.includes('spices.example.com')) return page(OG);
  if (u.includes('cdn.shop/a.jpg')) return page('\xff\xd8\xff\xe0jpegdata', 'image/jpeg');
  return { ok: false, status: 404, url: u, headers: { get: () => '' }, arrayBuffer: async () => Buffer.alloc(0) };
};

test('a Shopify-style page: name, "From £45", photos, linked to the business by its website', async () => {
  const r = await ml.fill('https://adirelagos.co.uk/products/ankara-set', 'me@x');
  assert.equal(r.draft.name, 'Ankara 2-Piece Set'); assert.equal(r.draft.price, 'From £45'); assert.equal(r.draft.category, 'Fashion');
  assert.equal(r.draft.btnText, 'Buy Now'); assert.equal(r.draft.link, 'https://adirelagos.co.uk/products/ankara-set');
  assert.equal(r.draft.bizSlug, 'adire-lagos'); assert.equal(r.draft.business, 'Adire Lagos Ltd');
  assert.deepEqual(r.images, ['https://cdn.shop/a.jpg', 'https://cdn.shop/b.jpg']);
});
test('a page with only Open Graph tags; with no AI the page’s own words are used', async () => {
  const keep = gen.callModel; gen.callModel = async () => { throw new Error('down'); };
  const r = await ml.fill('https://spices.example.com/p/jollof', 'me@x');
  gen.callModel = keep;
  assert.equal(r.draft.name, 'Jollof Spice Mix'); assert.equal(r.draft.price, '£6.50'); assert.equal(r.draft.desc, 'Our house blend.'); assert.equal(r.draft.category, 'Other');
  assert.deepEqual(r.images, ['https://spices.example.com/img/jollof.jpg']);
});
test('Instagram / private addresses are turned away; photos come back for HQ to resize', async () => {
  await assert.rejects(ml.fill('https://www.instagram.com/p/abc/', 'me@x'), /Add a product from photos/);
  await assert.rejects(ml.fill('http://localhost/products/x', 'me@x'), /shop’s web page/);
  await assert.rejects(ml.fill('https://192.168.1.4/x', 'me@x'), /shop’s web page/);
  assert.match(await ml.photo('https://cdn.shop/a.jpg'), /^data:image\/jpeg;base64,/);
});

'use strict';
// ⭐ Spotlight → 🛍️ Create product: a listing from a business's directory listing
const test = require('node:test'), assert = require('node:assert/strict');
const core = require('../netlify/functions/studio-lib/core');
core.getJson = async () => null; core.setJson = async () => {}; core.cas = async () => {}; core.rateLimit = async () => {}; core.getSettings = async () => ({}); core.siteBase = () => 'https://auntietobi.co.uk';
require('../netlify/functions/studio-lib/generate').callModel = async () => { throw new Error('no AI in tests'); };
const bizdir = require('../netlify/functions/studio-lib/bizdir');
bizdir.all = async () => [
  { slug: 'diamond-concept-photography', name: 'Diamond Concept Photography', cat: 'photography', loc: 'Quayside Dr, Colchester CO2', desc: 'We capture timeless storytelling rooted in culture, faith, and family.', phone: '+44 7467 043835', wa: '', website: '', img: '/biz-img/dc.jpg' },
  { slug: 'abbystoreltd', name: 'Abbystore', cat: 'gift shop', loc: 'Leeds', desc: 'Party packs, souvenirs and home gifts.', wa: '447700900111', website: 'https://abbystoreltd.com/' },
];
const market = require('../netlify/functions/studio-lib/market');
market.all = async () => [{ live: { business: 'Abbystore', bizSlug: 'abbystoreltd' } }];
const mb = require('../netlify/functions/studio-lib/marketbiz');

test('a photographer becomes a bookable service with their WhatsApp, town and photo', async () => {
  const r = await mb.fromBiz('diamond-concept-photography', 'a@b.c');
  assert.equal(r.draft.category, 'Services'); assert.equal(r.draft.btnText, 'Book Now');
  assert.equal(r.draft.wa, '447467043835'); assert.equal(r.draft.link, '');
  assert.equal(r.draft.price, 'Contact for a quote'); assert.equal(r.draft.bizSlug, 'diamond-concept-photography');
  assert.match(r.draft.desc, /timeless storytelling/); assert.match(r.draft.desc, /Colchester/);
  assert.equal(r.pic, 'https://auntietobi.co.uk/biz-img/dc.jpg'); assert.equal(r.have, 0);
});
test('a shop gets its website, Buy Now, and a warning that it already has products', async () => {
  const r = await mb.fromBiz('abbystoreltd', 'a@b.c');
  assert.equal(r.draft.category, 'Gift Hamper'); assert.equal(r.draft.link, 'https://abbystoreltd.com/'); assert.equal(r.have, 1);
});
test('an unknown business is refused', async () => { await assert.rejects(mb.fromBiz('nope', 'a@b.c'), /isn’t in the directory/); });

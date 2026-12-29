// 📣 Business Spotlight carousels keep their design, slide types, extra lines and photos when saved
'use strict';
process.env.STUDIO_SECRET = process.env.STUDIO_SECRET || 'test-secret-'.padEnd(48, 'x');
const test = require('node:test'), assert = require('node:assert/strict');
const core = require('../netlify/functions/studio-lib/core');
let ST = {}; const cl = v => (v == null ? null : JSON.parse(JSON.stringify(v)));
core.getJson = async k => cl(ST[k]); core.setJson = async (k, v) => { ST[k] = cl(v); }; core.cas = async (k, fn) => { const r = fn(cl(ST[k])); if (r !== undefined) ST[k] = cl(r); return ST[k]; };
const tc = require('../netlify/functions/studio-lib/tplcarousel');

test('a Spotlight saves with its cover design, inner style, slide types and photos', async () => {
  const r = await tc.save({ title: 'Business Spotlight — Buchis', look: { kind: 'spot', spot: { design: 5, inner: 'classic', pal: '#7A1FA2' } }, slides: [
    { kind: 'cover', st: 'cover', tf: 'front', heading: 'Buchis Photography', kick: 'MEET THIS PHOTOGRAPHY BUSINESS', t1: 'BUSINESS', t2: 'SPOTLIGHT', intro: 'Meet this business', body: 'Photography • Milton Keynes • Verified', pic: { img: 'icutout01', fx: 0.4, fy: 0.6, z: 0.8 } },
    { kind: 'tip', st: 'B', heading: 'Their work', body: '', pic: { img: 'iabc12345' }, pic2: { img: 'iabc12346' }, pic3: { img: 'bad id' } },
    { kind: 'tip', st: 'P', heading: 'Shop this', body: '1 hour', sub: 'Portrait session', price: '£120', btn: 'View on Auntie Tobi →' },
    { kind: 'tip', st: 'G', heading: 'Where', body: '📍 MK', url: 'javascript:alert(1)' },
    { kind: 'tip', st: 'Z', heading: 'not a spotlight type' }] }, 'me@x');
  const c = r.carousel || r.item || r;
  const car = c.look ? c : Object.values((ST['hq/tplcar'] || ST[Object.keys(ST)[0]]).items)[0];
  assert.deepEqual(car.look, { kind: 'spot', id: 'spot', name: 'Business Spotlight', spot: { design: 5, inner: 'classic', pal: '#7a1fa2' } }, 'own brand colour kept');
  const [cv, b, pp, g, z] = car.slides;
  assert.equal(cv.st, 'cover'); assert.equal(cv.tf, 'front', 'big words in front of the person'); assert.equal(cv.kick, 'MEET THIS PHOTOGRAPHY BUSINESS'); assert.deepEqual(cv.pic, { img: 'icutout01', fx: 0.4, fy: 0.6, z: 0.8 }, 'cut-out can be made smaller than 100%');
  assert.equal(b.st, 'B'); assert.equal(b.pic2.img, 'iabc12346'); assert.equal(b.pic3, undefined, 'bad picture ids are dropped');
  assert.equal(pp.price, '£120'); assert.equal(pp.sub, 'Portrait session');
  assert.equal(g.url, undefined, 'only https links for the QR code');
  assert.equal(z.st, undefined);
});

test('a Spotlight keeps words you changed or removed, parts you switched off and words on every slide', async () => {
  const r = await tc.save({ title: 'Spotlight edits', look: { kind: 'spot', spot: { design: 4, bg: '#FFFFFF', ik: '', fr: '@buchisphoto', zz: 'x' } }, slides: [
    { kind: 'cover', st: 'cover', heading: 'Buchis', body: 'x', tx: { f1: '', st1: 'CHECKED', 'BAD KEY': 'x', club: 5 }, off: ['stamp', 'find', 'stamp', '<b>'] },
    { kind: 'tip', st: 'A', heading: 'What they offer', body: '✓ a', off: ['ico'], tx: { kick: 'MEET BUCHI' } }] }, 'me@x');
  const c = r.carousel || r.item || r; const car = c.look ? c : Object.values((ST['hq/tplcar'] || ST[Object.keys(ST)[0]]).items).pop();
  assert.deepEqual(car.look.spot, { design: 4, inner: 'match', pal: 'green', bg: '#ffffff', ik: '', fr: '@buchisphoto' });
  assert.deepEqual(car.slides[0].tx, { f1: '', st1: 'CHECKED' }); assert.deepEqual(car.slides[0].off, ['stamp', 'find']);
  assert.deepEqual(car.slides[1].off, ['ico']); assert.equal(car.slides[1].tx.kick, 'MEET BUCHI');
});

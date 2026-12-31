// ⭐ Nollywood stage 2: viewers' 1–10 ratings, comments, Instagram "#3 8" ratings and the weekly Top 10 carousel
'use strict';
process.env.STUDIO_SECRET = process.env.STUDIO_SECRET || 'test-secret-'.padEnd(48, 'x');
const test = require('node:test'), assert = require('node:assert/strict');
const core = require('../netlify/functions/studio-lib/core');
let ST = {}; const cl = v => (v == null ? null : JSON.parse(JSON.stringify(v)));
core.getJson = async k => cl(ST[k]); core.setJson = async (k, v) => { ST[k] = cl(v); }; core.cas = async (k, fn) => { const r = fn(cl(ST[k])); if (r !== undefined) ST[k] = cl(r); return ST[k]; };
core.rateLimit = async () => {};
const nr = require('../netlify/functions/studio-lib/nollyrate');
const nolly = require('../netlify/functions/studio-lib/nolly');
const DAY = 864e5, iso = d => new Date(Date.now() - d * DAY).toISOString();
function seed() {
  ST = {};
  ST['hq/nolly/cfg'] = { channels: [{ id: 'UCx', title: 'Bimbo Ademoye TV', on: true }] };
  const items = {};
  for (let i = 1; i <= 12; i++) items['film0000' + String(i).padStart(3, '0')] = { id: 'film0000' + String(i).padStart(3, '0'), ch: 'UCx', chTitle: 'Bimbo Ademoye TV', title: `FILM NUMBER ${i} - Bimbo Ademoye 2026 Latest Nigerian Movie`, at: iso(i), upd: iso(0), secs: 6000, views: 100000 * (13 - i), likes: 10, thumb: 'https://i.ytimg.com/x.jpg' };
  items.film0000001.tags = { name: 'Love In Lagos' };
  ST['hq/nolly/films'] = { at: iso(0), items };
}
const DEV = 'a'.repeat(24);

test('short titles and Instagram comment parsing', () => {
  assert.equal(nr.shortTitle('MY CRAZY WIFE - Uche Montana 2026 Latest Nigerian Movie'), 'My Crazy Wife'); assert.equal(nr.shortTitle('A CHILD CALLED STAY STARRING BIMBO ADEMOYE'), 'A Child Called Stay');
  assert.equal(nr.shortTitle('Blood Sisters (Full Movie) | Nollywood'), 'Blood Sisters');
  const L = [{ id: 'a', rank: 1, name: 'Love In Lagos' }, { id: 'b', rank: 2, name: 'My Crazy Wife' }, { id: 'c', rank: 3, name: 'Blood Sisters' }];
  assert.deepEqual(nr.parseIg('#3 8', L), [{ id: 'c', s: 8 }]);
  assert.deepEqual(nr.parseIg('#1 - 9/10 and #2: 6 🔥', L), [{ id: 'a', s: 9 }, { id: 'b', s: 6 }]);
  assert.deepEqual(nr.parseIg('love in lagos was a 10/10!!', L), [{ id: 'a', s: 10 }]);
  assert.deepEqual(nr.parseIg('Who is watching in 2027', L), []);
  assert.deepEqual(nr.parseIg('#3 15', L), []);
  assert.deepEqual(nr.parseIg('Blood Sisters 8 or 9', L), []);   // two numbers → not sure → ignored
});

test('web ratings: one per phone (can change), 3 per connection, score shows at 5, comments checked', async () => {
  seed();
  const id = 'film0000001';
  let r = await nr.rateWeb({ id, s: 9, v: DEV }, '1.1.1.1');
  assert.equal(r.n, 1); assert.equal(r.avg, null); assert.equal(r.need, 4); assert.equal(r.mine, 9);
  r = await nr.rateWeb({ id, s: 7, v: DEV }, '1.1.1.1');   // change of mind — still one rating
  assert.equal(r.n, 1); assert.equal(r.mine, 7);
  await nr.rateWeb({ id, s: 8, v: 'b'.repeat(24) }, '1.1.1.1');
  await nr.rateWeb({ id, s: 8, v: 'c'.repeat(24) }, '1.1.1.1');
  await assert.rejects(nr.rateWeb({ id, s: 8, v: 'd'.repeat(24) }, '1.1.1.1'), /connection/);
  await nr.rateWeb({ id, s: 10, v: 'd'.repeat(24) }, '2.2.2.2');
  r = await nr.rateWeb({ id, s: 6, v: 'e'.repeat(24), text: 'Loved it, Bimbo was brilliant', name: 'Ada' }, '3.3.3.3');
  assert.equal(r.n, 5); assert.equal(r.avg, 7.8); assert.equal(r.held, false); assert.equal(r.comments[0].name, 'Ada');
  r = await nr.rateWeb({ id, s: 6, v: 'f'.repeat(24), text: 'watch more at www.spam.com', name: 'Bob' }, '4.4.4.4');
  assert.equal(r.held, true); assert.equal(r.comments.length, 1);
  await assert.rejects(nr.rateWeb({ id, s: 11, v: DEV }, '9.9.9.9'), /1 to 10/);
  await assert.rejects(nr.rateWeb({ id, s: 5, v: '9'.repeat(24), text: 'nice' }, '9.9.9.9'), /first name/);
  const o = await nr.overview();
  assert.equal(o.comments.length, 2); assert.equal(o.comments.filter(c => c.st === 'held').length, 1);
  const held = o.comments.find(c => c.st === 'held');
  await nr.commentAct(id, held.id, 'show');
  assert.equal((await nr.filmInfo(id)).comments.length, 2);
  // the page gets the score and the favourites list
  const d = await nolly.publicData();
  assert.deepEqual(d.lists.fav, [id]); assert.deepEqual(d.films.find(f => f.id === id).r, [6, 7.5]);
  assert.ok(!d.films.find(f => f.id === 'film0000002').r);
});

test('fair score: a couple of 10s don’t beat many good ratings', () => {
  assert.ok(nr.fair(40, 40 * 8.6, 6.5) > nr.fair(2, 20, 6.5));
});

test('weekly Top 10: carousel waits in Carousel Studio; Instagram "#2 9" counts once per account', async () => {
  seed();
  global.fetch = async (u) => {
    u = String(u);
    if (/ytimg/.test(u)) return { ok: true, headers: { get: () => 'image/jpeg' }, arrayBuffer: async () => Buffer.alloc(5000, 1) };
    if (/graph\.instagram\.com/.test(u)) return { ok: true, json: async () => ({ caption: 'Top 10 this week #AuntieTobiTop10 #Nollywood', timestamp: new Date().toISOString() }) };
    return { ok: false, status: 404 };
  };
  require('../netlify/functions/studio-lib/igauto').tokenFor = async () => 'tok';
  const wk = await nr.makeTop10('me@x');
  assert.equal(wk.films.length, 10); assert.equal(wk.films[0].name, 'Love In Lagos'); assert.equal(wk.films[1].name, 'Film Number 2');
  const car = Object.values(ST['tpl-carousels'] ? ST['tpl-carousels'].items : (Object.entries(ST).find(([k, v]) => v && v.items && Object.values(v.items).some(x => x && x.slides)) || [0, { items: {} }])[1].items)[0];
  assert.ok(car, 'carousel saved'); assert.equal(car.slides.length, 12); assert.ok(car.slides[1].pic && /^i/.test(car.slides[1].pic.img));
  assert.match(car.hashtags, /#AuntieTobiTop10/); assert.match(car.caption, /#3 8/);
  const v = { id: 'c1', text: '#2 9', from: { id: '555', username: 'ada_uk' }, media: { id: 'm1' } };
  assert.deepEqual(await nr.fromInstagram('PAGE', v), [{ id: 'film0000002', s: 9 }]);
  await nr.fromInstagram('PAGE', Object.assign({}, v, { text: '#2 7' }));   // same account changes its score
  assert.equal((await nr.filmInfo('film0000002')).n, 1);
  assert.equal(await nr.fromInstagram('PAGE', Object.assign({}, v, { from: { id: 'PAGE' } })), null);   // our own replies don't count
  const o = await nr.overview(); assert.equal(o.ig.length, 2);
  await nr.igRemove(o.ig[0].id); assert.equal((await nr.filmInfo('film0000002')).n, 0);
});

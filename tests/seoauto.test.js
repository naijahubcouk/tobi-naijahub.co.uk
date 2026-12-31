// 📝 SEO blogs + 📰 news: 2 blogs and 1 news a day, posted by themselves with their own cover; categories by topic;
// ⭐ Moving-to guides recommend that city's Featured businesses
'use strict';
process.env.STUDIO_SECRET = process.env.STUDIO_SECRET || 'test-secret-'.padEnd(48, 'x');
const test = require('node:test'), assert = require('node:assert/strict');
const core = require('../netlify/functions/studio-lib/core');
let ST = {}; const cl = v => (v == null ? null : JSON.parse(JSON.stringify(v)));
core.getJson = async k => cl(ST[k]); core.setJson = async (k, v) => { ST[k] = cl(v); }; core.cas = async (k, fn) => { const r = fn(cl(ST[k])); if (r !== undefined) ST[k] = cl(r); return ST[k]; }; core.getSettings = async () => ({});
const apppub = require('../netlify/functions/studio-lib/apppub');
let POSTS = []; const SAVED = [];
apppub.list = async () => POSTS; apppub.save = async raw => { SAVED.push(raw); const p = POSTS.find(x => x.id === raw.id); if (p) Object.assign(p, raw); return raw; };
const sb = require('../netlify/functions/studio-lib/seoblog'), nf = require('../netlify/functions/studio-lib/newsfind'), mv = require('../netlify/functions/studio-lib/movingto'), em = require('../netlify/functions/studio-lib/eventmedia');

test('once: 2 blogs a day and 1 news a day, both posted by themselves (her later choices are kept)', async () => {
  ST['hq/seo/settings'] = { on: true, perDay: 1, hour: 7, auto: false }; ST['hq/newsfind/settings'] = { on: true, perDay: 2, hour: 8, auto: false };
  let s = await sb.settings(); assert.equal(s.perDay, 2); assert.equal(s.auto, true);
  let n = await nf.settings(); assert.equal(n.perDay, 1); assert.equal(n.auto, true);
  await sb.saveSettings({ on: true, perDay: 3, hour: 9, auto: false }); s = await sb.settings(); assert.equal(s.perDay, 3); assert.equal(s.auto, false, 'her change after that is kept');
  await nf.saveSettings({ on: true, perDay: 2, hour: 8, auto: false }); n = await nf.settings(); assert.equal(n.perDay, 2);
});

test('categories come from the topic — Money only for money topics', () => {
  const c = sb.catFor;
  assert.equal(c('how to send money to nigeria from uk'), 'Money'); assert.equal(c('Energy bills: why you may need to read your meter'), 'Money');
  assert.equal(c('How to promote your small business on Instagram'), 'Business'); assert.equal(c('how to apply for ilr'), 'Immigration');
  assert.equal(c('registering with a gp'), 'Health'); assert.equal(c('how to rent a flat in london'), 'Housing'); assert.equal(c('saving for school uniforms'), 'Education');
  assert.equal(c('getting a uk driving licence'), 'Travel'); assert.equal(c('where to buy nigerian food in leeds'), 'Food'); assert.equal(c('cv tips for uk jobs'), 'Jobs');
});

test('once: existing SEO blogs are re-sorted (Moving-to → Housing, business blogs → Business, News left alone), and HQ shows what moved', async () => {
  POSTS = [
    { id: 'a1', kind: 'article', title: 'How to apply for ILR', category: 'Money', seo: { phrase: 'how to apply for ilr' } },
    { id: 'a2', kind: 'article', title: 'Moving to Leeds as a Nigerian: community, where to live, rent and food', category: 'Money', seo: { series: 'moving' } },
    { id: 'a3', kind: 'article', title: '🎂 Cakes by Tola', category: 'Lifestyle', seo: { biz: 'cakes-by-tola' } },
    { id: 'a4', kind: 'article', title: 'Bank of England rates', category: 'News', seo: {} },
    { id: 'a5', kind: 'article', title: 'How to send money home', category: 'Money', seo: { phrase: 'send money to nigeria' } },
  ]; SAVED.length = 0;
  const r = await sb.recatOnce(); assert.equal(r.recat, 3);
  assert.deepEqual(SAVED.map(x => [x.id, x.category]), [['a1', 'Immigration'], ['a2', 'Housing'], ['a3', 'Business']]);
  assert.equal(await sb.recatOnce(), null, 'runs once');
  assert.equal(ST['hq/seo/recat-2612'].changes[0].from, 'Money');
});

test('covers: person and objects take turns, the headline is spelt out band by band in the brand colours', () => {
  const p1 = em.thumbPrompt('Energy Bills: Why You May Need to Read Your Meter', { lines: ['Energy Bills:', 'Why You May Need to', 'Read Your Meter'], icon: '⚡', human: true, subject: 'a Nigerian woman writing in a notepad by a meter', place: 'a UK hallway', badge: 'a green piggy bank' });
  assert.match(p1, /"Energy Bills:" — WHITE text on a DEEP GREEN/); assert.match(p1, /"Why You May Need to" — DEEP GREEN \(#0B3D24\) text on a BRIGHT YELLOW/); assert.match(p1, /"Read Your Meter" — WHITE text on a RED/);
  assert.match(p1, /yellow ⚡ icon/); assert.match(p1, /invented person/); assert.match(p1, /small round inset picture/);
  const p2 = em.thumbPrompt('Promote your business', { lines: ['Promote', 'Your Business'], icon: '', human: false, subject: 'a phone and parcels' });
  assert.match(p2, /NO people/); assert.doesNotMatch(p2, /invented person/);
});

test('⭐ Moving-to guides recommend that city’s Featured businesses only — or the directory link when there are none', () => {
  const p = mv.PLACES.find(x => x.slug === 'leeds') || mv.PLACES[0];
  const D = { towns: new Map([[p.slug, { slug: p.slug, name: p.name, list: [{ name: 'Mama Put Kitchen', slug: 'mama-put', featured: true, _cat: { name: 'Food' } }, { name: 'Ordinary Shop', slug: 'ordinary' }] }]]) };
  const box = mv.recommendHtml(p, D);
  assert.match(box, /⭐ Recommended Nigerian businesses in/); assert.match(box, /\/biz\/mama-put/); assert.doesNotMatch(box, /ordinary/); assert.match(box, /recommendations only/);
  const none = mv.recommendHtml({ slug: 'nowhere', name: 'Nowhere' }, D);
  assert.match(none, /href="https:\/\/[^"]+\/directory"/); assert.doesNotMatch(none, /Recommended/);
  const html = mv.withRecommend('<p>Guide</p><div class="at-says">📲 For more…</div>', box);
  assert.ok(html.indexOf('at-rec') < html.indexOf('at-says'), 'just before the closing lines'); assert.equal(mv.withRecommend(html, box), html, 'never twice');
});
